import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import { NeoCadeDocumentSchema, type SheetDocument } from '../../src/model';

function loadDirectStartSheet(): SheetDocument {
  const raw = readFileSync(
    resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
    'utf8'
  );
  const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
  return doc.sheets[0]!;
}

describe('Circuit 01 — Direct Start of 3-Phase Motor (Arranque Directo)', () => {
  it('completes full start, seal-in, stop, thermal trip, and single-fuse phase-fault sequence', () => {
    const sheet = loadDirectStartSheet();
    let state = createInitialRuntimeState(sheet);

    // 1. Initial state: stopped (breakers open)
    let res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.warnings).toHaveLength(0);
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
    expect(res.components.get('h1')?.energized).toBe(false);
    expect(res.components.get('h2')?.energized).toBe(false);

    // 2. Close control MCB (PIA) -Q2 (power 3P fuse -F0 starts intact)
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true }],
    });
    state = res.state;
    expect(res.components.get('m1')?.motor?.state).toBe('STOPPED');

    // 3. Press start pushbutton -S1
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'] });
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(res.components.get('h1')?.energized).toBe(true);
    expect(res.components.get('h2')?.energized).toBe(false);

    // 4. Release -S1 -> -KM1 must stay sealed-in via -KM1 (13-14)
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(res.components.get('h1')?.energized).toBe(true);

    // 5. Press stop pushbutton -S0 -> -KM1 drops, -M1 stops
    res = stepSimulation(sheet, state, { pressedTags: ['-S0'] });
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
    expect(res.components.get('h1')?.energized).toBe(false);

    // 6. Restart with -S1 and release
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // 7. Trip thermal relay -F1 -> -KM1 drops, -M1 stops, fault lamp -H2 lights up
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TRIP_THERMAL', tag: '-F1' }],
    });
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
    expect(res.components.get('h1')?.energized).toBe(false);
    expect(res.components.get('h2')?.energized).toBe(true);

    // 8. Reset -F1, restart motor, then blow a single pole on 3P fuse -F0 -> PHASE_FAULT
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'RESET_THERMAL', tag: '-F1' }],
      pressedTags: ['-S1'],
    });
    state = res.state;
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f0', poleIndex: 0 }],
    });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'PHASE_FAULT',
      mode: 'NONE',
    });
  });
});
