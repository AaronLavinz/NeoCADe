export interface TimerRuntimeState {
  readonly kind: 'ton' | 'tof' | 'flasher';
  readonly presetMs: number;
  readonly energized: boolean;
  readonly elapsedMs: number;
  readonly timedActive: boolean;
  /** Only used by TOF: true once the coil has been energized and is armed to count down on release. */
  readonly armed: boolean;
}

export const DEFAULT_TIMER_DELAY_SEC = 5;

export function getTimerPresetMs(props: Readonly<Record<string, string | number | boolean>>): number {
  const raw = props['delaySec'];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw * 1000);
  }
  if (typeof raw === 'string') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 1000);
    }
  }
  return DEFAULT_TIMER_DELAY_SEC * 1000;
}

export function createInitialTimerState(
  kind: 'ton' | 'tof' | 'flasher',
  presetMs: number
): TimerRuntimeState {
  return {
    kind,
    presetMs,
    energized: false,
    elapsedMs: 0,
    timedActive: false,
    armed: false,
  };
}

/**
 * Phase B: Advance timer elapsed time by `dtMs` using the coil's energized state
 * entering this simulation step.
 */
export function advanceTimerClock(
  state: TimerRuntimeState,
  dtMs: number
): TimerRuntimeState {
  if (dtMs <= 0) {
    return state;
  }

  if (state.kind === 'ton') {
    if (!state.energized) {
      return state.elapsedMs === 0 && !state.timedActive
        ? state
        : { ...state, elapsedMs: 0, timedActive: false };
    }
    const nextElapsed = Math.min(state.presetMs, state.elapsedMs + dtMs);
    return {
      ...state,
      elapsedMs: nextElapsed,
      timedActive: nextElapsed >= state.presetMs,
    };
  }

  if (state.kind === 'flasher') {
    if (!state.energized) {
      return state.elapsedMs === 0 && !state.timedActive
        ? state
        : { ...state, elapsedMs: 0, timedActive: false };
    }
    const periodMs = Math.max(100, state.presetMs * 2);
    const nextElapsed = (state.elapsedMs + dtMs) % periodMs;
    const half = periodMs / 2;
    return {
      ...state,
      elapsedMs: nextElapsed,
      timedActive: nextElapsed < half,
    };
  }

  // TOF
  if (state.energized) {
    return {
      ...state,
      armed: true,
      elapsedMs: 0,
      timedActive: true,
    };
  }

  if (!state.armed) {
    return state;
  }

  const nextElapsed = Math.min(state.presetMs, state.elapsedMs + dtMs);
  const stillActive = nextElapsed < state.presetMs;
  return {
    ...state,
    elapsedMs: nextElapsed,
    timedActive: stillActive,
    armed: stillActive,
  };
}

/**
 * Phase C: Apply instantaneous coil energization changes inside the fixed-point loop.
 * - TON de-energizing resets immediately (`elapsedMs = 0, timedActive = false`).
 * - TON energizing with `presetMs === 0` activates immediately.
 * - TOF energizing activates immediately (`armed = true, elapsedMs = 0, timedActive = true`).
 * - TOF de-energizing with `presetMs === 0` deactivates immediately.
 */
export function applyTimerEnergization(
  state: TimerRuntimeState,
  energized: boolean
): TimerRuntimeState {
  if (state.kind === 'ton') {
    if (!energized) {
      return {
        ...state,
        energized: false,
        elapsedMs: 0,
        timedActive: false,
      };
    }
    const timedActive = state.elapsedMs >= state.presetMs;
    return {
      ...state,
      energized: true,
      timedActive,
    };
  }

  if (state.kind === 'flasher') {
    if (!energized) {
      return {
        ...state,
        energized: false,
        elapsedMs: 0,
        timedActive: false,
      };
    }
    const periodMs = Math.max(100, state.presetMs * 2);
    const phaseMs = state.elapsedMs % periodMs;
    return {
      ...state,
      energized: true,
      elapsedMs: phaseMs,
      timedActive: phaseMs < periodMs / 2,
    };
  }

  // TOF
  if (energized) {
    return {
      ...state,
      energized: true,
      armed: true,
      elapsedMs: 0,
      timedActive: true,
    };
  }

  if (!state.armed) {
    return {
      ...state,
      energized: false,
      timedActive: false,
    };
  }

  if (state.presetMs === 0) {
    return {
      ...state,
      energized: false,
      armed: false,
      elapsedMs: 0,
      timedActive: false,
    };
  }

  return {
    ...state,
    energized: false,
    timedActive: state.elapsedMs < state.presetMs,
  };
}
