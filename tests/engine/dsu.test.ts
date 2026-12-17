import { describe, expect, it } from 'vitest';
import { DisjointSetUnion } from '../../src/engine';

describe('DisjointSetUnion', () => {
  it('initializes every element in its own singleton set', () => {
    const dsu = new DisjointSetUnion(5);
    for (let i = 0; i < 5; i++) {
      expect(dsu.find(i)).toBe(i);
    }
    expect(dsu.connected(0, 1)).toBe(false);
  });

  it('merges sets transitively and returns false on redundant union', () => {
    const dsu = new DisjointSetUnion(6);
    expect(dsu.union(0, 1)).toBe(true);
    expect(dsu.union(1, 2)).toBe(true);
    expect(dsu.union(3, 4)).toBe(true);

    expect(dsu.connected(0, 2)).toBe(true);
    expect(dsu.connected(0, 3)).toBe(false);
    expect(dsu.union(0, 2)).toBe(false);

    expect(dsu.union(2, 4)).toBe(true);
    expect(dsu.connected(0, 3)).toBe(true);
    expect(dsu.connected(0, 5)).toBe(false);
  });

  it('rejects negative size', () => {
    expect(() => new DisjointSetUnion(-1)).toThrow(RangeError);
  });
});
