import {
  parseNeoCadeJson,
  serializeNeoCadeJson,
  webFileAdapter,
  type FileStorageAdapter,
} from '../io/fileAdapter';
import type { LaunchFileHandleLike } from '../io/pwa';
import { clearAutosave } from '../io/autosave';
import { getExampleCircuitById, type ExampleCircuitMeta } from '../io/examples';
import {
  exportSheetAsPng,
  exportSheetAsSvg,
  findActiveSheetRoot,
} from '../io/exporters';
import { printSheetVector } from '../io/printSheet';
import { translate } from '../i18n';
import { useDocumentStore } from './documentStore';
import { useSimulationStore } from './simulationStore';
import { useUiStore } from './uiStore';

let activeFileHandle: unknown = undefined;

export function resetActiveFileHandle(): void {
  activeFileHandle = undefined;
}

export function createNewDocumentAction(): void {
  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  useDocumentStore.getState().newDocument();
  resetActiveFileHandle();
  const ui = useUiStore.getState();
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  void clearAutosave();
}

export async function openDocumentAction(
  adapter: FileStorageAdapter = webFileAdapter
): Promise<boolean> {
  const opened = await adapter.openDocument();
  if (!opened) {
    return false;
  }

  return loadOpenedRawDocument(opened.fileName, opened.rawJson, opened.handle);
}

export async function openDocumentFromFileHandle(
  handle: LaunchFileHandleLike
): Promise<boolean> {
  const ui = useUiStore.getState();
  try {
    const file = await handle.getFile();
    const fileName = file.name || handle.name;
    if (fileName.toLowerCase().endsWith('.cad')) {
      ui.showToast(
        translate(ui.locale, 'notifications.cadNotSupportedYet', { fileName }),
        'info'
      );
      return false;
    }
    const rawJson = await file.text();
    return loadOpenedRawDocument(fileName, rawJson, handle);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    ui.showToast(
      translate(ui.locale, 'notifications.openError', { error }),
      'error'
    );
    return false;
  }
}

function loadOpenedRawDocument(
  fileName: string,
  rawJson: string,
  handle?: unknown
): boolean {
  const ui = useUiStore.getState();
  const parsed = parseNeoCadeJson(rawJson);
  if (!parsed.ok) {
    ui.showToast(
      translate(ui.locale, 'notifications.openError', { error: parsed.error }),
      'error'
    );
    return false;
  }

  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  const loaded = useDocumentStore.getState().loadDocument(parsed.document);
  if (!loaded) {
    ui.showToast(
      translate(ui.locale, 'notifications.openError', { error: 'Invalid document' }),
      'error'
    );
    return false;
  }

  activeFileHandle = handle;
  useDocumentStore.getState().updateTitleBlock({ fileName });
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  ui.showToast(
    translate(ui.locale, 'notifications.openedFile', { fileName }),
    'success'
  );
  return true;
}

export async function saveDocumentAction(
  adapter: FileStorageAdapter = webFileAdapter
): Promise<boolean> {
  const ui = useUiStore.getState();
  const docStore = useDocumentStore.getState();
  const sheet = docStore.getActiveSheet();
  const suggestedName = sheet.titleBlock.fileName || 'esquema.neocade.json';
  const rawJson = serializeNeoCadeJson(docStore.document);

  const saved = await adapter.saveDocument(rawJson, suggestedName, activeFileHandle);
  if (!saved) {
    return false;
  }

  activeFileHandle = saved.handle;
  if (saved.fileName !== sheet.titleBlock.fileName) {
    docStore.updateTitleBlock({ fileName: saved.fileName });
  }
  ui.showToast(
    translate(ui.locale, 'notifications.savedFile', { fileName: saved.fileName }),
    'success'
  );
  return true;
}

export function loadExampleAction(
  id: ExampleCircuitMeta['id'],
  options?: { readonly startSimulation?: boolean }
): boolean {
  const example = getExampleCircuitById(id);
  if (!example) {
    return false;
  }
  const sim = useSimulationStore.getState();
  sim.stop();
  sim.clearTagTracks();
  const loaded = useDocumentStore.getState().loadDocument(example.document);
  if (!loaded) {
    return false;
  }
  resetActiveFileHandle();
  const ui = useUiStore.getState();
  ui.clearSelection();
  ui.setActiveTool({ kind: 'pan' });
  ui.requestFitToSheet();
  if (options?.startSimulation) {
    useSimulationStore.getState().start();
  }
  return true;
}

export function printSheetAction(): boolean {
  const sheetRoot = findActiveSheetRoot();
  if (!sheetRoot) {
    return false;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  printSheetVector(sheetRoot, sheet.sheetFormat);
  return true;
}

export function exportSvgAction(): boolean {
  const ui = useUiStore.getState();
  const sheetRoot = findActiveSheetRoot();
  if (!sheetRoot) {
    return false;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  try {
    const fileName = exportSheetAsSvg(
      sheetRoot,
      sheet.sheetFormat,
      sheet.titleBlock.fileName
    );
    ui.showToast(
      translate(ui.locale, 'notifications.exportedFile', { fileName }),
      'success'
    );
    return true;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    ui.showToast(
      translate(ui.locale, 'notifications.exportError', { error }),
      'error'
    );
    return false;
  }
}

export async function exportPngAction(scale: 2 | 3 = 3): Promise<boolean> {
  const ui = useUiStore.getState();
  const sheetRoot = findActiveSheetRoot();
  if (!sheetRoot) {
    return false;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  try {
    const fileName = await exportSheetAsPng(
      sheetRoot,
      sheet.sheetFormat,
      sheet.titleBlock.fileName,
      scale
    );
    ui.showToast(
      translate(ui.locale, 'notifications.exportedFile', { fileName }),
      'success'
    );
    return true;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    ui.showToast(
      translate(ui.locale, 'notifications.exportError', { error }),
      'error'
    );
    return false;
  }
}
