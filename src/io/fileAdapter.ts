import { NeoCadeDocumentSchema, type NeoCadeDocument } from '../model/schema';

export interface OpenedDocumentFile {
  readonly fileName: string;
  readonly rawJson: string;
  readonly rawBytes?: Uint8Array;
  readonly handle?: unknown;
}

export interface SavedDocumentFile {
  readonly fileName: string;
  readonly handle?: unknown;
}

/**
 * Platform-agnostic file storage adapter.
 * Implemented for Web (File System Access API + fallback) in Phase 4,
 * and for native desktop Tauri v2 in Phase 11 without touching UI or engine.
 */
export interface FileStorageAdapter {
  openDocument(): Promise<OpenedDocumentFile | null>;
  saveDocument(
    rawJson: string,
    suggestedName: string,
    existingHandle?: unknown
  ): Promise<SavedDocumentFile | null>;
  exportPrintPdf(): Promise<void>;
}

interface FileSystemWritableFileStreamLike {
  write(data: string | Uint8Array | Blob): Promise<void>;
  close(): Promise<void>;
}

interface FileSystemFileHandleLike {
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FileSystemWritableFileStreamLike>;
}

interface FilePickerAcceptType {
  readonly description?: string;
  readonly accept: Readonly<Record<string, readonly string[]>>;
}

interface WindowWithFileSystemAccess {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: readonly FilePickerAcceptType[];
    excludeAcceptAllOption?: boolean;
  }) => Promise<readonly FileSystemFileHandleLike[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: readonly FilePickerAcceptType[];
    excludeAcceptAllOption?: boolean;
  }) => Promise<FileSystemFileHandleLike>;
}

function isFileSystemFileHandle(value: unknown): value is FileSystemFileHandleLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'createWritable' in value &&
    typeof (value as { createWritable?: unknown }).createWritable === 'function' &&
    'name' in value &&
    typeof (value as { name?: unknown }).name === 'string'
  );
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

function normalizeFileName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'esquema.ncad';
  }
  if (trimmed.toLowerCase().endsWith('.ncad')) {
    return trimmed;
  }
  if (trimmed.toLowerCase().endsWith('.neocade.json')) {
    return `${trimmed.slice(0, -'.neocade.json'.length)}.ncad`;
  }
  if (trimmed.toLowerCase().endsWith('.json')) {
    return `${trimmed.slice(0, -'.json'.length)}.ncad`;
  }
  return `${trimmed}.ncad`;
}

function normalizeCadFileName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'esquema.cad';
  }
  const stripped = trimmed
    .replace(/\.ncad$/i, '')
    .replace(/\.neocade\.json$/i, '')
    .replace(/\.json$/i, '')
    .replace(/\.cad$/i, '');
  return `${stripped || 'esquema'}.cad`;
}

async function readOpenedFile(
  file: File,
  handle?: unknown
): Promise<OpenedDocumentFile> {
  if (file.name.toLowerCase().endsWith('.cad')) {
    const buffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(buffer);
    return {
      fileName: file.name,
      rawJson: '',
      rawBytes,
      ...(handle !== undefined ? { handle } : {}),
    };
  }
  const rawJson = await file.text();
  return {
    fileName: file.name,
    rawJson,
    ...(handle !== undefined ? { handle } : {}),
  };
}

