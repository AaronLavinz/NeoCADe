import { NeoCadeDocumentSchema, type NeoCadeDocument } from '../model/schema';

export const AUTOSAVE_STORAGE_KEY = 'neocade:autosave:v1';
const IDB_NAME = 'neocade-local-db';
const IDB_STORE = 'autosave';
const IDB_RECORD_KEY = 'active-document';

export interface AutosaveRecord {
  readonly savedAt: string;
  readonly document: NeoCadeDocument;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage may be blocked in restricted contexts
  }
  return null;
}

function openIndexedDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbWrite(rawJson: string): Promise<boolean> {
  const db = await openIndexedDb();
  if (!db) {
    return false;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(rawJson, IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbRead(): Promise<string | null> {
  const db = await openIndexedDb();
  if (!db) {
    return null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const value = typeof req.result === 'string' ? req.result : null;
        db.close();
        resolve(value);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbClear(): Promise<void> {
  const db = await openIndexedDb();
  if (!db) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function parseStoredAutosave(raw: string | null): AutosaveRecord | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('document' in parsed) ||
      !('savedAt' in parsed) ||
      typeof (parsed as { savedAt: unknown }).savedAt !== 'string'
    ) {
      return null;
    }
    const docCheck = NeoCadeDocumentSchema.safeParse(
      (parsed as { document: unknown }).document
    );
    if (!docCheck.success) {
      return null;
    }
    return {
      savedAt: (parsed as { savedAt: string }).savedAt,
      document: docCheck.data,
    };
  } catch {
    return null;
  }
}

/**
 * Persist the active document to local storage (IndexedDB + localStorage fallback).
 */
export async function saveAutosave(
  document: NeoCadeDocument,
  storage?: StorageLike | null
): Promise<boolean> {
  const payload = JSON.stringify({
    savedAt: new Date().toISOString(),
    document,
  });

  let saved = false;
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.setItem(AUTOSAVE_STORAGE_KEY, payload);
      saved = true;
    } catch {
      // Quota exceeded or disabled storage; try IndexedDB below
    }
  }

  if (storage === undefined) {
    const idbOk = await idbWrite(payload);
    saved = saved || idbOk;
  }

  return saved;
}

/**
 * Load and validate the most recent autosaved document from IndexedDB or localStorage.
 */
export async function loadAutosave(
  storage?: StorageLike | null
): Promise<AutosaveRecord | null> {
  if (storage === undefined) {
    const idbRaw = await idbRead();
    const idbRecord = parseStoredAutosave(idbRaw);
    if (idbRecord) {
      return idbRecord;
    }
  }

  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      return parseStoredAutosave(targetStorage.getItem(AUTOSAVE_STORAGE_KEY));
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Remove any persisted autosave record.
 */
export async function clearAutosave(storage?: StorageLike | null): Promise<void> {
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  if (storage === undefined) {
    await idbClear();
  }
}

export interface DebouncedAutosaver {
  schedule(document: NeoCadeDocument): void;
  flush(): Promise<void>;
  cancel(): void;
}

/**
 * Create a debounced autosave controller for document mutations.
 */
export function createDebouncedAutosaver(
  delayMs: number = 800,
  storage?: StorageLike | null
): DebouncedAutosaver {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let pendingDoc: NeoCadeDocument | null = null;

  const flush = async () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (pendingDoc) {
      const doc = pendingDoc;
      pendingDoc = null;
      await saveAutosave(doc, storage);
    }
  };

  return {
    schedule(document: NeoCadeDocument) {
      pendingDoc = document;
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      timerId = setTimeout(() => {
        timerId = null;
        void flush();
      }, delayMs);
    },
    flush,
    cancel() {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      pendingDoc = null;
    },
  };
}
