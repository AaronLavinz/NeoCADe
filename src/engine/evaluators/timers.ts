export type TimerKind =
  | 'ton'
  | 'tof'
  | 'ton_tof'
  | 'flasher'
  | 'pulse_gen'
  | 'time_switch';

export interface TimerRuntimeState {
  readonly kind: TimerKind;
  readonly presetMs: number;
  readonly offPresetMs?: number;
  readonly energized: boolean;
  readonly elapsedMs: number;
  readonly timedActive: boolean;
  /** Used by TOF / TON_TOF / PULSE_GEN to track post-edge phase. */
  readonly armed: boolean;
}

export const DEFAULT_TIMER_DELAY_SEC = 5;

export function getTimerPresetMs(
  props: Readonly<Record<string, string | number | boolean>>,
  key: string = 'delaySec',
  fallbackSec: number = DEFAULT_TIMER_DELAY_SEC
): number {
  const raw = props[key];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw * 1000);
  }
  if (typeof raw === 'string') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 1000);
    }
  }
  return Math.round(fallbackSec * 1000);
}

export function createInitialTimerState(
  kind: TimerKind,
  presetMs: number,
  offPresetMs?: number
): TimerRuntimeState {
  return {
    kind,
    presetMs,
    ...(offPresetMs !== undefined ? { offPresetMs } : {}),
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

  if (state.kind === 'flasher' || state.kind === 'time_switch') {
    if (!state.energized) {
      return state.elapsedMs === 0 && !state.timedActive
        ? state
        : { ...state, elapsedMs: 0, timedActive: false };
    }
    const onMs = Math.max(50, state.presetMs);
    const offMs = Math.max(50, state.offPresetMs ?? state.presetMs);
    const periodMs = onMs + offMs;
    const nextElapsed = (state.elapsedMs + dtMs) % periodMs;
    return {
      ...state,
      elapsedMs: nextElapsed,
      timedActive: nextElapsed < onMs,
    };
  }

  if (state.kind === 'pulse_gen') {
    if (!state.energized) {
      return state.elapsedMs === 0 && !state.timedActive && !state.armed
        ? state
        : { ...state, elapsedMs: 0, timedActive: false, armed: false };
    }
    const nextElapsed = Math.min(state.presetMs, state.elapsedMs + dtMs);
    return {
      ...state,
      armed: true,
      elapsedMs: nextElapsed,
      timedActive: nextElapsed < state.presetMs,
    };
  }

  if (state.kind === 'ton_tof') {
    if (state.energized) {
      const nextElapsed = Math.min(state.presetMs, state.elapsedMs + dtMs);
      const active = nextElapsed >= state.presetMs;
      return {
        ...state,
        elapsedMs: nextElapsed,
        timedActive: active,
        armed: active,
      };
    }
    if (!state.armed) {
      return state.elapsedMs === 0 && !state.timedActive
        ? state
        : { ...state, elapsedMs: 0, timedActive: false };
    }
    const offPreset = state.offPresetMs ?? state.presetMs;
    const nextElapsed = Math.min(offPreset, state.elapsedMs + dtMs);
    const stillActive = nextElapsed < offPreset;
    return {
      ...state,
      elapsedMs: nextElapsed,
      timedActive: stillActive,
      armed: stillActive,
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
    return {
      ...state,
      energized: true,
      timedActive: state.elapsedMs >= state.presetMs,
    };
  }

  if (state.kind === 'flasher' || state.kind === 'time_switch') {
    if (!energized) {
      return {
        ...state,
        energized: false,
        elapsedMs: 0,
        timedActive: false,
      };
    }
    const onMs = Math.max(50, state.presetMs);
    const offMs = Math.max(50, state.offPresetMs ?? state.presetMs);
    const periodMs = onMs + offMs;
    const phaseMs = state.elapsedMs % periodMs;
    return {
      ...state,
      energized: true,
      elapsedMs: phaseMs,
      timedActive: phaseMs < onMs,
    };
  }

  if (state.kind === 'pulse_gen') {
    if (!energized) {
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
      energized: true,
      armed: true,
      timedActive: state.elapsedMs < state.presetMs,
    };
  }

  if (state.kind === 'ton_tof') {
    const offPreset = state.offPresetMs ?? state.presetMs;
    if (energized) {
      if (!state.energized) {
        // Rising edge: if already active during off-delay, remain active immediately; else start on-delay
        if (state.timedActive) {
          return {
            ...state,
            energized: true,
            armed: true,
            elapsedMs: state.presetMs,
            timedActive: true,
          };
        }
        const immediate = state.presetMs === 0;
        return {
          ...state,
          energized: true,
          armed: immediate,
          elapsedMs: 0,
          timedActive: immediate,
        };
      }
      const active = state.elapsedMs >= state.presetMs;
      return {
        ...state,
        energized: true,
        armed: active,
        timedActive: active,
      };
    }

    // !energized
    if (state.energized) {
      // Falling edge
      if (!state.timedActive || offPreset === 0) {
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
        armed: true,
        elapsedMs: 0,
        timedActive: true,
      };
    }

    if (!state.armed) {
      return {
        ...state,
        energized: false,
        elapsedMs: 0,
        timedActive: false,
      };
    }

    const stillActive = state.elapsedMs < offPreset;
    return {
      ...state,
      energized: false,
      armed: stillActive,
      timedActive: stillActive,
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
