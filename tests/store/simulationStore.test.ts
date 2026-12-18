import { beforeEach, describe, expect, it } from 'vitest';
import { useDocumentStore } from '../../src/store/documentStore';
import { useSimulationStore } from '../../src/store/simulationStore';
import { loadExampleAction } from '../../src/store/fileActions';

function findIdByTag(tag: string, typePrefix?: string): string {
  const sheet = useDocumentStore.getState().getActiveSheet();
  const found = sheet.components.find(
    (c) => c.tag === tag && (!typePrefix || c.type.startsWith(typePrefix))
  );
  if (!found) {
    throw new Error(`Component with tag ${tag} not found`);
  }
  return found.id;
}

describe('useSimulationStore live interactive integration', () => {
  beforeEach(() => {
    useSimulationStore.getState().stop();
    useDocumentStore.getState().newDocument();
  });

  it('runs Direct Start interactively without polluting Undo/Redo history', () => {
    expect(loadExampleAction('direct-start', { startSimulation: true })).toBe(true);

    const sim = useSimulationStore.getState();
    expect(sim.mode).toBe('running');
    expect(sim.snapshot?.status).toBe('RUNNING');

    const q1 = findIdByTag('-Q1');
    const q2 = findIdByTag('-Q2');
    const s1 = findIdByTag('-S1');
    const s0 = findIdByTag('-S0');
    const f1 = findIdByTag('-F1', 'thermal_relay');
    const km1Coil = findIdByTag('-KM1', 'coil_');
    const m1 = findIdByTag('-M1');
    const h1 = findIdByTag('-H1');
    const h2 = findIdByTag('-H2');

    // Close power & control breakers
    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q1 });
    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q2 });

    // Momentary press and release of S1 -> KM1 latches, motor runs CW, H1 lit
    useSimulationStore.getState().pressComponent(s1);
    useSimulationStore.getState().releaseComponent(s1);

    let snap = useSimulationStore.getState().snapshot!;
    expect(snap.components.get(km1Coil)?.energized).toBe(true);
    expect(snap.components.get(m1)?.motor?.state).toBe('RUNNING_CW');
    expect(snap.components.get(h1)?.energized).toBe(true);
    expect(snap.components.get(h2)?.energized).toBe(false);

    // Press and release S0 -> stops motor
    useSimulationStore.getState().pressComponent(s0);
    useSimulationStore.getState().releaseComponent(s0);
    snap = useSimulationStore.getState().snapshot!;
    expect(snap.components.get(m1)?.motor?.state).toBe('STOPPED');

    // Restart and manually trip thermal relay F1 -> stops motor & lights fault lamp H2
    useSimulationStore.getState().pressComponent(s1);
    useSimulationStore.getState().releaseComponent(s1);
    useSimulationStore.getState().dispatchAction({ type: 'TRIP_THERMAL', componentId: f1 });
    snap = useSimulationStore.getState().snapshot!;
    expect(snap.components.get(m1)?.motor?.state).toBe('STOPPED');
    expect(snap.components.get(h2)?.energized).toBe(true);

    // Undo/Redo history must remain completely untouched by simulation
    expect(useDocumentStore.getState().past.length).toBe(0);
    expect(useDocumentStore.getState().future.length).toBe(0);
  });

  it('runs Reversing Starter with electrical interlock protection', () => {
    expect(loadExampleAction('reversing-starter', { startSimulation: true })).toBe(true);

    const q1 = findIdByTag('-Q1');
    const q2 = findIdByTag('-Q2');
    const s0 = findIdByTag('-S0');
    const s1 = findIdByTag('-S1');
    const s2 = findIdByTag('-S2');
    const m1 = findIdByTag('-M1');

    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q1 });
    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q2 });

    // Start CW
    useSimulationStore.getState().pressComponent(s1);
    useSimulationStore.getState().releaseComponent(s1);
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor?.state).toBe('RUNNING_CW');

    // Attempt CCW while running CW -> interlocked, no short circuit
    useSimulationStore.getState().pressComponent(s2);
    expect(useSimulationStore.getState().snapshot?.status).toBe('RUNNING');
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor?.state).toBe('RUNNING_CW');
    useSimulationStore.getState().releaseComponent(s2);

    // Stop then start CCW
    useSimulationStore.getState().pressComponent(s0);
    useSimulationStore.getState().releaseComponent(s0);
    useSimulationStore.getState().pressComponent(s2);
    useSimulationStore.getState().releaseComponent(s2);
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor?.state).toBe('RUNNING_CCW');
  });

  it('runs Star-Delta transition through stepOnce and advanceBy', () => {
    expect(loadExampleAction('star-delta', { startSimulation: false })).toBe(true);
    useSimulationStore.getState().stepOnce(0);
    expect(useSimulationStore.getState().mode).toBe('paused');

    const q1 = findIdByTag('-Q1');
    const q2 = findIdByTag('-Q2');
    const s1 = findIdByTag('-S1');
    const m1 = findIdByTag('-M1');
    const kt1 = findIdByTag('-KT1', 'coil_ton');

    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q1 });
    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q2 });
    useSimulationStore.getState().pressComponent(s1);
    useSimulationStore.getState().releaseComponent(s1);

    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'STAR',
    });

    // Advance 4900ms -> still STAR
    useSimulationStore.getState().advanceBy(4900);
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor?.mode).toBe('STAR');
    expect(useSimulationStore.getState().snapshot?.components.get(kt1)?.timer?.timedActive).toBe(false);

    // Advance 200ms -> switches cleanly to DELTA
    useSimulationStore.getState().advanceBy(200);
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DELTA',
    });
    expect(useSimulationStore.getState().snapshot?.components.get(kt1)?.timer?.timedActive).toBe(true);
  });

  it('supports togglePause, setSpeed, and reset without leaving simulation mode', () => {
    expect(loadExampleAction('direct-start', { startSimulation: true })).toBe(true);
    expect(useSimulationStore.getState().mode).toBe('running');
    expect(useSimulationStore.getState().speed).toBe(1);

    // Toggle pause <-> resume
    useSimulationStore.getState().togglePause();
    expect(useSimulationStore.getState().mode).toBe('paused');
    useSimulationStore.getState().togglePause();
    expect(useSimulationStore.getState().mode).toBe('running');

    // Change speed
    useSimulationStore.getState().setSpeed(2);
    expect(useSimulationStore.getState().speed).toBe(2);

    // Latch motor, trip thermal, advance time, then reset
    const q1 = findIdByTag('-Q1');
    const q2 = findIdByTag('-Q2');
    const s1 = findIdByTag('-S1');
    const f1 = findIdByTag('-F1', 'thermal_relay');
    const m1 = findIdByTag('-M1');
    const h2 = findIdByTag('-H2');

    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q1 });
    useSimulationStore.getState().dispatchAction({ type: 'TOGGLE_BREAKER', componentId: q2 });
    useSimulationStore.getState().pressComponent(s1);
    useSimulationStore.getState().releaseComponent(s1);
    useSimulationStore.getState().advanceBy(1500);
    useSimulationStore.getState().dispatchAction({ type: 'TRIP_THERMAL', componentId: f1 });
    expect(useSimulationStore.getState().snapshot?.timeMs).toBe(1500);
    expect(useSimulationStore.getState().snapshot?.components.get(h2)?.energized).toBe(true);

    // Reset returns time to 0, clears tripped thermal & running state, and stays in running mode
    useSimulationStore.getState().reset();
    expect(useSimulationStore.getState().mode).toBe('running');
    expect(useSimulationStore.getState().snapshot?.timeMs).toBe(0);
    expect(useSimulationStore.getState().snapshot?.components.get(m1)?.motor?.state).toBe('STOPPED');
    expect(useSimulationStore.getState().snapshot?.components.get(h2)?.energized).toBe(false);

    // Restore default speed for subsequent tests
    useSimulationStore.getState().setSpeed(1);
  });
});
