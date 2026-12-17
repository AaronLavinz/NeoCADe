import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import { NeoCadeDocumentSchema, type SheetDocument } from '../../src/model';

function loadReversingStarterSheet(): SheetDocument {
  const raw = readFileSync(
    resolve(
      process.cwd(),
      'tests/circuits/fixtures/02-reversing-starter.neocade.json'
    ),
    'utf8'
  );
  const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
  return doc.sheets[0]!;
}

describe('Circuit 02 — Reversing Starter with Electrical Interlock (Inversión de Giro)', () => {
  it('runs CW, blocks CCW via NC interlock while CW is active, stops, and runs CCW', () => {
    const sheet = loadReversingStarterSheet();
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
    expect(res.components.get('m1')?.motor?.state).toBe('STOPPED');

    // Press and release -S1 -> RUNNING_CW
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('km2-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Hold -S2 WITHOUT pressing -S0 -> NC interlock -KM1 (21-22) prevents -KM2 from closing!
    res = stepSimulation(sheet, state, { pressedTags: ['-S2'] });
    state = res.state;
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1')?.tripped).toBe(false);
    expect(res.components.get('km1-coil')?.energized).toBe(true);
    expect(res.components.get('km2-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Press -S0 -> STOPPED
    res = stepSimulation(sheet, state, { pressedTags: ['-S0'] });
    state = res.state;
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });

    // Press and release -S2 -> RUNNING_CCW
    res = stepSimulation(sheet, state, { pressedTags: ['-S2'] });
    state = res.state;
    res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get('km2-coil')?.energized).toBe(true);
    expect(res.components.get('km1-coil')?.energized).toBe(false);
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CCW',
      mode: 'DIRECT',
    });
  });

  it('negative test: removing NC interlocks and pressing S1+S2 causes L1<->L2 short and trips -Q1', () => {
    const base = loadReversingStarterSheet();
    // Replace NC interlocks km2-nc and km1-nc with direct wires bypassing them
    const modified: SheetDocument = {
      ...base,
      components: base.components.filter(
        (c) => c.id !== 'km2-nc' && c.id !== 'km1-nc'
      ),
      wires: [
        ...base.wires,
        { id: 'bypass-1', x1: 300, y1: 310, x2: 300, y2: 350, style: 'PHASE' },
        { id: 'bypass-2', x1: 420, y1: 310, x2: 420, y2: 350, style: 'PHASE' },
      ],
    };

    let state = createInitialRuntimeState(modified);
    let res = stepSimulation(modified, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;

    // Force both -S1 and -S2 simultaneously -> KM1 & KM2 close -> L1<->L2 short -> -Q1 trips!
    res = stepSimulation(modified, state, { pressedTags: ['-S1', '-S2'] });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1')?.tripped).toBe(true);
    expect(res.components.get('q1')?.closed).toBe(false);
    expect(
      res.diagnostics.some(
        (d) =>
          d.kind === 'PROTECTION_TRIPPED' &&
          d.tag === '-Q1' &&
          d.faultPair?.[0] === 'L1' &&
          d.faultPair?.[1] === 'L2'
      )
    ).toBe(true);
    expect(res.components.get('m1')?.motor?.state).toBe('STOPPED');
  });
});
