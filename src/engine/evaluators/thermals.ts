import type { Potential } from '../../model';
import { isAcPhase } from '../potentials';

export interface ThermalRuntimeState {
  readonly tripped: boolean;
  readonly overloadMs: number;
  readonly tripThresholdMs: number;
}

export const DEFAULT_THERMAL_TRIP_MS = 4000;

export function getThermalTripMs(
  props: Readonly<Record<string, string | number | boolean>>
): number {
  const raw = props['tripDelaySec'];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw * 1000);
  }
  return DEFAULT_THERMAL_TRIP_MS;
}

export function createInitialThermalState(
  tripThresholdMs: number = DEFAULT_THERMAL_TRIP_MS
): ThermalRuntimeState {
  return {
    tripped: false,
    overloadMs: 0,
    tripThresholdMs,
  };
}

/**
 * Check if a 3-pole thermal relay is experiencing a phase-loss condition:
 * exactly 2 of its 3 poles carry distinct AC phases while the 3rd pole has no AC phase.
 */
export function hasThermalPhaseLoss(
  polePotentials: readonly (ReadonlySet<Potential> | undefined)[]
): boolean {
  const distinctPhases = new Set<Potential>();
  let polesWithPhase = 0;

  for (const potSet of polePotentials) {
    if (!potSet) {
      continue;
    }
    let foundPhase = false;
    for (const p of potSet) {
      if (isAcPhase(p)) {
        distinctPhases.add(p);
        foundPhase = true;
      }
    }
    if (foundPhase) {
      polesWithPhase++;
    }
  }

  return polesWithPhase === 2 && distinctPhases.size === 2;
}

/**
 * Advance thermal accumulator during Phase B if a phase loss or overload is active.
 */
export function advanceThermalClock(
  state: ThermalRuntimeState,
  isOverloaded: boolean,
  dtMs: number
): ThermalRuntimeState {
  if (state.tripped || dtMs <= 0) {
    return state;
  }
  if (!isOverloaded) {
    if (state.overloadMs === 0) {
      return state;
    }
    return {
      ...state,
      overloadMs: Math.max(0, state.overloadMs - dtMs),
    };
  }
  const nextOverload = Math.min(state.tripThresholdMs, state.overloadMs + dtMs);
  return {
    ...state,
    overloadMs: nextOverload,
    tripped: nextOverload >= state.tripThresholdMs,
  };
}
