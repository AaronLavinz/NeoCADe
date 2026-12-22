import type { Potential } from '../model';
import type { DisjointSetUnion } from './dsu';
import type { NetShortCircuit, PotentialPair, SourceInjection } from './potentials';

export interface ZeroImpedanceEdge {
  readonly u: number;
  readonly v: number;
  readonly protection?: {
    readonly componentId: string;
    readonly tag: string;
    readonly poleIndex: number;
    readonly protectionType: 'fuse' | 'fuse_disconnector' | 'mcb' | 'rcd' | 'motor_breaker' | 'overvoltage';
    readonly independentPoles: boolean;
  };
}

export interface ProtectionTripDecision {
  readonly componentId: string;
  readonly tag: string;
  readonly poleIndex: number;
  readonly independentPoles: boolean;
  readonly protectionType: 'fuse' | 'fuse_disconnector' | 'mcb' | 'rcd' | 'motor_breaker' | 'overvoltage';
  readonly faultPair: PotentialPair;
}

export interface ShortCircuitResolution {
  readonly trips: readonly ProtectionTripDecision[];
  readonly unresolvedFaults: readonly NetShortCircuit[];
}

interface AdjEntry {
  readonly to: number;
  readonly edge: ZeroImpedanceEdge;
}

/**
 * Find a shortest zero-impedance path between any vertex in `sourcesA` and any vertex in `sourcesB`
 * using BFS, returning the list of edges along the path (or null if unreachable).
 */
function findShortestPath(
  adj: ReadonlyMap<number, readonly AdjEntry[]>,
  sourcesA: ReadonlySet<number>,
  sourcesB: ReadonlySet<number>
): ZeroImpedanceEdge[] | null {
  const queue: number[] = [];
  const visited = new Set<number>();
  const parentVertex = new Map<number, number>();
  const parentEdge = new Map<number, ZeroImpedanceEdge>();

  for (const s of sourcesA) {
    if (sourcesB.has(s)) {
      return [];
    }
    visited.add(s);
    queue.push(s);
  }

  let head = 0;
  let foundTarget: number | undefined;

  while (head < queue.length) {
    const curr = queue[head++]!;
    const neighbors = adj.get(curr);
    if (!neighbors) {
      continue;
    }
    for (const entry of neighbors) {
      if (visited.has(entry.to)) {
        continue;
      }
      visited.add(entry.to);
      parentVertex.set(entry.to, curr);
      parentEdge.set(entry.to, entry.edge);
      if (sourcesB.has(entry.to)) {
        foundTarget = entry.to;
        break;
      }
      queue.push(entry.to);
    }
    if (foundTarget !== undefined) {
      break;
    }
  }

  if (foundTarget === undefined) {
    return null;
  }

  const path: ZeroImpedanceEdge[] = [];
  let curr: number | undefined = foundTarget;
  while (curr !== undefined && !sourcesA.has(curr)) {
    const edge = parentEdge.get(curr);
    if (edge) {
      path.push(edge);
    }
    curr = parentVertex.get(curr);
  }
  path.reverse();
  return path;
}

/**
 * Realistic workshop short-circuit resolution:
 * For each shorted net and each conflicting potential pair:
 * - Runs BFS on the zero-impedance subgraph to find a fault path between conflicting sources.
 * - If a protection device (RCD for PE faults, or downstream-most MCB/fuse/motor_breaker)
 *   lies on the path, trips it so the fixed-point loop re-evaluates cleanly without FAULT_STOP.
 * - If no protection exists on the fault path, marks the fault as unresolved -> FAULT_STOP.
 */
