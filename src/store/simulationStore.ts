import { create } from 'zustand';
import {
  createInitialRuntimeState,
  stepSimulation,
  type DiagnosticEvent,
  type EngineRuntimeState,
  type SimulationAction,
  type SimulationStepResult,
} from '../engine';
import { useDocumentStore } from './documentStore';

export type SimulationMode = 'stopped' | 'running' | 'paused';
export const SIMULATION_SPEEDS = [0.25, 0.5, 1, 2, 5] as const;
export type SimulationSpeed = (typeof SIMULATION_SPEEDS)[number];

const MAX_FRAME_DT_MS = 100;
export const SINGLE_STEP_DT_MS = 50;

export interface TagTrackColor {
  readonly stroke: string;
  readonly softBg: string;
}

export const TAG_TRACK_PALETTE: readonly TagTrackColor[] = [
  { stroke: '#D97706', softBg: '#FEF3C7' }, // Amber
  { stroke: '#2563EB', softBg: '#DBEAFE' }, // Blue
  { stroke: '#E11D48', softBg: '#FFE4E6' }, // Rose
  { stroke: '#0D9488', softBg: '#CCFBF1' }, // Teal
  { stroke: '#9333EA', softBg: '#F3E8FF' }, // Purple
  { stroke: '#65A30D', softBg: '#ECFCCB' }, // Lime
  { stroke: '#475569', softBg: '#E2E8F0' }, // Slate
  { stroke: '#7C4A2D', softBg: '#F3E8E2' }, // Brown
];

export function normalizeTrackTag(tag: string): string {
  return tag.trim().toUpperCase();
}

let rafId: number | null = null;
let lastFrameTimeMs: number | null = null;

function cancelLoop(): void {
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
  }
  rafId = null;
  lastFrameTimeMs = null;
}

interface SimulationStoreState {
  mode: SimulationMode;
  speed: SimulationSpeed;
  runtimeState: EngineRuntimeState | null;
  snapshot: SimulationStepResult | null;
  pressedComponentIds: ReadonlySet<string>;
  latchedComponentIds: ReadonlySet<string>;
  lastDiagnostic: DiagnosticEvent | null;
  trackedTags: Readonly<Record<string, number>>;
  hoveredTag: string | null;

  start: () => void;
  pause: () => void;
  togglePause: () => void;
  stop: () => void;
  reset: () => void;
  setSpeed: (speed: SimulationSpeed) => void;
  stepOnce: (dtMs?: number) => void;
  advanceBy: (dtMs: number) => void;
  pressComponent: (componentId: string) => void;
  releaseComponent: (componentId: string) => void;
  toggleLatchComponent: (componentId: string) => void;
  unlatchComponent: (componentId: string) => void;
  releaseAllPressed: () => void;
  dispatchAction: (action: SimulationAction) => void;
  toggleTagTrack: (tag: string) => void;
  clearTagTracks: () => void;
  setHoveredTag: (tag: string | null) => void;
}

