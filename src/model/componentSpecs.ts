import type { ComponentSpec, PinDefinition } from './types';

function pin(id: string, dx: number, dy: number, label: string = id): PinDefinition {
  return { id, label, dx, dy };
}

function verticalPoles(
  pairs: readonly (readonly [string, string])[],
  xOffsets: readonly number[],
  halfHeight: number = 20
): PinDefinition[] {
  const result: PinDefinition[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const x = xOffsets[i];
    if (!pair || x === undefined) {
      continue;
    }
    result.push(pin(pair[0], x, -halfHeight));
    result.push(pin(pair[1], x, halfHeight));
  }
  return result;
}

const POLE_1: readonly (readonly [string, string])[] = [['1', '2']];
const POLE_2: readonly (readonly [string, string])[] = [
  ['1', '2'],
  ['3', '4'],
];
const POLE_3: readonly (readonly [string, string])[] = [
  ['1', '2'],
  ['3', '4'],
  ['5', '6'],
];
const POLE_4: readonly (readonly [string, string])[] = [
  ['1', '2'],
  ['3', '4'],
  ['5', '6'],
  ['7', '8'],
];

const X_1 = [0] as const;
const X_2 = [0, 20] as const;
const X_3 = [-20, 0, 20] as const;
const X_4 = [-20, 0, 20, 40] as const;

