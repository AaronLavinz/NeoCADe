import { describe, expect, it, vi } from 'vitest';
import {
  AUTOSAVE_STORAGE_KEY,
  clearAutosave,
  createDebouncedAutosaver,
  loadAutosave,
  saveAutosave,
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

describe('Local Autosave & File Adapter Validation', () => {
  it('saves, loads, and clears a valid NeoCadeDocument', async () => {
    const storage = createMemoryStorage();
    const doc = EXAMPLE_CIRCUITS[0]!.document;

    const saved = await saveAutosave(doc, storage);
    expect(saved).toBe(true);

    const loaded = await loadAutosave(storage);
    expect(loaded).not.toBeNull();
    expect(loaded?.document).toEqual(doc);

    await clearAutosave(storage);
    const afterClear = await loadAutosave(storage);
    expect(afterClear).toBeNull();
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

  it('debounces autosave writes and flushes on demand', async () => {
    vi.useFakeTimers();
    try {
      const storage = createMemoryStorage();
      const saver = createDebouncedAutosaver(500, storage);
      const doc1 = EXAMPLE_CIRCUITS[0]!.document;
      const doc2 = EXAMPLE_CIRCUITS[1]!.document;

      saver.schedule(doc1);
      saver.schedule(doc2);

      // Not persisted yet before delay
      expect(await loadAutosave(storage)).toBeNull();

      await vi.advanceTimersByTimeAsync(500);
      const loaded = await loadAutosave(storage);
      expect(loaded?.document).toEqual(doc2);

      // Explicit flush persists immediately
      const doc3 = EXAMPLE_CIRCUITS[2]!.document;
      saver.schedule(doc3);
      await saver.flush();
      const flushed = await loadAutosave(storage);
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