export function resolveShortCircuits(
  faults: readonly NetShortCircuit[],
  edges: readonly ZeroImpedanceEdge[],
  dsu: DisjointSetUnion,
  injections: readonly SourceInjection[]
): ShortCircuitResolution {
  if (faults.length === 0) {
    return { trips: [], unresolvedFaults: [] };
  }

  // Build adjacency list only for edges in faulted nets
  const faultNetSet = new Set(faults.map((f) => f.netId));
  const adj = new Map<number, AdjEntry[]>();

  for (const edge of edges) {
    if (!faultNetSet.has(dsu.find(edge.u))) {
      continue;
    }
    let listU = adj.get(edge.u);
    if (!listU) {
      listU = [];
      adj.set(edge.u, listU);
    }
    listU.push({ to: edge.v, edge });

    let listV = adj.get(edge.v);
    if (!listV) {
      listV = [];
      adj.set(edge.v, listV);
    }
    listV.push({ to: edge.u, edge });
  }

  // Index source vertices by (netId -> potential -> Set<vertexId>)
  const sourcesByNetAndPot = new Map<number, Map<Potential, Set<number>>>();
  for (const inj of injections) {
    const netId = dsu.find(inj.vertexId);
    if (!faultNetSet.has(netId)) {
      continue;
    }
    let byPot = sourcesByNetAndPot.get(netId);
    if (!byPot) {
      byPot = new Map<Potential, Set<number>>();
      sourcesByNetAndPot.set(netId, byPot);
    }
    let set = byPot.get(inj.potential);
    if (!set) {
      set = new Set<number>();
      byPot.set(inj.potential, set);
    }
    set.add(inj.vertexId);
  }

  const trips: ProtectionTripDecision[] = [];
  const trippedKeys = new Set<string>();
  const unresolvedFaults: NetShortCircuit[] = [];

  for (const fault of faults) {
    const byPot = sourcesByNetAndPot.get(fault.netId);
    let faultHasUnresolvedPair = false;

    for (const pair of fault.faultPairs) {
      const [pA, pB] = pair;
      const sourcesA = byPot?.get(pA);
      const sourcesB = byPot?.get(pB);
      if (!sourcesA || !sourcesB) {
        faultHasUnresolvedPair = true;
        continue;
      }

      const path = findShortestPath(adj, sourcesA, sourcesB);
      if (!path || path.length === 0) {
        faultHasUnresolvedPair = true;
        continue;
      }

      // Collect protection edges along the path along with their index
      const protCandidates: {
        index: number;
        prot: NonNullable<ZeroImpedanceEdge['protection']>;
      }[] = [];

      for (let i = 0; i < path.length; i++) {
        const prot = path[i]?.protection;
        if (prot) {
          protCandidates.push({ index: i, prot });
        }
      }

      if (protCandidates.length === 0) {
        faultHasUnresolvedPair = true;
        continue;
      }

      const isEarthFault = pA === 'PE' || pB === 'PE';
      const rcdCandidates = isEarthFault
        ? protCandidates.filter((c) => c.prot.protectionType === 'rcd')
        : [];
      const pool = rcdCandidates.length > 0 ? rcdCandidates : protCandidates;

      // Pick the protection closest to the middle/fault point (maximizing distance from nearest source)
      let chosen = pool[0]!;
      let bestScore = Math.min(chosen.index, path.length - 1 - chosen.index);
      for (let i = 1; i < pool.length; i++) {
        const cand = pool[i]!;
        const score = Math.min(cand.index, path.length - 1 - cand.index);
        if (score > bestScore) {
          bestScore = score;
          chosen = cand;
        }
      }

      const key = chosen.prot.independentPoles
        ? `${chosen.prot.componentId}:${chosen.prot.poleIndex}`
        : chosen.prot.componentId;
      if (!trippedKeys.has(key)) {
        trippedKeys.add(key);
        trips.push({
          componentId: chosen.prot.componentId,
          tag: chosen.prot.tag,
          poleIndex: chosen.prot.poleIndex,
          independentPoles: chosen.prot.independentPoles,
          protectionType: chosen.prot.protectionType,
          faultPair: pair,
        });
      }
    }

    if (faultHasUnresolvedPair) {
      unresolvedFaults.push(fault);
    }
  }

  return { trips, unresolvedFaults };
}
