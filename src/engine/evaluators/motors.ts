import type { Potential } from '../../model';
import { isAcPhase } from '../potentials';
import { isTwoTerminalLoadEnergized } from './coilsAndLamps';

export type MotorRunState =
  | 'STOPPED'
  | 'RUNNING_CW'
  | 'RUNNING_CCW'
  | 'PHASE_FAULT'
  | 'WIRING_FAULT';

export type MotorConnectionMode = 'NONE' | 'DIRECT' | 'STAR' | 'DELTA';

export interface MotorEvaluation {
  readonly state: MotorRunState;
  readonly mode: MotorConnectionMode;
}

type AcPhase = 'L1' | 'L2' | 'L3';

const STOPPED: MotorEvaluation = { state: 'STOPPED', mode: 'NONE' };

function getSingleAcPhase(
  pots: ReadonlySet<Potential> | undefined
): AcPhase | undefined {
  if (!pots) {
    return undefined;
  }
  let found: AcPhase | undefined;
  for (const p of pots) {
    if (isAcPhase(p)) {
      if (found !== undefined) {
        // Multiple phases on same pin (short circuit handled elsewhere)
        return undefined;
      }
      found = p;
    }
  }
  return found;
}

function hasAnyAcPhase(pots: ReadonlySet<Potential> | undefined): boolean {
  if (!pots) {
    return false;
  }
  for (const p of pots) {
    if (isAcPhase(p)) {
      return true;
    }
  }
  return false;
}

function classifyPhaseTriple(
  p1: AcPhase | undefined,
  p2: AcPhase | undefined,
  p3: AcPhase | undefined
): 'CW' | 'CCW' | 'PHASE_FAULT' | 'STOPPED' {
  const present = [p1, p2, p3].filter((p): p is AcPhase => p !== undefined);
  const distinct = new Set(present);

  if (p1 && p2 && p3 && distinct.size === 3) {
    if (
      (p1 === 'L1' && p2 === 'L2' && p3 === 'L3') ||
      (p1 === 'L2' && p2 === 'L3' && p3 === 'L1') ||
      (p1 === 'L3' && p2 === 'L1' && p3 === 'L2')
    ) {
      return 'CW';
    }
    return 'CCW';
  }

  if (distinct.size === 2) {
    return 'PHASE_FAULT';
  }

  return 'STOPPED';
}

/**
 * Line-to-line phasor angle (in degrees, multiples of 30°) for (V_from - V_to),
 * where L1 = 0°, L2 = 240° (-120°), L3 = 120° (+120°).
 */
function lineVoltageAngleDeg(from: AcPhase, to: AcPhase): number | undefined {
  if (from === to) {
    return undefined;
  }
  if (from === 'L1' && to === 'L2') return 30;
  if (from === 'L2' && to === 'L3') return 270;
  if (from === 'L3' && to === 'L1') return 150;
  if (from === 'L2' && to === 'L1') return 210;
  if (from === 'L3' && to === 'L2') return 90;
  if (from === 'L1' && to === 'L3') return 330;
  return undefined;
}

function mod360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Evaluate a 3-terminal three-phase motor (`motor_3ph_3t`: U1, V1, W1).
 */
export function evaluateMotor3Ph3T(
  potU1: ReadonlySet<Potential> | undefined,
  potV1: ReadonlySet<Potential> | undefined,
  potW1: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const pU = getSingleAcPhase(potU1);
  const pV = getSingleAcPhase(potV1);
  const pW = getSingleAcPhase(potW1);

  const kind = classifyPhaseTriple(pU, pV, pW);
  if (kind === 'CW') {
    return { state: 'RUNNING_CW', mode: 'DIRECT' };
  }
  if (kind === 'CCW') {
    return { state: 'RUNNING_CCW', mode: 'DIRECT' };
  }
  if (kind === 'PHASE_FAULT') {
    return { state: 'PHASE_FAULT', mode: 'NONE' };
  }
  return STOPPED;
}

