import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  stepSimulation,
} from '../../src/engine';
import type { SheetDocument } from '../../src/model';

function makeSheet(
  partial: Partial<Pick<SheetDocument, 'components' | 'wires' | 'junctions'>>
): SheetDocument {
  return {
    id: 'sc-sheet',
    name: 'ShortCircuit',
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
      title: 'Short Circuit Test',
      fileName: 'sc.neocade.json',
      sheetNumber: '1 de 1',
    },
    components: partial.components ?? [],
    wires: partial.wires ?? [],
    junctions: partial.junctions ?? [],
    annotations: [],
  };
}

describe('Short-Circuit Detection & Realistic Workshop Protection Tripping', () => {
  it('energizes a coil_contactor load between L1 and N without false short-circuit', () => {
    const sheet = makeSheet({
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
          id: 'km1',
          type: 'coil_contactor',
          tag: '-KM1',
          position: { x: 40, y: 60 }, // A1=(40,40), A2=(40,80)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 40, y: 100 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 100, style: 'NEUTRAL' },
      ],
    });

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('RUNNING');
    expect(res.faultPairs).toHaveLength(0);
    expect(res.components.get('km1')?.energized).toBe(true);
  });

  it('trips upstream mcb_1p (-Q1) on L1 <-> N short and keeps simulation RUNNING', () => {
    const sheet = makeSheet({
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
          id: 'q1',
          type: 'mcb_1p',
          tag: '-Q1',
          position: { x: 40, y: 60 }, // 1=(40,40), 2=(40,80)
          rotation: 0,
          mirrorX: false,
          props: { initialClosed: true },
        },
        {
          id: 'n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 40, y: 120 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 120, style: 'PHASE' },
      ],
    });

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('q1')?.tripped).toBe(true);
    expect(res.components.get('q1')?.closed).toBe(false);
    expect(res.diagnostics.some((d) => d.kind === 'PROTECTION_TRIPPED' && d.tag === '-Q1')).toBe(true);
  });

  it('enters FAULT_STOP on direct L1 <-> L2 short without upstream protection', () => {
    const sheet = makeSheet({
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
          id: 'l2',
          type: 'supply_l2',
          tag: 'L2',
          position: { x: 100, y: 20 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [{ id: 'w-short', x1: 40, y1: 20, x2: 100, y2: 20, style: 'PHASE' }],
    });

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('FAULT_STOP');
    expect(res.faultPairs).toEqual([['L1', 'L2']]);
    expect(res.faultNetIds.length).toBeGreaterThan(0);
    expect(res.wireFaulted.has('w-short')).toBe(true);
  });

  it('preferentially trips rcd_2p (-QD1) on L1 <-> PE earth fault', () => {
    const sheet = makeSheet({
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
          id: 'q1',
          type: 'mcb_1p',
          tag: '-Q1',
          position: { x: 40, y: 60 }, // 1=(40,40), 2=(40,80)
          rotation: 0,
          mirrorX: false,
          props: { initialClosed: true },
        },
        {
          id: 'qd1',
          type: 'rcd_2p',
          tag: '-QD1',
          position: { x: 40, y: 120 }, // 1=(40,100), 2=(40,140)
          rotation: 0,
          mirrorX: false,
          props: { initialClosed: true },
        },
        {
          id: 'pe',
          type: 'supply_pe',
          tag: 'PE',
          position: { x: 40, y: 180 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w1', x1: 40, y1: 20, x2: 40, y2: 40, style: 'PHASE' },
        { id: 'w2', x1: 40, y1: 80, x2: 40, y2: 100, style: 'PHASE' },
        { id: 'w3', x1: 40, y1: 140, x2: 40, y2: 180, style: 'PE' },
      ],
    });

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('qd1')?.tripped).toBe(true);
    expect(res.components.get('q1')?.tripped).toBe(false);
  });
});
