/**
 * Disjoint Set Union (Union-Find) with path compression and union by rank.
 * Pure TypeScript, zero external dependencies.
 */
export class DisjointSetUnion {
  private readonly parent: Int32Array;
  private readonly rank: Uint8Array;

  constructor(size: number) {
    if (!Number.isInteger(size) || size < 0) {
      throw new RangeError(`DSU size must be a non-negative integer, got ${size}`);
    }
    this.parent = new Int32Array(size);
    this.rank = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      this.parent[i] = i;
    }
  }

  get size(): number {
    return this.parent.length;
  }

  find(x: number): number {
    let root = x;
    while (this.parent[root] !== root) {
      const next = this.parent[root];
      if (next === undefined) {
        throw new RangeError(`DSU index out of bounds: ${x}`);
      }
      root = next;
    }

    let curr = x;
    while (curr !== root) {
      const next = this.parent[curr]!;
      this.parent[curr] = root;
      curr = next;
    }

    return root;
  }

  union(a: number, b: number): boolean {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) {
      return false;
    }

    const rankA = this.rank[rootA] ?? 0;
    const rankB = this.rank[rootB] ?? 0;

    if (rankA < rankB) {
      this.parent[rootA] = rootB;
    } else if (rankA > rankB) {
      this.parent[rootB] = rootA;
    } else {
      this.parent[rootB] = rootA;
      this.rank[rootA] = rankA + 1;
    }

    return true;
  }

  connected(a: number, b: number): boolean {
    return this.find(a) === this.find(b);
  }
}
