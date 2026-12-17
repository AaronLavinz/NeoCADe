import type { Potential } from '../../model';
import { isAcPhase } from '../potentials';

/**
 * Evaluate whether a two-terminal load (coil, timer coil, pilot lamp, buzzer, 1-phase motor)
 * is energized across two distinct nets.
 *
 * Energized conditions (SPEC.md 6.6):
 * - netA !== netB
 * - AC 230V single-phase: one side has L1/L2/L3 and the other side has N
 * - AC 400V two-phase: one side has phase a, other side has phase b, with a !== b
 * - DC 24V: one side has DC_POS and the other side has DC_NEG
 */
export function isTwoTerminalLoadEnergized(
  netA: number | undefined,
  netB: number | undefined,
  potentialsA: ReadonlySet<Potential> | undefined,
  potentialsB: ReadonlySet<Potential> | undefined
): boolean {
  if (
    netA === undefined ||
    netB === undefined ||
    netA === netB ||
    !potentialsA ||
    !potentialsB ||
    potentialsA.size === 0 ||
    potentialsB.size === 0
  ) {
    return false;
  }

  // AC 230V: Phase on one side, Neutral on the other
  const hasPhaseA = hasAnyAcPhase(potentialsA);
  const hasPhaseB = hasAnyAcPhase(potentialsB);
  if ((hasPhaseA && potentialsB.has('N')) || (hasPhaseB && potentialsA.has('N'))) {
    return true;
  }

  // AC 400V: Two distinct phases across terminals
  if (hasPhaseA && hasPhaseB) {
    for (const pA of potentialsA) {
      if (!isAcPhase(pA)) {
        continue;
      }
      for (const pB of potentialsB) {
        if (isAcPhase(pB) && pA !== pB) {
          return true;
        }
      }
    }
  }

  // DC 24V: DC_POS on one side, DC_NEG on the other
  if (
    (potentialsA.has('DC_POS') && potentialsB.has('DC_NEG')) ||
    (potentialsB.has('DC_POS') && potentialsA.has('DC_NEG'))
  ) {
    return true;
  }

  return false;
}

function hasAnyAcPhase(pots: ReadonlySet<Potential>): boolean {
  for (const p of pots) {
    if (isAcPhase(p)) {
      return true;
    }
  }
  return false;
}
