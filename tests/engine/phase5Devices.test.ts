import { describe, expect, it } from 'vitest';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import type { SheetDocument } from '../../src/model';

function baseSheet(
  components: SheetDocument['components'],
  wires: SheetDocument['wires'],
  junctions: SheetDocument['junctions'] = []
): SheetDocument {
  return {
    id: 'sheet-p5',
    name: 'Phase 5 Test',
    sheetFormat: 'A4_LANDSCAPE',
    showGrid: true,
    titleBlock: {
      drawnBy: '',
      checkedBy: '',
      date: '2026-12-19',
      checkedDate: '',
      firm: '',
      checkedFirm: '',
      entity: 'NeoCADe',
      title: 'Phase 5 Test',
      fileName: 'p5.neocade.json',
      sheetNumber: '1 de 1',
    },
    components,
    wires,
    junctions,
    annotations: [],
  };
}

describe('Phase 5 electronic relays & power drives', () => {
  it('evaluates phase_sequence_relay: OK (CW), SEQUENCE_FAULT (CCW), and PHASE_LOSS', () => {
    const sheetOk = baseSheet(
      [
        { id: 'sup', type: 'supply_3ph', tag: 'X0', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'kf1', type: 'phase_sequence_relay', tag: '-KF1', position: { x: 100, y: 120 }, rotation: 0, mirrorX: false, props: {} },
      ],
      [
        { id: 'w1', x1: 80, y1: 60, x2: 80, y2: 90, style: 'PHASE' },
        { id: 'w2', x1: 100, y1: 60, x2: 100, y2: 90, style: 'PHASE' },
        { id: 'w3', x1: 120, y1: 60, x2: 120, y2: 90, style: 'PHASE' },
      ]
    );

    const resOk = stepSimulation(sheetOk, createInitialRuntimeState(sheetOk));
    expect(resOk.status).toBe('RUNNING');
    expect(resOk.components.get('kf1')?.phaseStatus).toBe('OK');
    expect(resOk.components.get('kf1')?.contactClosed).toEqual([false, true]);
    expect(resOk.warnings).toHaveLength(0);

    // Phase loss (remove L3 wire)
    const sheetLoss = baseSheet(sheetOk.components, sheetOk.wires.slice(0, 2));
    const resLoss = stepSimulation(sheetLoss, createInitialRuntimeState(sheetLoss));
    expect(resLoss.components.get('kf1')?.phaseStatus).toBe('PHASE_LOSS');
    expect(resLoss.components.get('kf1')?.contactClosed).toEqual([true, false]);

    // Inverted sequence (swap L1 and L2)
    const sheetInv = baseSheet(
      [
        { id: 'l2', type: 'supply_l2', tag: 'L2', position: { x: 80, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'l3', type: 'supply_l3', tag: 'L3', position: { x: 120, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'kf1', type: 'phase_sequence_relay', tag: '-KF1', position: { x: 100, y: 120 }, rotation: 0, mirrorX: false, props: {} },
      ],
      [
        { id: 'w1', x1: 80, y1: 60, x2: 80, y2: 90, style: 'PHASE' },
        { id: 'w2', x1: 100, y1: 60, x2: 100, y2: 90, style: 'PHASE' },
        { id: 'w3', x1: 120, y1: 60, x2: 120, y2: 90, style: 'PHASE' },
      ]
    );
    const resInv = stepSimulation(sheetInv, createInitialRuntimeState(sheetInv));
    expect(resInv.components.get('kf1')?.phaseStatus).toBe('SEQUENCE_FAULT');
    expect(resInv.components.get('kf1')?.contactClosed).toEqual([true, false]);
  });

  it('cycles coil_flasher ON and OFF symmetrically according to delaySec', () => {
    const sheet = baseSheet(
      [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 100, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 100, y: 160 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'kt1', type: 'coil_flasher', tag: '-KT1', position: { x: 100, y: 110 }, rotation: 0, mirrorX: false, props: { delaySec: 1 } },
      ],
      [
        { id: 'w1', x1: 100, y1: 60, x2: 100, y2: 90, style: 'PHASE' },
        { id: 'w2', x1: 100, y1: 130, x2: 100, y2: 160, style: 'NEUTRAL' },
      ]
    );

    let r = stepSimulation(sheet, createInitialRuntimeState(sheet), { dtMs: 0 });
    expect(r.components.get('kt1')?.timer?.timedActive).toBe(true);

    r = stepSimulation(sheet, r.state, { dtMs: 1000 });
    expect(r.components.get('kt1')?.timer?.timedActive).toBe(false);

    r = stepSimulation(sheet, r.state, { dtMs: 1000 });
    expect(r.components.get('kt1')?.timer?.timedActive).toBe(true);
  });

  it('toggles impulse_relay on each rising edge', () => {
    const sheet = baseSheet(
      [
        { id: 'l1', type: 'supply_l1', tag: 'L1', position: { x: 100, y: 40 }, rotation: 0, mirrorX: false, props: {} },
        { id: 's1', type: 'pushbutton_no', tag: '-S1', position: { x: 100, y: 80 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'ka1', type: 'impulse_relay', tag: '-KA1', position: { x: 100, y: 140 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'n', type: 'supply_n', tag: 'N', position: { x: 100, y: 180 }, rotation: 0, mirrorX: false, props: {} },
      ],
      [
        { id: 'w1', x1: 100, y1: 40, x2: 100, y2: 60, style: 'PHASE' },
        { id: 'w2', x1: 100, y1: 100, x2: 100, y2: 120, style: 'PHASE' },
        { id: 'w3', x1: 100, y1: 160, x2: 100, y2: 180, style: 'NEUTRAL' },
      ]
    );

    let r = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(r.components.get('ka1')?.closed).toBe(false);

    // First pulse ON
    r = stepSimulation(sheet, r.state, { pressedComponentIds: ['s1'] });
    expect(r.components.get('ka1')?.closed).toBe(true);

    // Release -> stays latched
    r = stepSimulation(sheet, r.state);
    expect(r.components.get('ka1')?.closed).toBe(true);

    // Second pulse -> latches OFF
    r = stepSimulation(sheet, r.state, { pressedComponentIds: ['s1'] });
    expect(r.components.get('ka1')?.closed).toBe(false);
  });

  it('drives motor_3ph_3t in FWD (CW) and REV (CCW) via vfd_3p with ramp integration', () => {
    const sheet = baseSheet(
      [
        { id: 'sup3', type: 'supply_3ph', tag: 'X0', position: { x: 200, y: 40 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'vfd', type: 'vfd_3p', tag: '-U1', position: { x: 200, y: 120 }, rotation: 0, mirrorX: false, props: { freqHz: 50, rampSec: 2 } },
        { id: 'm1', type: 'motor_3ph_3t', tag: '-M1', position: { x: 200, y: 220 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'l1c', type: 'supply_l1', tag: 'L1', position: { x: 80, y: 20 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'srev', type: 'selector_no', tag: '-S2', position: { x: 80, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'sfwd', type: 'selector_no', tag: '-S1', position: { x: 120, y: 60 }, rotation: 0, mirrorX: false, props: {} },
        { id: 'nc', type: 'supply_n', tag: 'N', position: { x: 140, y: 160 }, rotation: 0, mirrorX: false, props: {} },
      ],
      [
        // Power supply to VFD
        { id: 'wp1', x1: 180, y1: 40, x2: 180, y2: 90, style: 'PHASE' },
        { id: 'wp2', x1: 200, y1: 40, x2: 200, y2: 90, style: 'PHASE' },
        { id: 'wp3', x1: 220, y1: 40, x2: 220, y2: 90, style: 'PHASE' },
        // VFD to motor
        { id: 'wm1', x1: 180, y1: 150, x2: 180, y2: 190, style: 'PHASE' },
        { id: 'wm2', x1: 200, y1: 150, x2: 200, y2: 190, style: 'PHASE' },
        { id: 'wm3', x1: 220, y1: 150, x2: 220, y2: 190, style: 'PHASE' },
        // Control L1 to both selectors
        { id: 'wc0', x1: 80, y1: 20, x2: 80, y2: 40, style: 'PHASE' },
        { id: 'wc1', x1: 80, y1: 20, x2: 120, y2: 20, style: 'PHASE' },
        { id: 'wc2', x1: 120, y1: 20, x2: 120, y2: 40, style: 'PHASE' },
        // S1 (FWD) bottom pin (120, 80) -> FWD (160, 100)
        { id: 'wfwd1', x1: 120, y1: 80, x2: 120, y2: 100, style: 'PHASE' },
        { id: 'wfwd2', x1: 120, y1: 100, x2: 160, y2: 100, style: 'PHASE' },
        // S2 (REV) bottom pin (80, 80) -> REV (160, 120)
        { id: 'wrev1', x1: 80, y1: 80, x2: 80, y2: 120, style: 'PHASE' },
        { id: 'wrev2', x1: 80, y1: 120, x2: 160, y2: 120, style: 'PHASE' },
        // COM (-40, 20 => 160, 140) -> N
        { id: 'wn1', x1: 160, y1: 140, x2: 140, y2: 140, style: 'NEUTRAL' },
        { id: 'wn2', x1: 140, y1: 140, x2: 140, y2: 160, style: 'NEUTRAL' },
      ]
    );

    let r = stepSimulation(sheet, createInitialRuntimeState(sheet));
    expect(r.status).toBe('RUNNING');
    expect(r.components.get('vfd')?.drive?.direction).toBe('STOP');
    expect(r.components.get('m1')?.motor?.state).toBe('STOPPED');

    // Run FWD for 1s (50% ramp = 25.0 Hz)
    r = stepSimulation(sheet, r.state, {
      actions: [{ type: 'SET_SWITCH_STATE', componentId: 'sfwd', actuated: true }],
    });
    expect(r.components.get('vfd')?.drive?.direction).toBe('FWD');
    expect(r.components.get('m1')?.motor?.state).toBe('RUNNING_CW');

    r = stepSimulation(sheet, r.state, { dtMs: 1000 });
    expect(r.components.get('vfd')?.drive?.outputFreqHz).toBeCloseTo(25, 1);

    // Switch to REV (no short circuit)
    r = stepSimulation(sheet, r.state, {
      actions: [
        { type: 'SET_SWITCH_STATE', componentId: 'sfwd', actuated: false },
        { type: 'SET_SWITCH_STATE', componentId: 'srev', actuated: true },
      ],
    });
    expect(r.status).toBe('RUNNING');
    expect(r.components.get('vfd')?.drive?.direction).toBe('REV');
    expect(r.components.get('m1')?.motor?.state).toBe('RUNNING_CCW');
  });
});
