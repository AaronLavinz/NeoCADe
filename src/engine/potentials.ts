import { getComponentSpec, type ComponentInstance, type Potential } from '../model';
import type { DisjointSetUnion } from './dsu';
import { pinKey, type CircuitTopology } from './topology';

export type PotentialPair = readonly [Potential, Potential];

export interface NetShortCircuit {
  readonly netId: number;
  readonly potentials: readonly Potential[];
  readonly faultPairs: readonly PotentialPair[];
}

export interface SourceInjection {
  readonly vertexId: number;
  readonly potential: Potential;
  readonly componentId: string;
}

const AC_PHASES: ReadonlySet<Potential> = new Set(['L1', 'L2', 'L3']);
const DC_POTENTIALS: ReadonlySet<Potential> = new Set(['DC_POS', 'DC_NEG']);
const AC_ACTIVE_OR_NEUTRAL: ReadonlySet<Potential> = new Set([
  'L1',
  'L2',
  'L3',
  'N',
]);

const POTENTIAL_ORDER: readonly Potential[] = [
  'L1',
  'L2',
  'L3',
  'N',
  'PE',
  'DC_POS',
  'DC_NEG',
];

export function isAcPhase(p: Potential): p is 'L1' | 'L2' | 'L3' {
  return AC_PHASES.has(p);
}

/**
 * Check if two distinct potentials on the same zero-impedance net constitute a short circuit.
 */
export function isConflictingPair(a: Potential, b: Potential): boolean {
  if (a === b) {
    return false;
  }

  // Phase-to-Phase
  if (AC_PHASES.has(a) && AC_PHASES.has(b)) {
    return true;
  }

  // Phase-to-Neutral
  if ((AC_PHASES.has(a) && b === 'N') || (AC_PHASES.has(b) && a === 'N')) {
    return true;
  }

  // Phase-to-PE (earth fault)
  if ((AC_PHASES.has(a) && b === 'PE') || (AC_PHASES.has(b) && a === 'PE')) {
    return true;
  }

  // DC+ to DC-
  if (
    (a === 'DC_POS' && b === 'DC_NEG') ||
    (a === 'DC_NEG' && b === 'DC_POS')
  ) {
    return true;
  }

  // Mixed AC (L1/L2/L3/N) with DC (DC_POS/DC_NEG)
  if (
    (AC_ACTIVE_OR_NEUTRAL.has(a) && DC_POTENTIALS.has(b)) ||
    (AC_ACTIVE_OR_NEUTRAL.has(b) && DC_POTENTIALS.has(a))
  ) {
    return true;
  }

  return false;
}

/**
 * Collect all source pin injections from placed source components.
 */
export function collectSourceInjections(
  components: readonly ComponentInstance[],
  topology: CircuitTopology
): SourceInjection[] {
  const injections: SourceInjection[] = [];
  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec || spec.role.kind !== 'source') {
      continue;
    }
    for (const [pinId, potential] of Object.entries(spec.role.pinPotentials)) {
      const vertexId = topology.pinToVertex.get(pinKey(comp.id, pinId));
      if (vertexId !== undefined) {
        injections.push({ vertexId, potential, componentId: comp.id });
      }
    }
  }
  return injections;
}

/**
 * Propagate potentials from sources to each connected component (netId) of the DSU.
 */
export function propagatePotentials(
  dsu: DisjointSetUnion,
  injections: readonly SourceInjection[]
): Map<number, Set<Potential>> {
  const netPotentials = new Map<number, Set<Potential>>();

  for (const inj of injections) {
    const netId = dsu.find(inj.vertexId);
    let set = netPotentials.get(netId);
    if (!set) {
      set = new Set<Potential>();
      netPotentials.set(netId, set);
    }
    set.add(inj.potential);
  }

  return netPotentials;
}

/**
 * Detect all nets that contain two or more conflicting potentials.
 */
export function detectShortCircuits(
  netPotentials: ReadonlyMap<number, ReadonlySet<Potential>>
): NetShortCircuit[] {
  const faults: NetShortCircuit[] = [];

  for (const [netId, potSet] of netPotentials.entries()) {
    if (potSet.size < 2) {
      continue;
    }
    const ordered = POTENTIAL_ORDER.filter((p) => potSet.has(p));
    const pairs: PotentialPair[] = [];

    for (let i = 0; i < ordered.length; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const a = ordered[i]!;
        const b = ordered[j]!;
        if (isConflictingPair(a, b)) {
          pairs.push([a, b]);
        }
      }
    }

    if (pairs.length > 0) {
      faults.push({
        netId,
        potentials: ordered,
        faultPairs: pairs,
      });
    }
  }

  return faults;
}
