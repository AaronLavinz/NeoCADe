import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import { NeoCadeDocumentSchema, type SheetDocument } from '../../src/model';

function loadStarDeltaSheet(): SheetDocument {
  const raw = readFileSync(
    resolve(process.cwd(), 'tests/circuits/fixtures/03-star-delta.neocade.json'),
    'utf8'
  );
  const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
  return doc.sheets[0]!;
}

describe('Circuit 03 — Timed Star-Delta Starter (Arranque Estrella-Triángulo)', () => {
  it('starts in STAR, holds for 4900ms, transitions cleanly to DELTA at 5100ms without shorting, and stops on S0/F1', () => {
    const sheet = loadStarDeltaSheet();
    let state = createInitialRuntimeState(sheet);

    // Close -Q1 and -Q2
    let res = stepSimulation(sheet, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;
    expect(res.warnings).toHaveLength(0);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });

    // Press -S1 -> -KM1, -KM2 (Star), and -KT1 (TON 5s) energize; -M1 runs in STAR
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 0 });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('km2-coil')?.energized).toBe(true);
    expect(res.components.get('km3-coil')?.energized).toBe(false);
    expect(res.components.get('kt1-coil')?.energized).toBe(true);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'STAR',
    });

    // Release -S1 and advance dt = 4900 ms -> still sealed-in and still in STAR
    res = stepSimulation(sheet, state, { dtMs: 4900 });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1')?.tripped).toBe(false);
    expect(res.components.get('kt1-coil')?.timer?.elapsedMs).toBe(4900);
    expect(res.components.get('km2-coil')?.energized).toBe(true);
    expect(res.components.get('km3-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'STAR',
    });

    // Advance dt = 200 ms (total 5100 ms >= 5000 ms) -> KT1 switches, KM2 opens, KM3 closes without short!
    res = stepSimulation(sheet, state, { dtMs: 200 });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1')?.tripped).toBe(false);
    expect(res.diagnostics).toHaveLength(0);
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('km2-coil')?.energized).toBe(false);
    expect(res.components.get('km3-coil')?.energized).toBe(true);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DELTA',
    });

    // Press -S0 -> everything drops to STOPPED
    res = stepSimulation(sheet, state, { pressedTags: ['-S0'], dtMs: 50 });
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('km2-coil')?.energized).toBe(false);
    expect(res.components.get('km3-coil')?.energized).toBe(false);
    expect(res.components.get('kt1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });

    // Restart and verify thermal trip -F1 also stops everything
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 0 });
    state = res.state;
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'STAR',
    });

    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TRIP_THERMAL', tag: '-F1' }],
      dtMs: 50,
    });
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('km2-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
  });
});
