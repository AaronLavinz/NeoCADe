import { NeoCadeDocumentSchema, type NeoCadeDocument } from '../model/schema';

export const AUTOSAVE_STORAGE_KEY = 'neocade:autosave:v1';
export const AUTOSAVE_V2_PREFIX = 'neocade:autosave:v2:';
export const AUTOSAVE_INDEX_KEY = 'neocade:autosave-index:v1';
export const SESSION_ID_STORAGE_KEY = 'neocade:session-id:v1';
export const MAX_AUTOSAVE_DRAFTS = 10;
export const AUTOSAVE_CHANNEL_NAME = 'neocade:autosave-sessions:v1';

const IDB_NAME = 'neocade-local-db';
const IDB_STORE = 'autosave';
const IDB_LEGACY_RECORD_KEY = 'active-document';
const IDB_INDEX_RECORD_KEY = 'draft-index';

function idbDraftKey(sessionId: string): string {
  return `draft:${sessionId}`;
}

function localDraftKey(sessionId: string): string {
  return `${AUTOSAVE_V2_PREFIX}${sessionId}`;
}

export interface AutosaveRecord {
  readonly savedAt: string;
  readonly document: NeoCadeDocument;
}

export interface AutosaveIndexEntry {
  readonly sessionId: string;
  readonly savedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SessionChannelMessage {
  readonly type: 'probe' | 'alive';
  readonly requestId: string;
  readonly sessionId?: string;
}

export interface SessionChannelLike {
  postMessage(message: SessionChannelMessage): void;
  close(): void;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
}

export interface SessionCoordinator {
  getSessionId(): string;
  setSessionId(nextSessionId: string): void;
  probeActiveSessions(timeoutMs?: number): Promise<Set<string>>;
  close(): void;
}

export interface StartupAutosaveResult {
  readonly sessionId: string;
  readonly record: AutosaveRecord | null;
  readonly adoptedFromExisting: boolean;
}

let inMemorySessionId: string | null = null;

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

function getDefaultSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Session storage may be blocked in restricted contexts
  }
  return null;
}

