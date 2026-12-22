import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  evaluateMotor1Ph,
  evaluateMotor3Ph3T,
  evaluateMotor3Ph6T,
  stepSimulation,
} from '../../src/engine';
import type { Potential, SheetDocument } from '../../src/model';

function pot(...ps: Potential[]): ReadonlySet<Potential> {
  return new Set(ps);
}

describe('Motor Evaluators (3-terminal, 6-terminal Star/Delta, 1-phase)', () => {
  it('evaluates 3-terminal motor CW, CCW, PHASE_FAULT, and STOPPED', () => {
    expect(evaluateMotor3Ph3T(pot('L1'), pot('L2'), pot('L3'))).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(evaluateMotor3Ph3T(pot('L2'), pot('L3'), pot('L1'))).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(evaluateMotor3Ph3T(pot('L2'), pot('L1'), pot('L3'))).toEqual({
      state: 'RUNNING_CCW',
      mode: 'DIRECT',
    });
    expect(evaluateMotor3Ph3T(pot('L1'), pot('L2'), undefined)).toEqual({
      state: 'PHASE_FAULT',
      mode: 'NONE',
    });
    expect(evaluateMotor3Ph3T(pot('L1'), undefined, undefined)).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
  });

  it('evaluates 6-terminal motor in STAR (CW & CCW)', () => {
    // Bottom bridged on net 99 with no phase potential
    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 3,
        netU2: 99,
        netV2: 99,
        netW2: 99,
        potU1: pot('L1'),
        potV1: pot('L2'),
        potW1: pot('L3'),
        potU2: pot(),
        potV2: pot(),
        potW2: pot(),
      })
    ).toEqual({ state: 'RUNNING_CW', mode: 'STAR' });

    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 3,
        netU2: 99,
        netV2: 99,
        netW2: 99,
        potU1: pot('L2'),
        potV1: pot('L1'),
        potW1: pot('L3'),
        potU2: pot(),
        potV2: pot(),
        potW2: pot(),
      })
    ).toEqual({ state: 'RUNNING_CCW', mode: 'STAR' });
  });

  it('evaluates 6-terminal motor in DELTA (CW, CCW, WIRING_FAULT, PHASE_FAULT)', () => {
    // Standard IEC vertical delta: U1=W2=L1, V1=U2=L2, W1=V2=L3 -> CW
    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 3,
        netW2: 1,
        netU2: 2,
        netV2: 3,
        potU1: pot('L1'),
        potV1: pot('L2'),
        potW1: pot('L3'),
        potW2: pot('L1'),
        potU2: pot('L2'),
        potV2: pot('L3'),
      })
    ).toEqual({ state: 'RUNNING_CW', mode: 'DELTA' });

    // Reversed line phases L2, L1, L3 with vertical delta -> CCW
    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 3,
        netW2: 1,
        netU2: 2,
        netV2: 3,
        potU1: pot('L2'),
        potV1: pot('L1'),
        potW1: pot('L3'),
        potW2: pot('L2'),
        potU2: pot('L1'),
        potV2: pot('L3'),
      })
    ).toEqual({ state: 'RUNNING_CCW', mode: 'DELTA' });

    // Wiring fault: W winding inverted (W1=L1, W2=L3 instead of W1=L3, W2=L1)
    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 1,
        netU2: 2,
        netV2: 3,
        netW2: 3,
        potU1: pot('L1'),
        potV1: pot('L2'),
        potW1: pot('L1'),
        potU2: pot('L2'),
        potV2: pot('L3'),
        potW2: pot('L3'),
      })
    ).toEqual({ state: 'WIRING_FAULT', mode: 'NONE' });

    // Phase fault: only L1 and L2 present
    expect(
      evaluateMotor3Ph6T({
        netU1: 1,
        netV1: 2,
        netW1: 3,
        netW2: 1,
        netU2: 2,
        netV2: 3,
        potU1: pot('L1'),
        potV1: pot('L2'),
        potW1: undefined,
        potW2: pot('L1'),
        potU2: pot('L2'),
        potV2: undefined,
      })
    ).toEqual({ state: 'PHASE_FAULT', mode: 'NONE' });
  });

  it('detects simultaneous Star + Delta bridge as a short circuit', () => {
    // 6-terminal motor with bottom bridged together (Star) AND connected to L1/L2/L3 (Delta)
    const sheet: SheetDocument = {
      id: 'yd-short',
      name: 'YD Short',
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
        title: 'YD Short',
        fileName: 'yd.neocade.json',
        sheetNumber: '1 de 1',
      },
      components: [
        {
          id: 'src',
          type: 'supply_3ph',
          tag: 'X0',
          position: { x: 100, y: 20 }, // L1=(80,20), L2=(100,20), L3=(120,20)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'm1',
          type: 'motor_3ph_6t',
          tag: '-M1',
          position: { x: 100, y: 80 }, // U1=(80,50), V1=(100,50), W1=(120,50); W2=(80,110), U2=(100,110), V2=(120,110)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        // Supply to top
        { id: 'w1', x1: 80, y1: 20, x2: 80, y2: 50, style: 'PHASE' },
        { id: 'w2', x1: 100, y1: 20, x2: 100, y2: 50, style: 'PHASE' },
        { id: 'w3', x1: 120, y1: 20, x2: 120, y2: 50, style: 'PHASE' },
        // Delta connection: L1->W2, L2->U2, L3->V2
        { id: 'wd1', x1: 80, y1: 50, x2: 80, y2: 110, style: 'PHASE' },
        { id: 'wd2', x1: 100, y1: 50, x2: 100, y2: 110, style: 'PHASE' },
        { id: 'wd3', x1: 120, y1: 50, x2: 120, y2: 110, style: 'PHASE' },
        // Simultaneous Star bridge across W2-U2-V2 -> dead short L1-L2-L3!
        { id: 'ws', x1: 80, y1: 110, x2: 120, y2: 110, style: 'PHASE' },
      ],
      junctions: [],
      annotations: [],
    };

    const res = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(res.status).toBe('FAULT_STOP');
    expect(res.faultPairs).toEqual([
      ['L1', 'L2'],
      ['L1', 'L3'],
      ['L2', 'L3'],
    ]);
  });

  it('evaluates single-phase motor', () => {
    expect(evaluateMotor1Ph(1, 2, pot('L1'), pot('N'))).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
    expect(evaluateMotor1Ph(1, 1, pot('L1'), pot('L1'))).toEqual({
      state: 'STOPPED',
      mode: 'NONE',
    });
  });
});