export const useSimulationStore = create<SimulationStoreState>((set, get) => {
  const getEffectivePressedIds = (state: SimulationStoreState): ReadonlySet<string> => {
    if (state.latchedComponentIds.size === 0) {
      return state.pressedComponentIds;
    }
    if (state.pressedComponentIds.size === 0) {
      return state.latchedComponentIds;
    }
    const merged = new Set<string>(state.pressedComponentIds);
    for (const id of state.latchedComponentIds) {
      merged.add(id);
    }
    return merged;
  };

  const runStep = (dtMs: number, actions?: readonly SimulationAction[]) => {
    const state = get();
    const sheet = useDocumentStore.getState().getActiveSheet();
    const baseState = state.runtimeState ?? createInitialRuntimeState(sheet);

    const result = stepSimulation(sheet, baseState, {
      dtMs,
      pressedComponentIds: getEffectivePressedIds(state),
      ...(actions && actions.length > 0 ? { actions } : {}),
    });

    const latestDiag =
      result.diagnostics.length > 0
        ? result.diagnostics[result.diagnostics.length - 1] ?? null
        : state.lastDiagnostic;

    if (result.status === 'FAULT_STOP') {
      cancelLoop();
      set({
        mode: 'paused',
        runtimeState: result.state,
        snapshot: result,
        lastDiagnostic: latestDiag,
      });
      return;
    }

    set({
      runtimeState: result.state,
      snapshot: result,
      lastDiagnostic: latestDiag,
    });
  };

  const scheduleNextFrame = () => {
    if (typeof requestAnimationFrame !== 'function') {
      return;
    }
    rafId = requestAnimationFrame((nowMs) => {
      const current = get();
      if (current.mode !== 'running') {
        cancelLoop();
        return;
      }

      const rawDt = lastFrameTimeMs === null ? 16 : nowMs - lastFrameTimeMs;
      lastFrameTimeMs = nowMs;
      const clampedDt = Math.max(0, Math.min(MAX_FRAME_DT_MS, rawDt));

      runStep(clampedDt * current.speed);

      if (get().mode === 'running') {
        scheduleNextFrame();
      }
    });
  };

  return {
    mode: 'stopped',
    speed: 1,
    runtimeState: null,
    snapshot: null,
    pressedComponentIds: new Set<string>(),
    latchedComponentIds: new Set<string>(),
    lastDiagnostic: null,
    trackedTags: {},
    hoveredTag: null,

    start: () => {
      const current = get();
      if (current.mode === 'running') {
        return;
      }
      if (current.mode === 'stopped') {
        const sheet = useDocumentStore.getState().getActiveSheet();
        const initial = createInitialRuntimeState(sheet);
        const firstResult = stepSimulation(sheet, initial, {
          dtMs: 0,
          pressedComponentIds: new Set<string>(),
        });
        const latestDiag =
          firstResult.diagnostics.length > 0
            ? firstResult.diagnostics[firstResult.diagnostics.length - 1] ?? null
            : null;
        if (firstResult.status === 'FAULT_STOP') {
          set({
            mode: 'paused',
            runtimeState: firstResult.state,
            snapshot: firstResult,
            pressedComponentIds: new Set<string>(),
            latchedComponentIds: new Set<string>(),
            lastDiagnostic: latestDiag,
          });
          return;
        }
        set({
          mode: 'running',
          runtimeState: firstResult.state,
          snapshot: firstResult,
          pressedComponentIds: new Set<string>(),
          latchedComponentIds: new Set<string>(),
          lastDiagnostic: latestDiag,
        });
      } else {
        // Resuming from paused
        set({ mode: 'running' });
      }

      lastFrameTimeMs = null;
      scheduleNextFrame();
    },

    pause: () => {
      cancelLoop();
      const current = get();
      if (current.mode === 'running') {
        set({ mode: 'paused' });
      }
    },

    togglePause: () => {
      const current = get();
      if (current.mode === 'running') {
        current.pause();
      } else if (current.mode === 'paused') {
        current.start();
      }
    },

    stop: () => {
      cancelLoop();
      set({
        mode: 'stopped',
        runtimeState: null,
        snapshot: null,
        pressedComponentIds: new Set<string>(),
        latchedComponentIds: new Set<string>(),
        lastDiagnostic: null,
        hoveredTag: null,
      });
    },

    reset: () => {
      cancelLoop();
      const sheet = useDocumentStore.getState().getActiveSheet();
      const initial = createInitialRuntimeState(sheet);
      const firstResult = stepSimulation(sheet, initial, {
        dtMs: 0,
        pressedComponentIds: new Set<string>(),
      });
      const latestDiag =
        firstResult.diagnostics.length > 0
          ? firstResult.diagnostics[firstResult.diagnostics.length - 1] ?? null
          : null;
      if (firstResult.status === 'FAULT_STOP') {
        set({
          mode: 'paused',
          runtimeState: firstResult.state,
          snapshot: firstResult,
          pressedComponentIds: new Set<string>(),
          latchedComponentIds: new Set<string>(),
          lastDiagnostic: latestDiag,
        });
        return;
      }
      set({
        mode: 'running',
        runtimeState: firstResult.state,
        snapshot: firstResult,
        pressedComponentIds: new Set<string>(),
        latchedComponentIds: new Set<string>(),
        lastDiagnostic: latestDiag,
      });
      lastFrameTimeMs = null;
      scheduleNextFrame();
    },

    setSpeed: (speed: SimulationSpeed) => {
      set({ speed });
    },

    stepOnce: (dtMs: number = SINGLE_STEP_DT_MS) => {
      cancelLoop();
      const current = get();
      if (current.mode === 'stopped') {
        const sheet = useDocumentStore.getState().getActiveSheet();
        const initial = createInitialRuntimeState(sheet);
        set({
          mode: 'paused',
          runtimeState: initial,
          pressedComponentIds: new Set<string>(),
          latchedComponentIds: new Set<string>(),
          lastDiagnostic: null,
        });
        runStep(dtMs);
        return;
      }

      if (current.mode === 'running') {
        set({ mode: 'paused' });
      }
      runStep(dtMs);
    },

    advanceBy: (dtMs: number) => {
      const current = get();
      if (current.mode === 'stopped') {
        return;
      }
      runStep(dtMs);
    },

    pressComponent: (componentId: string) => {
      const current = get();
      if (current.mode === 'stopped') {
        return;
      }
      if (current.pressedComponentIds.has(componentId)) {
        return;
      }
      const nextPressed = new Set(current.pressedComponentIds);
      nextPressed.add(componentId);
      set({ pressedComponentIds: nextPressed });
      runStep(0);
    },

    releaseComponent: (componentId: string) => {
      const current = get();
      if (current.mode === 'stopped') {
        return;
      }
      if (!current.pressedComponentIds.has(componentId)) {
        return;
      }
      const nextPressed = new Set(current.pressedComponentIds);
      nextPressed.delete(componentId);
      set({ pressedComponentIds: nextPressed });
      runStep(0);
    },

    toggleLatchComponent: (componentId: string) => {
      const current = get();
      if (current.mode === 'stopped') {
        return;
      }
      const nextLatched = new Set(current.latchedComponentIds);
      if (nextLatched.has(componentId)) {
        nextLatched.delete(componentId);
      } else {
        nextLatched.add(componentId);
      }
      if (current.pressedComponentIds.has(componentId)) {
        const nextPressed = new Set(current.pressedComponentIds);
        nextPressed.delete(componentId);
        set({ latchedComponentIds: nextLatched, pressedComponentIds: nextPressed });
      } else {
        set({ latchedComponentIds: nextLatched });
      }
      runStep(0);
    },

    unlatchComponent: (componentId: string) => {
      const current = get();
      if (current.mode === 'stopped' || !current.latchedComponentIds.has(componentId)) {
        return;
      }
      const nextLatched = new Set(current.latchedComponentIds);
      nextLatched.delete(componentId);
      set({ latchedComponentIds: nextLatched });
      runStep(0);
    },

    releaseAllPressed: () => {
      const current = get();
      if (current.mode === 'stopped' || current.pressedComponentIds.size === 0) {
        return;
      }
      set({ pressedComponentIds: new Set<string>() });
      runStep(0);
    },

    dispatchAction: (action: SimulationAction) => {
      const current = get();
      if (current.mode === 'stopped') {
        return;
      }
      runStep(0, [action]);
    },

    toggleTagTrack: (tag: string) => {
      const key = normalizeTrackTag(tag);
      if (!key) {
        return;
      }
      const current = get().trackedTags;
      const next: Record<string, number> = { ...current };
      if (key in next) {
        delete next[key];
      } else {
        const used = new Set(Object.values(next));
        let chosen = -1;
        for (let i = 0; i < TAG_TRACK_PALETTE.length; i += 1) {
          if (!used.has(i)) {
            chosen = i;
            break;
          }
        }
        if (chosen === -1) {
          chosen = Object.keys(next).length % TAG_TRACK_PALETTE.length;
        }
        next[key] = chosen;
      }
      set({ trackedTags: next });
    },

    clearTagTracks: () => {
      if (Object.keys(get().trackedTags).length === 0 && get().hoveredTag === null) {
        return;
      }
      set({ trackedTags: {}, hoveredTag: null });
    },

    setHoveredTag: (tag: string | null) => {
      const next = tag === null ? null : normalizeTrackTag(tag) || null;
      if (get().hoveredTag !== next) {
        set({ hoveredTag: next });
      }
    },
  };
});