export interface Motor6Terminals {
  readonly netU1: number | undefined;
  readonly netV1: number | undefined;
  readonly netW1: number | undefined;
  readonly netU2: number | undefined;
  readonly netV2: number | undefined;
  readonly netW2: number | undefined;
  readonly potU1: ReadonlySet<Potential> | undefined;
  readonly potV1: ReadonlySet<Potential> | undefined;
  readonly potW1: ReadonlySet<Potential> | undefined;
  readonly potU2: ReadonlySet<Potential> | undefined;
  readonly potV2: ReadonlySet<Potential> | undefined;
  readonly potW2: ReadonlySet<Potential> | undefined;
}

/**
 * Evaluate a 6-terminal three-phase motor (`motor_3ph_6t`: U1, V1, W1 / W2, U2, V2).
 * Windings: W_U = (U1, U2), W_V = (V1, V2), W_W = (W1, W2).
 */
export function evaluateMotor3Ph6T(t: Motor6Terminals): MotorEvaluation {
  // 1. Check STAR bridge on bottom terminals (U2, V2, W2)
  const bottomStar =
    t.netU2 !== undefined &&
    t.netU2 === t.netV2 &&
    t.netV2 === t.netW2 &&
    !hasAnyAcPhase(t.potU2);

  if (bottomStar) {
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU1),
      getSingleAcPhase(t.potV1),
      getSingleAcPhase(t.potW1)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'STAR' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'STAR' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
    return STOPPED;
  }

  // 2. Check symmetric STAR bridge on top terminals (U1, V1, W1)
  const topStar =
    t.netU1 !== undefined &&
    t.netU1 === t.netV1 &&
    t.netV1 === t.netW1 &&
    !hasAnyAcPhase(t.potU1);

  if (topStar) {
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU2),
      getSingleAcPhase(t.potV2),
      getSingleAcPhase(t.potW2)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'STAR' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'STAR' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
    return STOPPED;
  }

  // 3. Check DELTA (each winding sees a distinct phase-to-phase voltage)
  const u1 = getSingleAcPhase(t.potU1);
  const u2 = getSingleAcPhase(t.potU2);
  const v1 = getSingleAcPhase(t.potV1);
  const v2 = getSingleAcPhase(t.potV2);
  const w1 = getSingleAcPhase(t.potW1);
  const w2 = getSingleAcPhase(t.potW2);

  const angU = u1 && u2 ? lineVoltageAngleDeg(u1, u2) : undefined;
  const angV = v1 && v2 ? lineVoltageAngleDeg(v1, v2) : undefined;
  const angW = w1 && w2 ? lineVoltageAngleDeg(w1, w2) : undefined;

  if (angU !== undefined && angV !== undefined && angW !== undefined) {
    const dUV = mod360(angV - angU);
    const dVW = mod360(angW - angV);

    if (dUV === 240 && dVW === 240) {
      return { state: 'RUNNING_CW', mode: 'DELTA' };
    }
    if (dUV === 120 && dVW === 120) {
      return { state: 'RUNNING_CCW', mode: 'DELTA' };
    }
    return { state: 'WIRING_FAULT', mode: 'NONE' };
  }

  // 4. Incomplete Delta / Phase fault: at least one winding energized across 2 phases
  if (angU !== undefined || angV !== undefined || angW !== undefined) {
    return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  return STOPPED;
}

/**
 * Evaluate a single-phase AC motor (`motor_1ph`: U1, U2).
 */
export function evaluateMotor1Ph(
  netU1: number | undefined,
  netU2: number | undefined,
  potU1: ReadonlySet<Potential> | undefined,
  potU2: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  return isTwoTerminalLoadEnergized(netU1, netU2, potU1, potU2)
    ? { state: 'RUNNING_CW', mode: 'DIRECT' }
    : STOPPED;
}
