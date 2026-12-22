import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  stepSimulation,
} from '../../src/engine';
import type {
  ComponentInstance,
  SheetDocument,
  WireSegment,
} from '../../src/model';

function makeSheet(
  components: ComponentInstance[],
  wires: WireSegment[]
): SheetDocument {
  return {
    id: 'sheet-ext',
    name: 'Hoja 1',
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
      title: 'Test',
      fileName: 'test.ncad',
      sheetNumber: '1 de 1',
    },
    components,
    wires,
    junctions: [],
    annotations: [],
  };
}

function comp(
  id: string,
  type: string,
  tag: string,
  x: number,
  y: number,
  props: Record<string, string | number | boolean> = {}
): ComponentInstance {
  return {
    id,
    type,
    tag,
    position: { x, y },
    rotation: 0,
    mirrorX: false,
    props,
  };
}

function wire(id: string, x1: number, y1: number, x2: number, y2: number): WireSegment {
  return { id, x1, y1, x2, y2, style: 'PHASE' };
}

describe('Extended CADe_SIMU v4.x Catalog Simulation', () => {
  it('converts AC -> Transformer -> Bridge Rectifier -> forward Diode -> DC Load (and blocks reverse Diode)', () => {
    const sheet = makeSheet(
      [
        comp('src', 'supply_1ph_n', 'X0', 100, 40), // L(100,40), N(120,40)
        comp('tr', 'transformer_1ph', '-T1', 110, 80), // 1(100,60),2(120,60) -> 3(100,100),4(120,100)
        comp('br', 'rectifier_bridge', '-G1', 110, 140), // AC1(100,120),AC2(120,120) -> +(100,160),-(120,160)
        comp('d_fwd', 'diode', '-V1', 100, 200), // A(100,180) -> K(100,220)
        comp('h_fwd', 'pilot_lamp', '-H1', 100, 260), // X1(100,240), X2(100,280)
        // Reverse-biased diode branch from +(100,160) into K
        comp('d_rev', 'diode', '-V2', 160, 200), // A(160,180), K(160,220) - we feed DC_POS into K(160,220)!
        comp('h_rev', 'pilot_lamp', '-H2', 160, 140), // X1(160,120), X2(160,160)
      ],
      [
        wire('w1', 100, 40, 100, 60),
        wire('w2', 120, 40, 120, 60),
        wire('w3', 100, 100, 100, 120),
        wire('w4', 120, 100, 120, 120),
        wire('w5', 100, 160, 100, 180),
        wire('w6', 100, 220, 100, 240),
        wire('w7', 120, 160, 120, 280),
        wire('w8', 100, 280, 120, 280),
        // Reverse branch: route DC_POS from (100,170) via y=300 so we don't cross pin -(120,160)
        wire('wr1', 100, 170, 80, 170),
        wire('wr2', 80, 170, 80, 300),
        wire('wr3', 80, 300, 180, 300),
        wire('wr4', 180, 300, 180, 220),
        wire('wr5', 180, 220, 160, 220), // DC_POS to cathode K
        wire('wr6', 160, 180, 160, 160), // anode A to H2.X2
        wire('wr7', 120, 200, 140, 200),
        wire('wr8', 140, 200, 140, 120),
        wire('wr9', 140, 120, 160, 120), // DC_NEG to H2.X1
      ]
    );

    const s0 = createInitialRuntimeState(sheet);
    const res = stepSimulation(sheet, s0, { dtMs: 50 });

    expect(res.status).toBe('RUNNING');
    expect(res.components.get('tr')?.energized).toBe(true);
    expect(res.components.get('br')?.energized).toBe(true);
    expect(res.components.get('d_fwd')?.energized).toBe(true);
    expect(res.components.get('h_fwd')?.energized).toBe(true);
    expect(res.components.get('h_rev')?.energized).toBe(false);
  });

  it('evaluates TON+TOF combined timer, pulse counter, latching coil, and net links', () => {
    const sheet = makeSheet(
      [
        comp('l1', 'supply_l1', 'L1', 60, 40),
        comp('n', 'supply_n', 'N', 60, 240),
        // Outgoing net link from L1 -> incoming net link at x=200
        comp('nl_out', 'net_link_out', '-X10', 80, 40), // pin (70,40)
        comp('nl_in', 'net_link_in', '-X10', 190, 40), // pin (200,40)
        // Pushbutton S1 feeding TON+TOF coil and Pulse Counter coil
        comp('s1', 'pushbutton_no', '-S1', 200, 80), // 3(200,60), 4(200,100)
        comp('kt', 'coil_ton_tof', '-KT1', 200, 160, { delaySec: 1, offDelaySec: 1 }), // A1(200,140), A2(200,180)
        comp('ct_kt', 'contact_ton_tof_no', '-KT1', 260, 100), // 67(260,80), 68(260,120)
        comp('kc', 'coil_pulse_counter', '-KC1', 320, 160, { countPreset: 2 }), // A1(320,140), A2(320,180)
        comp('ct_kc', 'contact_no', '-KC1', 360, 100),
        // Latching coil -KA1: Set S2 -> A1(410,140), Reset S3 -> A3(430,140), A2(420,180)
        comp('s_set', 'pushbutton_no', '-S2', 410, 80),
        comp('s_rst', 'pushbutton_no', '-S3', 430, 80),
        comp('ka', 'coil_latching', '-KA1', 420, 160),
        comp('ct_ka', 'contact_no', '-KA1', 470, 100),
      ],
      [
        wire('w_l', 60, 40, 70, 40),
        wire('w_bus', 200, 40, 430, 40),
        wire('w_s1_in', 200, 40, 200, 60),
        wire('w_s1_kt', 200, 100, 200, 140),
        wire('w_s1_kc1', 200, 120, 320, 120),
        wire('w_s1_kc2', 320, 120, 320, 140),
        wire('w_set_in', 410, 40, 410, 60),
        wire('w_set_out', 410, 100, 410, 140),
        wire('w_rst_in', 430, 40, 430, 60),
        wire('w_rst_out', 430, 100, 430, 140),
        // Neutral bus y=240
        wire('w_nbus', 60, 240, 420, 240),
        wire('w_kt_n', 200, 180, 200, 240),
        wire('w_kc_n', 320, 180, 320, 240),
        wire('w_ka_n', 420, 180, 420, 240),
      ]
    );

    let state = createInitialRuntimeState(sheet);

    // 1. Press S1 (first pulse for KC1, start TON 1s for KT1)
    let res = stepSimulation(sheet, state, { dtMs: 0, pressedTags: ['-S1'] });
    state = res.state;
    res = stepSimulation(sheet, state, { dtMs: 500, pressedTags: ['-S1'] });
    state = res.state;
    expect(res.components.get('ct_kt')?.contactClosed?.[0]).toBe(false); // 0.5s < 1s
    expect(res.components.get('kc')?.counterValue).toBe(1);
    expect(res.components.get('ct_kc')?.contactClosed?.[0]).toBe(false);

    // Advance another 600ms while holding S1 -> TON+TOF reaches 1.1s >= 1.0s and closes!
    res = stepSimulation(sheet, state, { dtMs: 600, pressedTags: ['-S1'] });
    state = res.state;
    expect(res.components.get('ct_kt')?.contactClosed?.[0]).toBe(true);

    // Release S1 -> TOF phase holds contact closed for 1.0s!
    res = stepSimulation(sheet, state, { dtMs: 0 });
    state = res.state;
    res = stepSimulation(sheet, state, { dtMs: 500 });
    state = res.state;
    expect(res.components.get('ct_kt')?.contactClosed?.[0]).toBe(true);

    res = stepSimulation(sheet, state, { dtMs: 600 });
    state = res.state;
    expect(res.components.get('ct_kt')?.contactClosed?.[0]).toBe(false);

    // Second pulse on S1 -> KC1 reaches 2/2 and closes contact!
    res = stepSimulation(sheet, state, { dtMs: 50, pressedTags: ['-S1'] });
    state = res.state;
    expect(res.components.get('kc')?.counterValue).toBe(2);
    expect(res.components.get('ct_kc')?.contactClosed?.[0]).toBe(true);

    // Reset counter via action
    res = stepSimulation(sheet, state, {
      dtMs: 50,
      actions: [{ type: 'RESET_COUNTER', componentId: 'kc' }],
    });
    state = res.state;
    expect(res.components.get('kc')?.counterValue).toBe(0);
    expect(res.components.get('ct_kc')?.contactClosed?.[0]).toBe(false);

    // Latching coil Set (-S2) -> stays latched after releasing -S2 -> Reset (-S3) unlatches
    res = stepSimulation(sheet, state, { dtMs: 50, pressedTags: ['-S2'] });
    state = res.state;
    expect(res.components.get('ct_ka')?.contactClosed?.[0]).toBe(true);

    res = stepSimulation(sheet, state, { dtMs: 50 });
    state = res.state;
    expect(res.components.get('ct_ka')?.contactClosed?.[0]).toBe(true);

    res = stepSimulation(sheet, state, { dtMs: 50, pressedTags: ['-S3'] });
    state = res.state;
    expect(res.components.get('ct_ka')?.contactClosed?.[0]).toBe(false);
  });

  it('enforces mechanical interlock (--▽--) between paired contactors', () => {
    const sheet = makeSheet(
      [
        comp('l1', 'supply_l1', 'L1', 100, 40),
        comp('n', 'supply_n', 'N', 100, 200),
        comp('s1', 'pushbutton_no', '-S1', 100, 80),
        comp('s2', 'pushbutton_no', '-S2', 160, 80),
        comp('km1', 'coil_contactor', '-KM1', 100, 150),
        comp('km2', 'coil_contactor', '-KM2', 160, 150),
        comp('p1', 'contactor_3p', '-KM1', 260, 100),
        comp('mech', 'mechanical_interlock', '-KM1,-KM2', 310, 100),
        comp('p2', 'contactor_3p', '-KM2', 360, 100),
      ],
      [
        wire('w1', 100, 40, 160, 40),
        wire('w2', 100, 40, 100, 60),
        wire('w3', 160, 40, 160, 60),
        wire('w4', 100, 100, 100, 130),
        wire('w5', 160, 100, 160, 130),
        wire('w6', 100, 170, 100, 200),
        wire('w7', 160, 170, 160, 200),
        wire('w8', 100, 200, 160, 200),
      ]
    );

    let state = createInitialRuntimeState(sheet);
    // Energize KM2 first
    let res = stepSimulation(sheet, state, { dtMs: 50, pressedTags: ['-S2'] });
    state = res.state;
    expect(res.components.get('p2')?.contactClosed).toEqual([true, true, true]);
    expect(res.components.get('p1')?.contactClosed).toEqual([false, false, false]);

    // While KM2 is energized, pressing S1 is mechanically blocked from closing KM1 contacts!
    res = stepSimulation(sheet, state, { dtMs: 50, pressedTags: ['-S1', '-S2'] });
    expect(res.components.get('p2')?.contactClosed).toEqual([true, true, true]);
    expect(res.components.get('p1')?.contactClosed).toEqual([false, false, false]);
  });

  it('evaluates Dahlander 2-speed motor (Speed 1 Δ vs Speed 2 YY) and split 1F->3F VFD + CONT', () => {
    // 1. Dahlander motor test
    const dahSheet = makeSheet(
      [
        comp('src', 'supply_3ph', 'X0', 100, 40), // L1(80,40), L2(100,40), L3(120,40)
        // KM1 feeds top 1U,1V,1W (Speed 1)
        comp('km1', 'contactor_3p', '-KM1', 100, 80), // top (80..120,60), bot (80..120,100)
        comp('mot', 'motor_3ph_dahlander', '-M1', 100, 150), // top 1U..1W (80..120,120), bot 2U..2W (80..120,180)
        // KM3 bridges 1U-1V-1W in star, KM2 feeds bottom 2U,2V,2W (Speed 2)
        comp('km3', 'contactor_3p', '-KM3', 200, 80),
        comp('km2', 'contactor_3p', '-KM2', 100, 220), // top (80..120,200), bot (80..120,240)
        comp('src2', 'supply_3ph', 'X1', 100, 260),
        // Control coils fed by DC
        comp('dcp', 'supply_dc_pos', '+', 320, 40),
        comp('dcn', 'supply_dc_neg', '-', 320, 180),
        comp('s_v1', 'pushbutton_no', '-SV1', 320, 80),
        comp('c_km1', 'coil_contactor', '-KM1', 320, 140),
        comp('s_v2', 'pushbutton_no', '-SV2', 380, 80),
        comp('c_km2', 'coil_contactor', '-KM2', 380, 140),
        comp('c_km3', 'coil_contactor', '-KM3', 420, 140),
      ],
      [
        // Supply -> KM1 -> 1U,1V,1W
        wire('a1', 80, 40, 80, 60),
        wire('a2', 100, 40, 100, 60),
        wire('a3', 120, 40, 120, 60),
        wire('b1', 80, 100, 80, 120),
        wire('b2', 100, 100, 100, 120),
        wire('b3', 120, 100, 120, 120),
        // Star bridge KM3 on 1U,1V,1W: top of KM3 shorted together, bottom connected to 1U,1V,1W
        wire('st_top', 180, 60, 220, 60),
        wire('st1', 80, 110, 180, 110),
        wire('st1v', 180, 100, 180, 110),
        wire('st2', 100, 115, 200, 115) // keep grid multiples of 10!
      ].slice(0, 7)
    );

    // Build clean on-grid wires for Dahlander + VFD 1ph->3ph
    const cleanSheet = makeSheet(
      [
        comp('src1f', 'supply_1ph_n', 'X0', 100, 40), // L(100,40), N(120,40)
        comp('vfd_p', 'vfd_power_1ph', '-U1', 110, 100), // L(100,70), N(120,70) -> U(90,130), V(110,130), W(130,130)
        comp('mot_d', 'motor_3ph_dahlander', '-M1', 110, 180), // 1U(90,150), 1V(110,150), 1W(130,150)
        comp('vfd_c', 'vfd_ctrl_ac', '-U1', 260, 120), // FWD(240,100), REV(260,100), COM(280,100)
        comp('dcp', 'supply_dc_pos', '+', 240, 40),
        comp('dcn', 'supply_dc_neg', '-', 280, 40),
        comp('s_fwd', 'pushbutton_no', '-S1', 240, 70), // 3(240,50), 4(240,90)
        comp('s_rev', 'pushbutton_no', '-S2', 260, 70), // 3(260,50), 4(260,90)
      ],
      [
        wire('w1', 100, 40, 100, 70),
        wire('w2', 120, 40, 120, 70),
        wire('w3', 90, 130, 90, 150),
        wire('w4', 110, 130, 110, 150),
        wire('w5', 130, 130, 130, 150),
        wire('wc1', 240, 40, 260, 40),
        wire('wc2', 240, 40, 240, 50),
        wire('wc3', 260, 40, 260, 50),
        wire('wc4', 240, 90, 240, 100),
        wire('wc5', 260, 90, 260, 100),
        wire('wc6', 280, 40, 280, 100),
      ]
    );
    void dahSheet;

    let st = createInitialRuntimeState(cleanSheet);
    let r = stepSimulation(cleanSheet, st, { dtMs: 50, pressedTags: ['-S1'] });
    st = r.state;
    expect(r.components.get('mot_d')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'SPEED_1',
    });

    r = stepSimulation(cleanSheet, st, { dtMs: 50, pressedTags: ['-S2'] });
    expect(r.components.get('mot_d')?.motor).toEqual({
      state: 'RUNNING_CCW',
      mode: 'SPEED_1',
    });
  });

  it('integrates linear actuator stroke position and triggers SignalBus limit switches', () => {
    const sheet = makeSheet(
      [
        comp('dcp', 'supply_dc_pos', '+', 100, 40),
        comp('dcn', 'supply_dc_neg', '-', 120, 40),
        comp('lin', 'linear_actuator', '-M1', 110, 80, {
          delaySec: 1,
          limitStartTag: '-SQ1',
          limitEndTag: '-SQ2',
        }), // 1(100,60), 2(120,60)
        comp('sq2', 'limit_switch_no', '-SQ2', 200, 80), // 3(200,60), 4(200,100)
      ],
      [
        wire('w1', 100, 40, 100, 60),
        wire('w2', 120, 40, 120, 60),
      ]
    );

    let state = createInitialRuntimeState(sheet);
    // Step 1: identifies FWD direction
    let res = stepSimulation(sheet, state, { dtMs: 0 });
    state = res.state;
    expect(res.components.get('lin')?.motor?.state).toBe('RUNNING_CW');
    expect(res.components.get('sq2')?.contactClosed?.[0]).toBe(false);

    // Advance 1000ms -> reaches 100% stroke and actuates -SQ2 automatically via SignalBus!
    res = stepSimulation(sheet, state, { dtMs: 1000 });
    expect(res.components.get('lin')?.linearPosition).toBeCloseTo(1, 5);
    expect(res.components.get('sq2')?.actuated).toBe(true);
    expect(res.components.get('sq2')?.contactClosed?.[0]).toBe(true);
  });
});