export const MVP_COMPONENT_SPECS: readonly ComponentSpec[] = [
  // =========================================================================
  // 1. Alimentación (power)
  // =========================================================================
  {
    type: 'supply_l1',
    defaultTag: 'L1',
    pins: [pin('1', 0, 0, 'L1')],
    role: { kind: 'source', pinPotentials: { '1': 'L1' } },
  },
  {
    type: 'supply_l2',
    defaultTag: 'L2',
    pins: [pin('1', 0, 0, 'L2')],
    role: { kind: 'source', pinPotentials: { '1': 'L2' } },
  },
  {
    type: 'supply_l3',
    defaultTag: 'L3',
    pins: [pin('1', 0, 0, 'L3')],
    role: { kind: 'source', pinPotentials: { '1': 'L3' } },
  },
  {
    type: 'supply_n',
    defaultTag: 'N',
    pins: [pin('1', 0, 0, 'N')],
    role: { kind: 'source', pinPotentials: { '1': 'N' } },
  },
  {
    type: 'supply_pe',
    defaultTag: 'PE',
    pins: [pin('1', 0, 0, 'PE')],
    role: { kind: 'source', pinPotentials: { '1': 'PE' } },
  },
  {
    type: 'supply_1ph_n',
    defaultTag: 'X0',
    pins: [pin('L', 0, 0, 'L1'), pin('N', 20, 0, 'N')],
    role: { kind: 'source', pinPotentials: { L: 'L1', N: 'N' } },
  },
  {
    type: 'supply_3ph',
    defaultTag: 'X0',
    pins: [pin('L1', -20, 0), pin('L2', 0, 0), pin('L3', 20, 0)],
    role: { kind: 'source', pinPotentials: { L1: 'L1', L2: 'L2', L3: 'L3' } },
  },
  {
    type: 'supply_3ph_pe',
    defaultTag: 'X0',
    pins: [
      pin('L1', -20, 0),
      pin('L2', 0, 0),
      pin('L3', 20, 0),
      pin('PE', 40, 0),
    ],
    role: {
      kind: 'source',
      pinPotentials: { L1: 'L1', L2: 'L2', L3: 'L3', PE: 'PE' },
    },
  },
  {
    type: 'supply_3ph_n_pe',
    defaultTag: 'X0',
    pins: [
      pin('L1', -20, 0),
      pin('L2', 0, 0),
      pin('L3', 20, 0),
      pin('N', 40, 0),
      pin('PE', 60, 0),
    ],
    role: {
      kind: 'source',
      pinPotentials: { L1: 'L1', L2: 'L2', L3: 'L3', N: 'N', PE: 'PE' },
    },
  },
  {
    type: 'supply_dc_pos',
    defaultTag: '+',
    pins: [pin('+', 0, 0, '+')],
    role: { kind: 'source', pinPotentials: { '+': 'DC_POS' } },
  },
  {
    type: 'supply_dc_neg',
    defaultTag: '-',
    pins: [pin('-', 0, 0, '-')],
    role: { kind: 'source', pinPotentials: { '-': 'DC_NEG' } },
  },
  {
    type: 'supply_dc_pair',
    defaultTag: 'X0',
    pins: [pin('+', 0, 0, '+'), pin('-', 20, 0, '-')],
    role: { kind: 'source', pinPotentials: { '+': 'DC_POS', '-': 'DC_NEG' } },
  },

  // =========================================================================
  // 2. Fusibles, seccionadores (fuses)
  // =========================================================================
  {
    type: 'fuse_1p',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_1, X_1),
    role: {
      kind: 'protection',
      protectionType: 'fuse',
      manualSwitch: false,
      poles: POLE_1,
      independentPoles: true,
    },
  },
  {
    type: 'fuse_3p',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'protection',
      protectionType: 'fuse',
      manualSwitch: false,
      poles: POLE_3,
      independentPoles: true,
    },
  },
  {
    type: 'fuse_disconnector_1p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_1, X_1),
    role: {
      kind: 'protection',
      protectionType: 'fuse_disconnector',
      manualSwitch: true,
      poles: POLE_1,
      independentPoles: true,
    },
  },
  {
    type: 'fuse_disconnector_3p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'protection',
      protectionType: 'fuse_disconnector',
      manualSwitch: true,
      poles: POLE_3,
      independentPoles: true,
    },
  },

  // =========================================================================
  // 3. Automáticos, disyuntores (breakers)
  // =========================================================================
  {
    type: 'mcb_1p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_1, X_1),
    role: {
      kind: 'protection',
      protectionType: 'mcb',
      manualSwitch: true,
      poles: POLE_1,
    },
  },
  {
    type: 'mcb_1p_n',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'mcb',
      manualSwitch: true,
      poles: POLE_2,
    },
  },
  {
    type: 'mcb_2p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'mcb',
      manualSwitch: true,
      poles: POLE_2,
    },
  },
  {
    type: 'mcb_3p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'protection',
      protectionType: 'mcb',
      manualSwitch: true,
      poles: POLE_3,
    },
  },
  {
    type: 'mcb_4p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'protection',
      protectionType: 'mcb',
      manualSwitch: true,
      poles: POLE_4,
    },
  },
  {
    type: 'rcd_2p',
    defaultTag: '-QD1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'rcd',
      manualSwitch: true,
      poles: POLE_2,
    },
  },
  {
    type: 'rcd_4p',
    defaultTag: '-QD1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'protection',
      protectionType: 'rcd',
      manualSwitch: true,
      poles: POLE_4,
    },
  },
  {
    type: 'motor_breaker_3p',
    defaultTag: '-QM1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_3,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'thermal_relay_3p',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'thermal_relay',
      poles: POLE_3,
    },
  },

  // =========================================================================
  // 4. Contactores, interruptores (contactors)
  // =========================================================================
  {
    type: 'contactor_1p',
    defaultTag: '-KM1',
    pins: verticalPoles(POLE_1, X_1),
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: false }],
    },
  },
  {
    type: 'contactor_3p',
    defaultTag: '-KM1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
        { pinA: '5', pinB: '6', normallyClosed: false },
      ],
    },
  },
  {
    type: 'contactor_4p',
    defaultTag: '-KM1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
        { pinA: '5', pinB: '6', normallyClosed: false },
        { pinA: '7', pinB: '8', normallyClosed: false },
      ],
    },
  },
  {
    type: 'switch_rotary_3p',
    defaultTag: '-QS1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
        { pinA: '5', pinB: '6', normallyClosed: false },
      ],
    },
  },

  // =========================================================================
  // 5. Motores (motors)
  // =========================================================================
  {
    type: 'motor_3ph_3t',
    defaultTag: '-M1',
    pins: [
      pin('U1', -20, -30),
      pin('V1', 0, -30),
      pin('W1', 20, -30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_3t' },
  },
  {
    type: 'motor_3ph_6t',
    defaultTag: '-M1',
    pins: [
      pin('U1', -20, -30),
      pin('V1', 0, -30),
      pin('W1', 20, -30),
      pin('W2', -20, 30),
      pin('U2', 0, 30),
      pin('V2', 20, 30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_6t' },
  },
  {
    type: 'motor_1ph',
    defaultTag: '-M1',
    pins: [pin('U1', -10, -30), pin('U2', 10, -30), pin('PE', 30, -30)],
    role: { kind: 'motor', motorKind: '1ph' },
  },

  // =========================================================================
  // 6. Potencia (power_blocks)
  // =========================================================================
  {
    type: 'resistor_3p',
    defaultTag: '-R1',
    pins: verticalPoles(POLE_3, X_3),
    role: { kind: 'passthrough', pairs: POLE_3 },
  },
  {
    type: 'soft_starter_3p',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('T1', -20, 30),
      pin('T2', 0, 30),
      pin('T3', 20, 30),
      pin('A1', -40, -10),
      pin('A2', -40, 10),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'soft_starter',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['T1', 'T2', 'T3'],
      fwdPin: 'A1',
      comPin: 'A2',
    },
  },
  {
    type: 'vfd_3p',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('U', -20, 30),
      pin('V', 0, 30),
      pin('W', 20, 30),
      pin('FWD', -40, -20),
      pin('REV', -40, 0),
      pin('COM', -40, 20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'vfd',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['U', 'V', 'W'],
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
    },
  },

  // =========================================================================
  // 7. Contactos (contacts)
  // =========================================================================
  {
    type: 'contact_no',
    defaultTag: '-KM1',
    pins: [pin('13', 0, -20), pin('14', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [{ pinA: '13', pinB: '14', normallyClosed: false }],
    },
  },
  {
    type: 'contact_nc',
    defaultTag: '-KM1',
    pins: [pin('21', 0, -20), pin('22', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [{ pinA: '21', pinB: '22', normallyClosed: true }],
    },
  },
  {
    type: 'contact_no_nc',
    defaultTag: '-KM1',
    pins: [
      pin('13', -10, -20),
      pin('14', -10, 20),
      pin('21', 10, -20),
      pin('22', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '13', pinB: '14', normallyClosed: false },
        { pinA: '21', pinB: '22', normallyClosed: true },
      ],
    },
  },
  {
    type: 'contact_changeover',
    defaultTag: '-KM1',
    pins: [pin('11', 0, -20), pin('12', -10, 20), pin('14', 10, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
  {
    type: 'contact_ton_no',
    defaultTag: '-KT1',
    pins: [pin('67', 0, -20), pin('68', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton',
      contacts: [{ pinA: '67', pinB: '68', normallyClosed: false }],
    },
  },
  {
    type: 'contact_ton_nc',
    defaultTag: '-KT1',
    pins: [pin('55', 0, -20), pin('56', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton',
      contacts: [{ pinA: '55', pinB: '56', normallyClosed: true }],
    },
  },
  {
    type: 'contact_ton_changeover',
    defaultTag: '-KT1',
    pins: [pin('15', 0, -20), pin('16', -10, 20), pin('18', 10, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton',
      contacts: [
        { pinA: '15', pinB: '16', normallyClosed: true },
        { pinA: '15', pinB: '18', normallyClosed: false },
      ],
    },
  },
  {
    type: 'contact_tof_no',
    defaultTag: '-KT1',
    pins: [pin('57', 0, -20), pin('58', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'tof',
      contacts: [{ pinA: '57', pinB: '58', normallyClosed: false }],
    },
  },
  {
    type: 'contact_tof_nc',
    defaultTag: '-KT1',
    pins: [pin('65', 0, -20), pin('66', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'tof',
      contacts: [{ pinA: '65', pinB: '66', normallyClosed: true }],
    },
  },
  {
    type: 'contact_tof_changeover',
    defaultTag: '-KT1',
    pins: [pin('15', 0, -20), pin('16', -10, 20), pin('18', 10, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'tof',
      contacts: [
        { pinA: '15', pinB: '16', normallyClosed: true },
        { pinA: '15', pinB: '18', normallyClosed: false },
      ],
    },
  },
  {
    type: 'contact_thermal_nc',
    defaultTag: '-F1',
    pins: [pin('95', 0, -20), pin('96', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'thermal',
      contacts: [{ pinA: '95', pinB: '96', normallyClosed: true }],
    },
  },
  {
    type: 'contact_thermal_no',
    defaultTag: '-F1',
    pins: [pin('97', 0, -20), pin('98', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'thermal',
      contacts: [{ pinA: '97', pinB: '98', normallyClosed: false }],
    },
  },
  {
    type: 'contact_thermal_no_nc',
    defaultTag: '-F1',
    pins: [
      pin('95', -10, -20),
      pin('96', -10, 20),
      pin('97', 10, -20),
      pin('98', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'thermal',
      contacts: [
        { pinA: '95', pinB: '96', normallyClosed: true },
        { pinA: '97', pinB: '98', normallyClosed: false },
      ],
    },
  },

  // =========================================================================
  // 8. Accionamientos (actuators)
  // =========================================================================
  {
    type: 'pushbutton_no',
    defaultTag: '-S1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'pushbutton_nc',
    defaultTag: '-S0',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'pushbutton_no_nc',
    defaultTag: '-S1',
    pins: [
      pin('1', -10, -20),
      pin('2', -10, 20),
      pin('3', 10, -20),
      pin('4', 10, 20),
    ],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '3', pinB: '4', normallyClosed: false },
      ],
    },
  },
  {
    type: 'emergency_stop_nc',
    defaultTag: '-S0',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'selector_no',
    defaultTag: '-S2',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'selector_changeover',
    defaultTag: '-S2',
    pins: [pin('1', 0, -20), pin('2', -10, 20), pin('4', 10, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '1', pinB: '4', normallyClosed: false },
      ],
    },
  },
  {
    type: 'selector_3pos',
    defaultTag: '-S2',
    pins: [pin('1', 0, -20), pin('2', -20, 20), pin('4', 20, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      threePosition: true,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false, activePosition: -1 },
        { pinA: '1', pinB: '4', normallyClosed: false, activePosition: 1 },
      ],
    },
  },
  {
    type: 'limit_switch_no',
    defaultTag: '-SQ1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'limit_switch_nc',
    defaultTag: '-SQ1',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },

  // =========================================================================
  // 9. Detectores (detectors)
  // =========================================================================
  {
    type: 'detector_inductive_no',
    defaultTag: '-B1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'detector_inductive_nc',
    defaultTag: '-B1',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'detector_capacitive_no',
    defaultTag: '-B2',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'detector_photoelectric_no',
    defaultTag: '-B3',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'pressure_switch_no',
    defaultTag: '-BP1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'pressure_switch_nc',
    defaultTag: '-BP1',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'float_switch_no',
    defaultTag: '-BL1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },

  // =========================================================================
  // 10. Bobinas y señalizaciones (coils)
  // =========================================================================
  {
    type: 'coil_contactor',
    defaultTag: '-KM1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'contactor', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_ton',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'ton', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_tof',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'tof', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'pilot_lamp',
    defaultTag: '-H1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'pilot_lamp', pinA: 'X1', pinB: 'X2' },
  },
  {
    type: 'buzzer',
    defaultTag: '-HA1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'buzzer', pinA: 'X1', pinB: 'X2' },
  },

  // =========================================================================
  // 11. Relés electrónicos (electronic_relays)
  // =========================================================================
  {
    type: 'phase_sequence_relay',
    defaultTag: '-KF1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('11', 0, 30),
      pin('12', -20, 30),
      pin('14', 20, 30),
    ],
    role: {
      kind: 'phase_relay',
      sensePins: ['L1', 'L2', 'L3'],
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
  {
    type: 'coil_flasher',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'flasher', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'impulse_relay',
    defaultTag: '-KA1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'impulse', pinA: 'A1', pinB: 'A2' },
  },

  // =========================================================================
  // 18. Cables y conexiones (wires)
  // =========================================================================
  {
    type: 'terminal_block',
    defaultTag: '-X1',
    pins: [pin('1', 0, -10), pin('2', 0, 10)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
];

const SPEC_BY_TYPE: ReadonlyMap<string, ComponentSpec> = new Map(
  MVP_COMPONENT_SPECS.map((spec) => [spec.type, spec])
);

export function getComponentSpec(type: string): ComponentSpec | undefined {
  return SPEC_BY_TYPE.get(type);
}
