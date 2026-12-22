import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOSAVE_INDEX_KEY,
  AUTOSAVE_STORAGE_KEY,
  AUTOSAVE_V2_PREFIX,
  MAX_AUTOSAVE_DRAFTS,
  SESSION_ID_STORAGE_KEY,
  clearAutosave,
  createDebouncedAutosaver,
  listAutosaveIndex,
  loadAutosave,
  resetCurrentSessionIdForTests,
  resolveStartupAutosave,
  saveAutosave,
  type SessionCoordinator,
  type StorageLike,
} from '../../src/io/autosave';
import { parseNeoCadeJson, serializeNeoCadeJson } from '../../src/io/fileAdapter';
import { EXAMPLE_CIRCUITS } from '../../src/io/examples';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function createMockCoordinator(peers: readonly string[]): SessionCoordinator {
  let currentId = '';
  return {
    getSessionId: () => currentId,
    setSessionId: (nextId) => {
      currentId = nextId;
    },
    probeActiveSessions: async () => new Set(peers),
    close: () => {},
  };
}

describe('Local Autosave & File Adapter Validation', () => {
  beforeEach(() => {
    resetCurrentSessionIdForTests();
  });

  it('saves, loads, and clears a valid NeoCadeDocument', async () => {
    const storage = createMemoryStorage();
    const doc = EXAMPLE_CIRCUITS[0]!.document;

    const saved = await saveAutosave(doc, storage, 'session-main');
    expect(saved).toBe(true);

    const loaded = await loadAutosave(storage, 'session-main');
    expect(loaded).not.toBeNull();
    expect(loaded?.document).toEqual(doc);

    await clearAutosave(storage, 'session-main');
    const afterClear = await loadAutosave(storage, 'session-main');
    expect(afterClear).toBeNull();
    expect(listAutosaveIndex(storage)).toEqual([]);
  });

  it('isolates drafts across multiple sessions without overwriting or cross-clearing', async () => {
    const storage = createMemoryStorage();
    const docA = EXAMPLE_CIRCUITS[0]!.document;
    const docB = EXAMPLE_CIRCUITS[1]!.document;

    await saveAutosave(docA, storage, 'session-a');
    await saveAutosave(docB, storage, 'session-b');

    expect((await loadAutosave(storage, 'session-a'))?.document).toEqual(docA);
    expect((await loadAutosave(storage, 'session-b'))?.document).toEqual(docB);
    expect(listAutosaveIndex(storage)).toHaveLength(2);

    await clearAutosave(storage, 'session-a');
    expect(await loadAutosave(storage, 'session-a')).toBeNull();
    expect((await loadAutosave(storage, 'session-b'))?.document).toEqual(docB);
  });

  it('returns null when autosave data is corrupted or fails Zod validation', async () => {
    const storage = createMemoryStorage();
    storage.setItem(AUTOSAVE_STORAGE_KEY, '{not valid json');
    expect(await loadAutosave(storage)).toBeNull();

    storage.setItem(
      AUTOSAVE_STORAGE_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), document: { format: 'bad' } })
    );
    expect(await loadAutosave(storage)).toBeNull();
  });

  it('migrates legacy v1 autosave on cold start and removes the legacy key', async () => {
    const storage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    const doc = EXAMPLE_CIRCUITS[0]!.document;

    storage.setItem(
      AUTOSAVE_STORAGE_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), document: doc })
    );

    const startup = await resolveStartupAutosave({
      storage,
      sessionStorage,
      coordinator: createMockCoordinator([]),
    });

    expect(startup.adoptedFromExisting).toBe(true);
    expect(startup.record?.document).toEqual(doc);
    expect(sessionStorage.getItem(SESSION_ID_STORAGE_KEY)).toBe(startup.sessionId);
    expect(storage.getItem(AUTOSAVE_STORAGE_KEY)).toBeNull();
    expect((await loadAutosave(storage, startup.sessionId))?.document).toEqual(doc);
  });

  it('prunes old drafts beyond MAX_AUTOSAVE_DRAFTS', async () => {
    vi.useFakeTimers();
    try {
      const storage = createMemoryStorage();
      const doc = EXAMPLE_CIRCUITS[0]!.document;

      for (let i = 0; i < MAX_AUTOSAVE_DRAFTS + 3; i++) {
        vi.setSystemTime(new Date(1_700_000_000_000 + i * 1000));
        await saveAutosave(doc, storage, `s-${i}`);
      }

      const index = listAutosaveIndex(storage);
      expect(index).toHaveLength(MAX_AUTOSAVE_DRAFTS);
      expect(storage.getItem(`${AUTOSAVE_V2_PREFIX}s-0`)).toBeNull();
      expect(storage.getItem(`${AUTOSAVE_V2_PREFIX}s-1`)).toBeNull();
      expect(storage.getItem(`${AUTOSAVE_V2_PREFIX}s-2`)).toBeNull();
      expect(storage.getItem(`${AUTOSAVE_V2_PREFIX}s-${MAX_AUTOSAVE_DRAFTS + 2}`)).not.toBeNull();
      expect(storage.getItem(AUTOSAVE_INDEX_KEY)).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles cold start, second window, reload, and duplicated tab via resolveStartupAutosave', async () => {
    const storage = createMemoryStorage();
    const docA = EXAMPLE_CIRCUITS[0]!.document;
    const docB = EXAMPLE_CIRCUITS[1]!.document;

    await saveAutosave(docA, storage, 'session-a');

    // 1. Cold start (no sessionStorage id, no active peers) adopts most recent draft
    const coldSession = createMemoryStorage();
    const cold = await resolveStartupAutosave({
      storage,
      sessionStorage: coldSession,
      coordinator: createMockCoordinator([]),
    });
    expect(cold.sessionId).toBe('session-a');
    expect(cold.record?.document).toEqual(docA);
    expect(cold.adoptedFromExisting).toBe(true);

    // 2. Second window (no sessionStorage id, active peer exists) starts blank with fresh id
    const secondWindowSession = createMemoryStorage();
    const second = await resolveStartupAutosave({
      storage,
      sessionStorage: secondWindowSession,
      coordinator: createMockCoordinator(['session-a']),
    });
    expect(second.sessionId).not.toBe('session-a');
    expect(second.record).toBeNull();
    expect(second.adoptedFromExisting).toBe(false);
    await saveAutosave(docB, storage, second.sessionId);

    // 3. Reload (sessionStorage id present, peer not alive) restores its own draft
    const reloadSession = createMemoryStorage();
    reloadSession.setItem(SESSION_ID_STORAGE_KEY, second.sessionId);
    const reloaded = await resolveStartupAutosave({
      storage,
      sessionStorage: reloadSession,
      coordinator: createMockCoordinator(['session-a']),
    });
    expect(reloaded.sessionId).toBe(second.sessionId);
    expect(reloaded.record?.document).toEqual(docB);
    expect(reloaded.adoptedFromExisting).toBe(true);

    // 4. Duplicate tab (sessionStorage id present AND peer already alive) forks to a new id
    const dupSession = createMemoryStorage();
    dupSession.setItem(SESSION_ID_STORAGE_KEY, 'session-a');
    const dup = await resolveStartupAutosave({
      storage,
      sessionStorage: dupSession,
      coordinator: createMockCoordinator(['session-a']),
    });
    expect(dup.sessionId).not.toBe('session-a');
    expect(dup.record?.document).toEqual(docA);
    expect(dup.adoptedFromExisting).toBe(false);
    expect(dupSession.getItem(SESSION_ID_STORAGE_KEY)).toBe(dup.sessionId);
    expect((await loadAutosave(storage, dup.sessionId))?.document).toEqual(docA);
  });

  it('debounces autosave writes and flushes on demand', async () => {
    vi.useFakeTimers();
    try {
      const storage = createMemoryStorage();
      const saver = createDebouncedAutosaver(500, storage, 'session-debounce');
      const doc1 = EXAMPLE_CIRCUITS[0]!.document;
      const doc2 = EXAMPLE_CIRCUITS[1]!.document;

      saver.schedule(doc1);
      saver.schedule(doc2);

      // Not persisted yet before delay
      expect(await loadAutosave(storage, 'session-debounce')).toBeNull();

      await vi.advanceTimersByTimeAsync(500);
      const loaded = await loadAutosave(storage, 'session-debounce');
      expect(loaded?.document).toEqual(doc2);

      // Explicit flush persists immediately
      const doc3 = EXAMPLE_CIRCUITS[2]!.document;
      saver.schedule(doc3);
      await saver.flush();
      const flushed = await loadAutosave(storage, 'session-debounce');
      expect(flushed?.document).toEqual(doc3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('validates serialized .neocade.json with Zod and rejects invalid wires', () => {
    const doc = EXAMPLE_CIRCUITS[0]!.document;
    const raw = serializeNeoCadeJson(doc);
    const parsed = parseNeoCadeJson(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document).toEqual(doc);
    }

    const badJson = parseNeoCadeJson('{invalid');
    expect(badJson.ok).toBe(false);

    // Inject diagonal wire -> must fail Zod validation
    const mutated = structuredClone(doc);
    mutated.sheets[0]!.wires.push({
      id: 'diag-wire',
      x1: 10,
      y1: 10,
      x2: 20,
      y2: 20,
      style: 'PHASE',
    });
    const invalidWire = parseNeoCadeJson(JSON.stringify(mutated));
    expect(invalidWire.ok).toBe(false);
  });
});
