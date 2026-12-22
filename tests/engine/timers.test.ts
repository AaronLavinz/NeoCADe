import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  stepSimulation,
} from '../../src/engine';
import type { SheetDocument } from '../../src/model';

function makeTimerSheet(coilType: 'coil_ton' | 'coil_tof', delaySec: number): SheetDocument {
  const contactType = coilType === 'coil_ton' ? 'contact_ton_no' : 'contact_tof_no';
  return {
    id: 'timer-sheet',
    name: 'Timer',
    sheetFormat: 'A4_LANDSCAPE',
    showGrid: true,
    titleBlock: {
      drawnBy: '',
      checkedBy: '',
      date: '',
      checkedDate: '',
      firm: '',
      checkedFirm: '',
      entity: '',
      title: 'Timer Test',
      fileName: 'timer.neocade.json',
      sheetNumber: '1 de 1',
    },
    components: [
      {
        id: 'l1',
        type: 'supply_l1',
        tag: 'L1',
        position: { x: 40, y: 20 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'n',
        type: 'supply_n',
        tag: 'N',
        position: { x: 40, y: 180 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 's1',
        type: 'pushbutton_no',
        tag: '-S1',
        position: { x: 40, y: 60 }, // 3=(40,40), 4=(40,80)
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'kt1',
        type: coilType,
        tag: '-KT1',
        position: { x: 40, y: 120 }, // A1=(40,100), A2=(40,140)
        rotation: 0,
        mirrorX: false,
        props: { delaySec },
      },
      {
        id: 'kt1-c',
        type: contactType,
        tag: '-KT1',
        position: { x: 100, y: 60 }, // top=(100,40), bot=(100,80)
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'h1',
        type: 'pilot_lamp',
        tag: '-H1',
        position: { x: 100, y: 120 }, // X1=(100,100), X2=(100,140)
        rotation: 0,
        mirrorX: false,
        props: {},
      },
    ],
    wires: [
      // Top L1 bus
      { id: 'w-l1-bus', x1: 40, y1: 20, x2: 100, y2: 20, style: 'PHASE' },
      { id: 'w-l1-s1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
      { id: 'w-l1-ktc', x1: 100, y1: 20, x2: 100, y2: 40, style: 'PHASE' },
      // Column 1: S1 -> KT1 -> N
      { id: 'w-s1-kt1', x1: 40, y1: 80, x2: 40, y2: 100, style: 'PHASE' },
      { id: 'w-kt1-n', x1: 40, y1: 140, x2: 40, y2: 180, style: 'NEUTRAL' },
      // Column 2: KT1 contact -> H1 -> N
      { id: 'w-ktc-h1', x1: 100, y1: 80, x2: 100, y2: 100, style: 'PHASE' },
      { id: 'w-h1-n', x1: 100, y1: 140, x2: 100, y2: 180, style: 'NEUTRAL' },
      // Bottom N bus
      { id: 'w-n-bus', x1: 40, y1: 180, x2: 100, y2: 180, style: 'NEUTRAL' },
    ],
    junctions: [],
    annotations: [],
  };
}

describe('Timers TON & TOF', () => {
  it('TON resets on premature release and activates after full presetMs', () => {
    const sheet = makeTimerSheet('coil_ton', 3); // 3000 ms
    let state = createInitialRuntimeState(sheet);

    // Press S1 (energizes KT1 coil, elapsed = 0)
    let res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 0 });
    state = res.state;
    expect(res.components.get('kt1')?.energized).toBe(true);
    expect(res.components.get('h1')?.energized).toBe(false);

    // Hold for 2000 ms (< 3000 ms) -> still off
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 2000 });
    state = res.state;
    expect(res.components.get('kt1')?.timer?.elapsedMs).toBe(2000);
    expect(res.components.get('h1')?.energized).toBe(false);

    // Release S1 prematurely -> resets elapsed to 0
    res = stepSimulation(sheet, state, { dtMs: 100 });
    state = res.state;
    expect(res.components.get('kt1')?.energized).toBe(false);
    expect(res.components.get('kt1')?.timer?.elapsedMs).toBe(0);
    expect(res.components.get('h1')?.energized).toBe(false);

    // Press again and hold 2900 ms -> still off
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 0 });
    state = res.state;
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 2900 });
    state = res.state;
    expect(res.components.get('h1')?.energized).toBe(false);

    // Hold another 100 ms (total 3000 ms) -> activates H1!
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 100 });
    state = res.state;
    expect(res.components.get('kt1')?.timer?.timedActive).toBe(true);
    expect(res.components.get('h1')?.energized).toBe(true);

    // Release S1 -> turns off immediately
    res = stepSimulation(sheet, state, { dtMs: 50 });
    expect(res.components.get('h1')?.energized).toBe(false);
  });

  it('TOF activates immediately on energization and holds for presetMs after release', () => {
    const sheet = makeTimerSheet('coil_tof', 2); // 2000 ms
    let state = createInitialRuntimeState(sheet);

    // Initially off
    let res = stepSimulation(sheet, state, { dtMs: 0 });
    state = res.state;
    expect(res.components.get('h1')?.energized).toBe(false);

    // Press S1 -> H1 activates immediately!
    res = stepSimulation(sheet, state, { pressedTags: ['-S1'], dtMs: 0 });
    state = res.state;
    expect(res.components.get('kt1')?.energized).toBe(true);
    expect(res.components.get('kt1')?.timer?.timedActive).toBe(true);
    expect(res.components.get('h1')?.energized).toBe(true);

    // Release S1 -> KT1 de-energizes, H1 stays on
    res = stepSimulation(sheet, state, { dtMs: 0 });
    state = res.state;
    expect(res.components.get('kt1')?.energized).toBe(false);
    expect(res.components.get('h1')?.energized).toBe(true);

    // Advance 1900 ms -> H1 still on
    res = stepSimulation(sheet, state, { dtMs: 1900 });
    state = res.state;
    expect(res.components.get('h1')?.energized).toBe(true);

    // Advance 200 ms (total 2100 ms >= 2000 ms) -> H1 turns off!
    res = stepSimulation(sheet, state, { dtMs: 200 });
    expect(res.components.get('kt1')?.timer?.timedActive).toBe(false);
    expect(res.components.get('h1')?.energized).toBe(false);
  });
});