function openViaFileInput(): Promise<OpenedDocumentFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ncad,.cad,.neocade.json,.json,application/json';
    input.style.display = 'none';

    let settled = false;
    const finish = (result: OpenedDocumentFile | null) => {
      if (settled) {
        return;
      }
      settled = true;
      input.remove();
      resolve(result);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      void readOpenedFile(file)
        .then((opened) => finish(opened))
        .catch(() => finish(null));
    });

    input.addEventListener('cancel', () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

function saveViaDownloadBlob(rawJson: string, suggestedName: string): SavedDocumentFile {
  const fileName = normalizeFileName(suggestedName);
  const blob = new Blob([rawJson], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { fileName };
}

const NEOCADE_OPEN_PICKER_TYPES: readonly FilePickerAcceptType[] = [
  {
    description: 'NeoCADe / CADe_SIMU (.ncad, .cad)',
    accept: {
      'application/vnd.neocade+json': ['.ncad', '.json'],
      'application/x-cadesimu': ['.cad'],
    },
  },
];

const CADESIMU_SAVE_PICKER_TYPES: readonly FilePickerAcceptType[] = [
  {
    description: 'CADe_SIMU Schematic (.cad)',
    accept: { 'application/x-cadesimu': ['.cad'] },
  },
];

const NEOCADE_SAVE_PICKER_TYPES: readonly FilePickerAcceptType[] = [
  {
    description: 'NeoCADe Schematic (.ncad)',
    accept: { 'application/vnd.neocade+json': ['.ncad'] },
  },
];

export const webFileAdapter: FileStorageAdapter = {
  async openDocument(): Promise<OpenedDocumentFile | null> {
    const win = window as unknown as WindowWithFileSystemAccess;
    if (typeof win.showOpenFilePicker === 'function') {
      try {
        const handles = await win.showOpenFilePicker({
          multiple: false,
          types: NEOCADE_OPEN_PICKER_TYPES,
        });
        const handle = handles[0];
        if (!handle) {
          return null;
        }
        const file = await handle.getFile();
        return await readOpenedFile(file, handle);
      } catch (err) {
        if (isAbortError(err)) {
          return null;
        }
        // Fallback to standard file input if picker fails (e.g. iframe restriction)
      }
    }
    return openViaFileInput();
  },

  async saveDocument(
    rawJson: string,
    suggestedName: string,
    existingHandle?: unknown
  ): Promise<SavedDocumentFile | null> {
    const fileName = normalizeFileName(suggestedName);

    if (isFileSystemFileHandle(existingHandle)) {
      try {
        const writable = await existingHandle.createWritable();
        await writable.write(rawJson);
        await writable.close();
        return { fileName: existingHandle.name, handle: existingHandle };
      } catch (err) {
        if (isAbortError(err)) {
          return null;
        }
        // Fall through to save picker / download
      }
    }

    const win = window as unknown as WindowWithFileSystemAccess;
    if (typeof win.showSaveFilePicker === 'function') {
      try {
        const handle = await win.showSaveFilePicker({
          suggestedName: fileName,
          types: NEOCADE_SAVE_PICKER_TYPES,
        });
        const writable = await handle.createWritable();
        await writable.write(rawJson);
        await writable.close();
        return { fileName: handle.name, handle };
      } catch (err) {
        if (isAbortError(err)) {
          return null;
        }
        // Fall back to Blob download
      }
    }

    return saveViaDownloadBlob(rawJson, fileName);
  },

  async exportPrintPdf(): Promise<void> {
    window.print();
  },
};

export type ParseDocumentResult =
  | { readonly ok: true; readonly document: NeoCadeDocument }
  | { readonly ok: false; readonly error: string };

/**
 * Parse and strictly validate a `.neocade.json` string with Zod.
 */
export function parseNeoCadeJson(rawJson: string): ParseDocumentResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid JSON syntax',
    };
  }

  const result = NeoCadeDocumentSchema.safeParse(parsedJson);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.join('.') ?? '';
    const msg = firstIssue?.message ?? 'Schema validation failed';
    return {
      ok: false,
      error: path ? `${path}: ${msg}` : msg,
    };
  }

  return { ok: true, document: result.data };
}

/**
 * Serialize a validated NeoCadeDocument to formatted JSON.
 */
export function serializeNeoCadeJson(document: NeoCadeDocument): string {
  return JSON.stringify(document, null, 2);
}

/**
 * Save or download raw Windows-1252 `.cad` bytes to disk.
 */
export async function saveCadFileBytes(
  bytes: Uint8Array,
  suggestedName: string
): Promise<SavedDocumentFile | null> {
  const fileName = normalizeCadFileName(suggestedName);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });

  const win = window as unknown as WindowWithFileSystemAccess;
  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: fileName,
        types: CADESIMU_SAVE_PICKER_TYPES,
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return { fileName: handle.name, handle };
    } catch (err) {
      if (isAbortError(err)) {
        return null;
      }
      // Fall back to Blob download
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { fileName };
}
