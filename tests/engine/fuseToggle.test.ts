import { describe, expect, it } from 'vitest';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import { SheetSchema, type SheetDocument } from '../../src/model';

function createFuseTestSheet(): SheetDocument {
  return SheetSchema.parse({
    id: 'fuse-toggle-test',
    name: 'Fuse Toggle Test',
    format: 'A4_LANDSCAPE',
    gridStep: 10,
    titleBlock: {},
    components: [
      {
        id: 'f3p',
        type: 'fuse_3p',
        tag: '-F1',
        position: { x: 100, y: 100 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'f3pn',
        type: 'fuse_3p_n',
        tag: '-F2',
        position: { x: 200, y: 100 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'f1p',
        type: 'fuse_1p',
        tag: '-F3',
        position: { x: 300, y: 100 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
    ],
    wires: [],
    junctions: [],
    texts: [],
  });
}

describe('Fuse manual toggle actions (pole-by-pole & all poles)', () => {
  it('toggles individual poles on a 3P fuse with TOGGLE_FUSE_POLE', () => {
    const sheet = createFuseTestSheet();
    let state = createInitialRuntimeState(sheet);

    // Initially all 3 poles are closed and intact
    let res = stepSimulation(sheet, state);
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([true, true, true]);

    // Click pole 0 -> blows only pole 0
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f3p', poleIndex: 0 }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([0]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([false, true, true]);

    // Click pole 2 -> blows pole 2 as well
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f3p', poleIndex: 2 }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([0, 2]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([false, true, false]);

    // Click pole 0 again -> resets pole 0 while pole 2 stays blown
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f3p', poleIndex: 0 }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([2]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([true, true, false]);
  });

  it('blows and resets all poles together with TOGGLE_FUSE_ALL', () => {
    const sheet = createFuseTestSheet();
    let state = createInitialRuntimeState(sheet);

    // Blow only pole 1 first
    let res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f3p', poleIndex: 1 }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([1]);

    // Shift+click (TOGGLE_FUSE_ALL) when partially blown -> blows all 3 poles
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_ALL', componentId: 'f3p' }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([0, 1, 2]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([false, false, false]);

    // Shift+click again when all poles are blown -> resets all 3 poles
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_ALL', componentId: 'f3p' }],
    });
    state = res.state;
    expect(res.components.get('f3p')?.blownPoles).toEqual([]);
    expect(res.components.get('f3p')?.contactClosed).toEqual([true, true, true]);
  });

  it('only blows fusible phase poles on 3P+N fuses and keeps neutral link intact', () => {
    const sheet = createFuseTestSheet();
    let state = createInitialRuntimeState(sheet);

    let res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_ALL', componentId: 'f3pn' }],
    });
    state = res.state;
    expect(res.components.get('f3pn')?.blownPoles).toEqual([0, 1, 2]);
    expect(res.components.get('f3pn')?.contactClosed).toEqual([
      false,
      false,
      false,
      true,
    ]);

    // Reset all
    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_ALL', componentId: 'f3pn' }],
    });
    state = res.state;
    expect(res.components.get('f3pn')?.blownPoles).toEqual([]);
    expect(res.components.get('f3pn')?.contactClosed).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it('toggles a 1P fuse with TOGGLE_FUSE_POLE', () => {
    const sheet = createFuseTestSheet();
    let state = createInitialRuntimeState(sheet);

    let res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f1p', poleIndex: 0 }],
    });
    state = res.state;
    expect(res.components.get('f1p')?.blownPoles).toEqual([0]);
    expect(res.components.get('f1p')?.contactClosed).toEqual([false]);

    res = stepSimulation(sheet, state, {
      actions: [{ type: 'TOGGLE_FUSE_POLE', componentId: 'f1p', poleIndex: 0 }],
    });
    expect(res.components.get('f1p')?.blownPoles).toEqual([]);
    expect(res.components.get('f1p')?.contactClosed).toEqual([true]);
  });
});
