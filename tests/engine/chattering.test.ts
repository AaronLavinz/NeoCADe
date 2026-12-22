import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  MAX_ITERATIONS,
  stepSimulation,
} from '../../src/engine';
import type { SheetDocument } from '../../src/model';

describe('Chattering / Oscillation Safeguard', () => {
  it('detects self-interrupting relay -KA1 via its own NC contact, stops at MAX_ITERATIONS=32 in < 15 ms', () => {
    const sheet: SheetDocument = {
      id: 'chatter-sheet',
      name: 'Chattering',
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
        title: 'Chattering Test',
        fileName: 'chatter.neocade.json',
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
          id: 'ka1-nc',
          type: 'contact_nc',
          tag: '-KA1',
          position: { x: 40, y: 60 }, // 21=(40,40), 22=(40,80)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'ka1-coil',
          type: 'coil_contactor',
          tag: '-KA1',
          position: { x: 40, y: 120 }, // A1=(40,100), A2=(40,140)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 40, y: 160 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 100, style: 'PHASE' },
        { id: 'w3', x1: 40, y1: 140, x2: 40, y2: 160, style: 'NEUTRAL' },
      ],
      junctions: [],
      annotations: [],
    };

    const init = createInitialRuntimeState(sheet);
    // Warm up JIT once
    stepSimulation(sheet, init);

    const t0 = performance.now();
    const res = stepSimulation(sheet, init);
    const elapsedMs = performance.now() - t0;

    expect(res.status).toBe('RUNNING');
    expect(res.iterations).toBe(MAX_ITERATIONS);
    expect(res.chatteringTags).toEqual(['KA1']);
    expect(elapsedMs).toBeLessThan(15);
  });
});