export function createSessionId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function readStoredSessionId(sessionStorage?: StorageLike | null): string | null {
  const target =
    sessionStorage === undefined ? getDefaultSessionStorage() : sessionStorage;
  if (!target) {
    return null;
  }
  try {
    const raw = target.getItem(SESSION_ID_STORAGE_KEY);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function setCurrentSessionId(
  sessionId: string,
  sessionStorage?: StorageLike | null
): void {
  inMemorySessionId = sessionId;
  const target =
    sessionStorage === undefined ? getDefaultSessionStorage() : sessionStorage;
  if (target) {
    try {
      target.setItem(SESSION_ID_STORAGE_KEY, sessionId);
    } catch {
      // Ignore storage quota/restriction errors
    }
  }
}

export function getCurrentSessionId(sessionStorage?: StorageLike | null): string {
  if (sessionStorage !== undefined) {
    const existing = readStoredSessionId(sessionStorage);
    if (existing) {
      return existing;
    }
    const created = createSessionId();
    setCurrentSessionId(created, sessionStorage);
    return created;
  }
  if (inMemorySessionId) {
    return inMemorySessionId;
  }
  const existing = readStoredSessionId();
  if (existing) {
    inMemorySessionId = existing;
    return existing;
  }
  const created = createSessionId();
  setCurrentSessionId(created);
  return created;
}

/**
 * Reset the cached in-memory session id (primarily for isolated tests).
 */
export function resetCurrentSessionIdForTests(): void {
  inMemorySessionId = null;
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

async function idbWrite(key: string, rawJson: string): Promise<boolean> {
  const db = await openIndexedDb();
  if (!db) {
    return false;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(rawJson, key);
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

async function idbRead(key: string): Promise<string | null> {
  const db = await openIndexedDb();
  if (!db) {
    return null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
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

async function idbDelete(key: string): Promise<void> {
  const db = await openIndexedDb();
  if (!db) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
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

function parseAutosaveIndex(raw: string | null): AutosaveIndexEntry[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const entries: AutosaveIndexEntry[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { sessionId?: unknown }).sessionId === 'string' &&
        typeof (item as { savedAt?: unknown }).savedAt === 'string'
      ) {
        const sessionId = (item as { sessionId: string }).sessionId;
        const savedAt = (item as { savedAt: string }).savedAt;
        if (sessionId.length > 0 && savedAt.length > 0) {
          entries.push({ sessionId, savedAt });
        }
      }
    }
    entries.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    return entries;
  } catch {
    return [];
  }
}

function upsertIndexEntry(
  entries: readonly AutosaveIndexEntry[],
  next: AutosaveIndexEntry
): { readonly kept: AutosaveIndexEntry[]; readonly evicted: AutosaveIndexEntry[] } {
  const filtered = entries.filter((entry) => entry.sessionId !== next.sessionId);
  const merged = [next, ...filtered];
  merged.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return {
    kept: merged.slice(0, MAX_AUTOSAVE_DRAFTS),
    evicted: merged.slice(MAX_AUTOSAVE_DRAFTS),
  };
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
 * Persist a document under the given sessionId (defaults to the current tab session)
 * without overwriting drafts owned by other open tabs/windows.
 */
export async function saveAutosave(
  document: NeoCadeDocument,
  storage?: StorageLike | null,
  sessionId?: string
): Promise<boolean> {
  const resolvedSessionId = sessionId ?? getCurrentSessionId();
  const savedAt = new Date().toISOString();
  const payload = JSON.stringify({
    savedAt,
    document,
  });

  let saved = false;
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.setItem(localDraftKey(resolvedSessionId), payload);
      const currentEntries = parseAutosaveIndex(
        targetStorage.getItem(AUTOSAVE_INDEX_KEY)
      );
      const { kept, evicted } = upsertIndexEntry(currentEntries, {
        sessionId: resolvedSessionId,
        savedAt,
      });
      targetStorage.setItem(AUTOSAVE_INDEX_KEY, JSON.stringify(kept));
      for (const old of evicted) {
        targetStorage.removeItem(localDraftKey(old.sessionId));
      }
      saved = true;
    } catch {
      // Quota exceeded or disabled storage; try IndexedDB below
    }
  }

  if (storage === undefined) {
    const idbOk = await idbWrite(idbDraftKey(resolvedSessionId), payload);
    if (idbOk) {
      const idbEntries = parseAutosaveIndex(await idbRead(IDB_INDEX_RECORD_KEY));
      const { kept, evicted } = upsertIndexEntry(idbEntries, {
        sessionId: resolvedSessionId,
        savedAt,
      });
      await idbWrite(IDB_INDEX_RECORD_KEY, JSON.stringify(kept));
      for (const old of evicted) {
        await idbDelete(idbDraftKey(old.sessionId));
      }
    }
    saved = saved || idbOk;
  }

  return saved;
}

/**
 * Load and validate a specific session's autosaved draft, or (when sessionId is omitted)
 * the most recent valid draft with legacy v1 migration fallback.
 */
export async function loadAutosave(
  storage?: StorageLike | null,
  sessionId?: string
): Promise<AutosaveRecord | null> {
  const result = await loadAutosaveWithSession(storage, sessionId);
  return result?.record ?? null;
}

async function loadAutosaveWithSession(
  storage?: StorageLike | null,
  sessionId?: string
): Promise<{
  readonly sessionId: string | null;
  readonly record: AutosaveRecord;
  readonly isLegacy: boolean;
} | null> {
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;

  if (sessionId !== undefined) {
    if (storage === undefined) {
      const idbRaw = await idbRead(idbDraftKey(sessionId));
      const idbRecord = parseStoredAutosave(idbRaw);
      if (idbRecord) {
        return { sessionId, record: idbRecord, isLegacy: false };
      }
    }
    if (targetStorage) {
      try {
        const localRecord = parseStoredAutosave(
          targetStorage.getItem(localDraftKey(sessionId))
        );
        if (localRecord) {
          return { sessionId, record: localRecord, isLegacy: false };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  // No sessionId provided: find most recent valid draft from v2 index
  if (storage === undefined) {
    const idbEntries = parseAutosaveIndex(await idbRead(IDB_INDEX_RECORD_KEY));
    for (const entry of idbEntries) {
      const record = parseStoredAutosave(await idbRead(idbDraftKey(entry.sessionId)));
      if (record) {
        return { sessionId: entry.sessionId, record, isLegacy: false };
      }
    }
    const idbLegacy = parseStoredAutosave(await idbRead(IDB_LEGACY_RECORD_KEY));
    if (idbLegacy) {
      return { sessionId: null, record: idbLegacy, isLegacy: true };
    }
  }

  if (targetStorage) {
    try {
      const localEntries = parseAutosaveIndex(
        targetStorage.getItem(AUTOSAVE_INDEX_KEY)
      );
      for (const entry of localEntries) {
        const record = parseStoredAutosave(
          targetStorage.getItem(localDraftKey(entry.sessionId))
        );
        if (record) {
          return { sessionId: entry.sessionId, record, isLegacy: false };
        }
      }
      const legacyRecord = parseStoredAutosave(
        targetStorage.getItem(AUTOSAVE_STORAGE_KEY)
      );
      if (legacyRecord) {
        return { sessionId: null, record: legacyRecord, isLegacy: true };
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function clearLegacyAutosave(storage?: StorageLike | null): Promise<void> {
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  if (storage === undefined) {
    await idbDelete(IDB_LEGACY_RECORD_KEY);
  }
}

/**
 * Remove only the persisted autosave record for the given sessionId
 * (defaults to the current tab session), keeping other tabs' drafts intact.
 */
export async function clearAutosave(
  storage?: StorageLike | null,
  sessionId?: string
): Promise<void> {
  const resolvedSessionId = sessionId ?? getCurrentSessionId();
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.removeItem(localDraftKey(resolvedSessionId));
      const currentEntries = parseAutosaveIndex(
        targetStorage.getItem(AUTOSAVE_INDEX_KEY)
      );
      const nextEntries = currentEntries.filter(
        (entry) => entry.sessionId !== resolvedSessionId
      );
      targetStorage.setItem(AUTOSAVE_INDEX_KEY, JSON.stringify(nextEntries));
    } catch {
      // ignore
    }
  }
  if (storage === undefined) {
    await idbDelete(idbDraftKey(resolvedSessionId));
    const idbEntries = parseAutosaveIndex(await idbRead(IDB_INDEX_RECORD_KEY));
    const nextEntries = idbEntries.filter(
      (entry) => entry.sessionId !== resolvedSessionId
    );
    await idbWrite(IDB_INDEX_RECORD_KEY, JSON.stringify(nextEntries));
  }
}

/**
 * List persisted autosave index entries ordered from most recent to oldest.
 */
export function listAutosaveIndex(storage?: StorageLike | null): AutosaveIndexEntry[] {
  const targetStorage = storage === undefined ? getDefaultLocalStorage() : storage;
  if (!targetStorage) {
    return [];
  }
  try {
    return parseAutosaveIndex(targetStorage.getItem(AUTOSAVE_INDEX_KEY));
  } catch {
    return [];
  }
}

function defaultChannelFactory(): SessionChannelLike | null {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      return new BroadcastChannel(AUTOSAVE_CHANNEL_NAME) as unknown as SessionChannelLike;
    }
  } catch {
    // BroadcastChannel unavailable
  }
  return null;
}

function isSessionChannelMessage(value: unknown): value is SessionChannelMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const msg = value as { type?: unknown; requestId?: unknown; sessionId?: unknown };
  if (msg.type !== 'probe' && msg.type !== 'alive') {
    return false;
  }
  if (typeof msg.requestId !== 'string') {
    return false;
  }
  if (msg.sessionId !== undefined && typeof msg.sessionId !== 'string') {
    return false;
  }
  return true;
}

/**
 * Coordinates live tab/window session IDs over BroadcastChannel so new windows
 * and duplicated tabs never collide with an already-open session.
 */
export function createSessionCoordinator(
  initialSessionId: string,
  channelFactory: () => SessionChannelLike | null = defaultChannelFactory
): SessionCoordinator {
  let currentSessionId = initialSessionId;
  const channel = channelFactory();
  const pendingProbes = new Map<string, Set<string>>();

  if (channel) {
    channel.onmessage = (event) => {
      const data = event.data;
      if (!isSessionChannelMessage(data)) {
        return;
      }
      if (data.type === 'probe' && currentSessionId.length > 0) {
        channel.postMessage({
          type: 'alive',
          requestId: data.requestId,
          sessionId: currentSessionId,
        });
      } else if (data.type === 'alive' && data.sessionId) {
        const bucket = pendingProbes.get(data.requestId);
        if (bucket) {
          bucket.add(data.sessionId);
        }
      }
    };
  }

  return {
    getSessionId: () => currentSessionId,
    setSessionId: (nextSessionId: string) => {
      currentSessionId = nextSessionId;
    },
    probeActiveSessions: (timeoutMs: number = 60) => {
      if (!channel) {
        return Promise.resolve(new Set<string>());
      }
      const requestId = createSessionId();
      const found = new Set<string>();
      pendingProbes.set(requestId, found);
      try {
        channel.postMessage({ type: 'probe', requestId });
      } catch {
        pendingProbes.delete(requestId);
        return Promise.resolve(found);
      }
      return new Promise<Set<string>>((resolve) => {
        setTimeout(() => {
          pendingProbes.delete(requestId);
          resolve(found);
        }, timeoutMs);
      });
    },
    close: () => {
      pendingProbes.clear();
      if (channel) {
        channel.onmessage = null;
        try {
          channel.close();
        } catch {
          // ignore
        }
      }
    },
  };
}

export interface ResolveStartupAutosaveOptions {
  readonly storage?: StorageLike | null;
  readonly sessionStorage?: StorageLike | null;
  readonly coordinator?: SessionCoordinator;
  readonly probeTimeoutMs?: number;
}

/**
 * Determine which sessionId and autosave draft this tab/window should start with:
 * - Reload / reopen closed tab: keep sessionId from sessionStorage and restore its draft.
 * - Duplicate tab: detect active peer owning the same sessionId, clone draft to a fresh sessionId.
 * - Second window (no sessionStorage id, >=1 active peer): allocate a fresh sessionId and start blank.
 * - Cold start (no sessionStorage id, 0 active peers): adopt most recent v2 draft (or migrate legacy v1).
 */
export async function resolveStartupAutosave(
  options: ResolveStartupAutosaveOptions = {}
): Promise<StartupAutosaveResult> {
  const storedId = readStoredSessionId(options.sessionStorage);
  const ownedCoordinator = options.coordinator ? null : createSessionCoordinator('');
  const coordinator = options.coordinator ?? ownedCoordinator;

  try {
    const activePeers = coordinator
      ? await coordinator.probeActiveSessions(options.probeTimeoutMs ?? 60)
      : new Set<string>();

    if (storedId) {
      if (activePeers.has(storedId)) {
        // Duplicated tab: fork the draft into a brand-new sessionId so tabs diverge safely
        const existing = await loadAutosave(options.storage, storedId);
        const forkedId = createSessionId();
        setCurrentSessionId(forkedId, options.sessionStorage);
        coordinator?.setSessionId(forkedId);
        if (existing) {
          await saveAutosave(existing.document, options.storage, forkedId);
        }
        return {
          sessionId: forkedId,
          record: existing,
          adoptedFromExisting: false,
        };
      }

      // Reload / restored closed tab: restore its own isolated draft
      setCurrentSessionId(storedId, options.sessionStorage);
      coordinator?.setSessionId(storedId);
      const record = await loadAutosave(options.storage, storedId);
      return {
        sessionId: storedId,
        record,
        adoptedFromExisting: record !== null,
      };
    }

    if (activePeers.size > 0) {
      // Second window / new tab while another NeoCADe window is open: start clean
      const freshId = createSessionId();
      setCurrentSessionId(freshId, options.sessionStorage);
      coordinator?.setSessionId(freshId);
      return {
        sessionId: freshId,
        record: null,
        adoptedFromExisting: false,
      };
    }

    // Cold start (no other active windows): recover most recent draft (or migrate legacy v1)
    const latest = await loadAutosaveWithSession(options.storage);
    if (latest) {
      if (latest.sessionId && !latest.isLegacy) {
        setCurrentSessionId(latest.sessionId, options.sessionStorage);
        coordinator?.setSessionId(latest.sessionId);
        return {
          sessionId: latest.sessionId,
          record: latest.record,
          adoptedFromExisting: true,
        };
      }
      const migratedId = createSessionId();
      setCurrentSessionId(migratedId, options.sessionStorage);
      coordinator?.setSessionId(migratedId);
      const savedMigrated = await saveAutosave(
        latest.record.document,
        options.storage,
        migratedId
      );
      if (savedMigrated) {
        await clearLegacyAutosave(options.storage);
      }
      return {
        sessionId: migratedId,
        record: latest.record,
        adoptedFromExisting: true,
      };
    }

    const freshId = createSessionId();
    setCurrentSessionId(freshId, options.sessionStorage);
    coordinator?.setSessionId(freshId);
    return {
      sessionId: freshId,
      record: null,
      adoptedFromExisting: false,
    };
  } finally {
    ownedCoordinator?.close();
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
  storage?: StorageLike | null,
  sessionId?: string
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
      await saveAutosave(doc, storage, sessionId);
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
