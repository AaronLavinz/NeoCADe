import type { Potential } from '../../model';
import { isAcPhase } from '../potentials';
import { isTwoTerminalLoadEnergized } from './coilsAndLamps';

export type MotorRunState =
  | 'STOPPED'
  | 'RUNNING_CW'
  | 'RUNNING_CCW'
  | 'PHASE_FAULT'
  | 'WIRING_FAULT';

export type MotorConnectionMode =
  | 'NONE'
  | 'DIRECT'
  | 'STAR'
  | 'DELTA'
  | 'SPEED_1'
  | 'SPEED_2';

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

function getDcPolarity(
  netA: number | undefined,
  netB: number | undefined,
  potA: ReadonlySet<Potential> | undefined,
  potB: ReadonlySet<Potential> | undefined
): 1 | -1 | 0 {
  if (netA === undefined || netB === undefined || netA === netB || !potA || !potB) {
    return 0;
  }
  if (potA.has('DC_POS') && potB.has('DC_NEG')) {
    return 1;
  }
  if (potA.has('DC_NEG') && potB.has('DC_POS')) {
    return -1;
  }
  return 0;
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
 */
export function evaluateMotor3Ph6T(t: Motor6Terminals): MotorEvaluation {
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

/**
 * Evaluate a single-phase capacitor motor (`motor_1ph_cap`: main U1-U2, aux Z1-Z2).
 */
export function evaluateMotor1PhCap(
  netU1: number | undefined,
  netU2: number | undefined,
  netZ1: number | undefined,
  netZ2: number | undefined,
  potU1: ReadonlySet<Potential> | undefined,
  potU2: ReadonlySet<Potential> | undefined,
  potZ1: ReadonlySet<Potential> | undefined,
  potZ2: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const mainOn = isTwoTerminalLoadEnergized(netU1, netU2, potU1, potU2);
  const auxOn = isTwoTerminalLoadEnergized(netZ1, netZ2, potZ1, potZ2);

  if (!mainOn && !auxOn) {
    return STOPPED;
  }
  if (!mainOn || !auxOn) {
    return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  // Reversing auxiliary winding relative to main winding reverses rotation
  const reversed =
    (netU1 !== undefined && netU1 === netZ2) ||
    (netU2 !== undefined && netU2 === netZ1) ||
    (hasAnyAcPhase(potU1) && potZ2?.has('L1') === true && potU2?.has('N') === true);
  return {
    state: reversed ? 'RUNNING_CCW' : 'RUNNING_CW',
    mode: 'DIRECT',
  };
}

/**
 * Evaluate a 3-phase motor wired for single-phase operation with Steinmetz capacitor (`motor_3ph_steinmetz`).
 */
export function evaluateMotorSteinmetz(
  netU1: number | undefined,
  netV1: number | undefined,
  netW1: number | undefined,
  potU1: ReadonlySet<Potential> | undefined,
  potV1: ReadonlySet<Potential> | undefined,
  potW1: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const direct3Ph = evaluateMotor3Ph3T(potU1, potV1, potW1);
  if (direct3Ph.state === 'RUNNING_CW' || direct3Ph.state === 'RUNNING_CCW') {
    return direct3Ph;
  }
  const uv = isTwoTerminalLoadEnergized(netU1, netV1, potU1, potV1);
  const uw = isTwoTerminalLoadEnergized(netU1, netW1, potU1, potW1);
  const vw = isTwoTerminalLoadEnergized(netV1, netW1, potV1, potW1);
  if (uv) {
    return { state: 'RUNNING_CW', mode: 'DIRECT' };
  }
  if (uw || vw) {
    return { state: 'RUNNING_CCW', mode: 'DIRECT' };
  }
  return STOPPED;
}

/**
 * Evaluate a 2-speed Dahlander motor (`motor_3ph_dahlander`: 1U,1V,1W / 2U,2V,2W).
 * - Speed 1 (Low, Δ): 3 phases on (1U, 1V, 1W), (2U, 2V, 2W) open.
 * - Speed 2 (High, YY): (1U, 1V, 1W) shorted in star bridge, 3 phases on (2U, 2V, 2W).
 */
export function evaluateMotorDahlander(t: Motor6Terminals): MotorEvaluation {
  const topHasPhase =
    hasAnyAcPhase(t.potU1) || hasAnyAcPhase(t.potV1) || hasAnyAcPhase(t.potW1);
  const botHasPhase =
    hasAnyAcPhase(t.potU2) || hasAnyAcPhase(t.potV2) || hasAnyAcPhase(t.potW2);

  if (topHasPhase && botHasPhase) {
    return { state: 'WIRING_FAULT', mode: 'NONE' };
  }

  const topStar =
    t.netU1 !== undefined &&
    t.netU1 === t.netV1 &&
    t.netV1 === t.netW1 &&
    !topHasPhase;

  if (botHasPhase) {
    if (!topStar) {
      return { state: 'WIRING_FAULT', mode: 'NONE' };
    }
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU2),
      getSingleAcPhase(t.potV2),
      getSingleAcPhase(t.potW2)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'SPEED_2' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'SPEED_2' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
    return STOPPED;
  }

  if (topHasPhase) {
    const botShorted =
      t.netU2 !== undefined && (t.netU2 === t.netV2 || t.netV2 === t.netW2);
    if (botShorted) {
      return { state: 'WIRING_FAULT', mode: 'NONE' };
    }
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU1),
      getSingleAcPhase(t.potV1),
      getSingleAcPhase(t.potW1)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'SPEED_1' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'SPEED_1' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  return STOPPED;
}

/**
 * Evaluate a 2-speed independent-winding motor (`motor_3ph_2speed`: 1U,1V,1W / 2U,2V,2W).
 */
export function evaluateMotor2Speed(t: Motor6Terminals): MotorEvaluation {
  const topHasPhase =
    hasAnyAcPhase(t.potU1) || hasAnyAcPhase(t.potV1) || hasAnyAcPhase(t.potW1);
  const botHasPhase =
    hasAnyAcPhase(t.potU2) || hasAnyAcPhase(t.potV2) || hasAnyAcPhase(t.potW2);

  if (topHasPhase && botHasPhase) {
    return { state: 'WIRING_FAULT', mode: 'NONE' };
  }

  if (topHasPhase) {
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU1),
      getSingleAcPhase(t.potV1),
      getSingleAcPhase(t.potW1)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'SPEED_1' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'SPEED_1' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  if (botHasPhase) {
    const kind = classifyPhaseTriple(
      getSingleAcPhase(t.potU2),
      getSingleAcPhase(t.potV2),
      getSingleAcPhase(t.potW2)
    );
    if (kind === 'CW') return { state: 'RUNNING_CW', mode: 'SPEED_2' };
    if (kind === 'CCW') return { state: 'RUNNING_CCW', mode: 'SPEED_2' };
    if (kind === 'PHASE_FAULT') return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  return STOPPED;
}

/**
 * Evaluate a wound-rotor slip-ring motor (`motor_3ph_wound_rotor`: stator U1,V1,W1 + rotor K,L,M).
 */
export function evaluateMotorWoundRotor(t: Motor6Terminals): MotorEvaluation {
  const statorKind = classifyPhaseTriple(
    getSingleAcPhase(t.potU1),
    getSingleAcPhase(t.potV1),
    getSingleAcPhase(t.potW1)
  );
  if (statorKind === 'STOPPED') {
    return STOPPED;
  }
  if (statorKind === 'PHASE_FAULT') {
    return { state: 'PHASE_FAULT', mode: 'NONE' };
  }

  const rotorClosed =
    t.netU2 !== undefined &&
    t.netU2 === t.netV2 &&
    t.netV2 === t.netW2 &&
    !hasAnyAcPhase(t.potU2);

  if (!rotorClosed) {
    const partialRotor =
      t.netU2 !== undefined &&
      (t.netU2 === t.netV2 || t.netV2 === t.netW2 || t.netU2 === t.netW2);
    return partialRotor ? { state: 'PHASE_FAULT', mode: 'NONE' } : STOPPED;
  }

  return {
    state: statorKind === 'CW' ? 'RUNNING_CW' : 'RUNNING_CCW',
    mode: 'DIRECT',
  };
}

/**
 * Evaluate a permanent-magnet DC motor (`motor_dc_pm`: A1, A2).
 */
export function evaluateMotorDcPm(
  netA1: number | undefined,
  netA2: number | undefined,
  potA1: ReadonlySet<Potential> | undefined,
  potA2: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const pol = getDcPolarity(netA1, netA2, potA1, potA2);
  if (pol === 1) return { state: 'RUNNING_CW', mode: 'DIRECT' };
  if (pol === -1) return { state: 'RUNNING_CCW', mode: 'DIRECT' };
  return STOPPED;
}

/**
 * Evaluate a separately-excited / shunt DC motor (`motor_dc_shunt`: armature A1,A2 + field F1,F2).
 */
export function evaluateMotorDcShunt(
  netA1: number | undefined,
  netA2: number | undefined,
  netF1: number | undefined,
  netF2: number | undefined,
  potA1: ReadonlySet<Potential> | undefined,
  potA2: ReadonlySet<Potential> | undefined,
  potF1: ReadonlySet<Potential> | undefined,
  potF2: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const armPol = getDcPolarity(netA1, netA2, potA1, potA2);
  const fldPol = getDcPolarity(netF1, netF2, potF1, potF2);
  if (armPol === 0) {
    return STOPPED;
  }
  if (fldPol === 0) {
    return { state: 'WIRING_FAULT', mode: 'NONE' };
  }
  return {
    state: armPol * fldPol === 1 ? 'RUNNING_CW' : 'RUNNING_CCW',
    mode: 'DIRECT',
  };
}

/**
 * Evaluate a linear actuator (`linear_actuator`: pins 1, 2).
 */
export function evaluateLinearActuator(
  net1: number | undefined,
  net2: number | undefined,
  pot1: ReadonlySet<Potential> | undefined,
  pot2: ReadonlySet<Potential> | undefined
): MotorEvaluation {
  const dcPol = getDcPolarity(net1, net2, pot1, pot2);
  if (dcPol === 1) return { state: 'RUNNING_CW', mode: 'DIRECT' };
  if (dcPol === -1) return { state: 'RUNNING_CCW', mode: 'DIRECT' };

  if (
    net1 !== undefined &&
    net2 !== undefined &&
    net1 !== net2 &&
    pot1 &&
    pot2 &&
    isTwoTerminalLoadEnergized(net1, net2, pot1, pot2)
  ) {
    if (hasAnyAcPhase(pot1) && pot2.has('N')) {
      return { state: 'RUNNING_CW', mode: 'DIRECT' };
    }
    if (pot1.has('N') && hasAnyAcPhase(pot2)) {
      return { state: 'RUNNING_CCW', mode: 'DIRECT' };
    }
    return { state: 'RUNNING_CW', mode: 'DIRECT' };
  }

  return STOPPED;
}
