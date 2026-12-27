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
    type: 'supply_1ph_n_pe',
    defaultTag: 'X0',
    pins: [pin('L', -20, 0, 'L1'), pin('N', 0, 0, 'N'), pin('PE', 20, 0, 'PE')],
    role: { kind: 'source', pinPotentials: { L: 'L1', N: 'N', PE: 'PE' } },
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
    type: 'supply_3ph_n',
    defaultTag: 'X0',
    pins: [
      pin('L1', -20, 0),
      pin('L2', 0, 0),
      pin('L3', 20, 0),
      pin('N', 40, 0),
    ],
    role: {
      kind: 'source',
      pinPotentials: { L1: 'L1', L2: 'L2', L3: 'L3', N: 'N' },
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
  {
    type: 'supply_pe_ground',
    defaultTag: 'PE',
    pins: [pin('1', 0, 0, 'PE')],
    role: { kind: 'source', pinPotentials: { '1': 'PE' } },
  },
  {
    type: 'transformer_1ph',
    defaultTag: '-T1',
    pins: [
      pin('1', -10, -20),
      pin('2', 10, -20),
      pin('3', -10, 20),
      pin('4', 10, 20),
    ],
    role: {
      kind: 'power_converter',
      converterKind: 'transformer_1ph',
      inputPins: ['1', '2'],
      outputPotentials: { '3': 'L1', '4': 'N' },
    },
  },
  {
    type: 'transformer_3ph',
    defaultTag: '-T1',
    pins: [
      pin('1', -20, -20, 'L1'),
      pin('2', 0, -20, 'L2'),
      pin('3', 20, -20, 'L3'),
      pin('4', -20, 20, 'U'),
      pin('5', 0, 20, 'V'),
      pin('6', 20, 20, 'W'),
    ],
    role: {
      kind: 'power_converter',
      converterKind: 'transformer_3ph',
      inputPins: ['1', '2', '3'],
      outputPotentials: { '4': 'L1', '5': 'L2', '6': 'L3' },
    },
  },
  {
    type: 'diode',
    defaultTag: '-V1',
    pins: [pin('A', 0, -20), pin('K', 0, 20)],
    role: { kind: 'diode', anodePin: 'A', cathodePin: 'K' },
  },
  {
    type: 'rectifier_bridge',
    defaultTag: '-G1',
    pins: [
      pin('AC1', -10, -20, '~'),
      pin('AC2', 10, -20, '~'),
      pin('+', -10, 20, '+'),
      pin('-', 10, 20, '-'),
    ],
    role: {
      kind: 'power_converter',
      converterKind: 'rectifier_bridge',
      inputPins: ['AC1', 'AC2'],
      outputPotentials: { '+': 'DC_POS', '-': 'DC_NEG' },
    },
  },
  {
    type: 'psu_ac_dc_1ph',
    defaultTag: '-G1',
    pins: [
      pin('L', -10, -20),
      pin('N', 10, -20),
      pin('PE', 30, -20),
      pin('+', -10, 20),
      pin('-', 10, 20),
    ],
    role: {
      kind: 'power_converter',
      converterKind: 'psu_1ph',
      inputPins: ['L', 'N'],
      outputPotentials: { '+': 'DC_POS', '-': 'DC_NEG' },
    },
  },
  {
    type: 'psu_ac_dc_3ph',
    defaultTag: '-G1',
    pins: [
      pin('L1', -20, -20),
      pin('L2', 0, -20),
      pin('L3', 20, -20),
      pin('PE', 40, -20),
      pin('+', -10, 20),
      pin('-', 10, 20),
    ],
    role: {
      kind: 'power_converter',
      converterKind: 'psu_3ph',
      inputPins: ['L1', 'L2', 'L3'],
      outputPotentials: { '+': 'DC_POS', '-': 'DC_NEG' },
    },
  },
  {
    type: 'battery_dc',
    defaultTag: '-G1',
    pins: [pin('+', 0, -20, '+'), pin('-', 0, 20, '-')],
    role: { kind: 'source', pinPotentials: { '+': 'DC_POS', '-': 'DC_NEG' } },
  },
  {
    type: 'socket_outlet_1ph',
    defaultTag: '-X1',
    pins: [pin('1', -20, -20, 'L'), pin('2', 0, -20, 'N'), pin('PE', 20, -20, 'PE')],
    role: {
      kind: 'indicator',
      indicatorKind: 'socket_outlet',
      pinA: '1',
      pinB: '2',
      pinC: 'PE',
    },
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
    type: 'fuse_1p_n',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'fuse',
      manualSwitch: false,
      poles: POLE_2,
      independentPoles: true,
    },
  },
  {
    type: 'fuse_2p',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'fuse',
      manualSwitch: false,
      poles: POLE_2,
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
    type: 'fuse_3p_n',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'protection',
      protectionType: 'fuse',
      manualSwitch: false,
      poles: POLE_4,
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
    type: 'fuse_disconnector_1p_n',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'fuse_disconnector',
      manualSwitch: true,
      poles: POLE_2,
      independentPoles: true,
    },
  },
  {
    type: 'fuse_disconnector_2p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'protection',
      protectionType: 'fuse_disconnector',
      manualSwitch: true,
      poles: POLE_2,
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
  {
    type: 'fuse_disconnector_3p_n',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'protection',
      protectionType: 'fuse_disconnector',
      manualSwitch: true,
      poles: POLE_4,
      independentPoles: true,
    },
  },

  // =========================================================================
  // 3. Automáticos, disyuntores (breakers)
  // =========================================================================
  {
    type: 'mcb_1p',
    defaultTag: '-F1',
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
    defaultTag: '-F1',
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
    defaultTag: '-F1',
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
    defaultTag: '-F1',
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
    defaultTag: '-F1',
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
    type: 'thermal_relay_3p',
    defaultTag: '-F1',
    pins: verticalPoles(POLE_3, X_3),
    role: {
      kind: 'thermal_relay',
      poles: POLE_3,
    },
  },
  {
    type: 'motor_breaker_1p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_1, X_1, 30),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_1,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'motor_breaker_1p_n',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2, 30),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_2,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'motor_breaker_2p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_2, X_2, 30),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_2,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'motor_breaker_3p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_3, X_3, 30),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_3,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'motor_breaker_4p',
    defaultTag: '-Q1',
    pins: verticalPoles(POLE_4, X_4, 30),
    role: {
      kind: 'protection',
      protectionType: 'motor_breaker',
      manualSwitch: true,
      poles: POLE_4,
      drivesThermalContacts: true,
    },
  },
  {
    type: 'spd_1p_n',
    defaultTag: '-FA1',
    pins: [pin('1', 0, -20, 'L'), pin('3', 20, -20, 'N'), pin('PE', 10, 20, 'PE')],
    role: {
      kind: 'surge_protector',
      linePins: ['1', '3'],
      pePin: 'PE',
    },
  },
  {
    type: 'spd_3p_n',
    defaultTag: '-FA1',
    pins: [
      pin('1', -20, -20, 'L1'),
      pin('3', 0, -20, 'L2'),
      pin('5', 20, -20, 'L3'),
      pin('7', 40, -20, 'N'),
      pin('PE', 10, 20, 'PE'),
    ],
    role: {
      kind: 'surge_protector',
      linePins: ['1', '3', '5', '7'],
      pePin: 'PE',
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
    type: 'contactor_2p',
    defaultTag: '-KM1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
      ],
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
    type: 'contactor_3p_arc',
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
    type: 'switch_rotary_1p',
    defaultTag: '-QS1',
    pins: verticalPoles(POLE_1, X_1),
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: false }],
    },
  },
  {
    type: 'switch_rotary_2p',
    defaultTag: '-QS1',
    pins: verticalPoles(POLE_2, X_2),
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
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
  {
    type: 'switch_rotary_4p',
    defaultTag: '-QS1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false },
        { pinA: '3', pinB: '4', normallyClosed: false },
        { pinA: '5', pinB: '6', normallyClosed: false },
        { pinA: '7', pinB: '8', normallyClosed: false },
      ],
    },
  },
  {
    type: 'mechanical_interlock',
    defaultTag: '-KM1,-KM2',
    pins: [],
    role: { kind: 'mechanical_interlock' },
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
  {
    type: 'motor_1ph_cap',
    defaultTag: '-M1',
    pins: [
      pin('U1', -10, -30),
      pin('U2', 10, -30),
      pin('Z1', -10, 30),
      pin('Z2', 10, 30),
      pin('PE', 30, -30),
    ],
    role: { kind: 'motor', motorKind: '1ph_cap' },
  },
  {
    type: 'motor_3ph_steinmetz',
    defaultTag: '-M1',
    pins: [
      pin('U1', -20, -30),
      pin('V1', 0, -30),
      pin('W1', 20, -30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_steinmetz' },
  },
  {
    type: 'motor_3ph_dahlander',
    defaultTag: '-M1',
    pins: [
      pin('1U', -20, -30),
      pin('1V', 0, -30),
      pin('1W', 20, -30),
      pin('2U', -20, 30),
      pin('2V', 0, 30),
      pin('2W', 20, 30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_dahlander' },
  },
  {
    type: 'motor_3ph_2speed',
    defaultTag: '-M1',
    pins: [
      pin('1U', -20, -30),
      pin('1V', 0, -30),
      pin('1W', 20, -30),
      pin('2U', -20, 30),
      pin('2V', 0, 30),
      pin('2W', 20, 30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_2speed' },
  },
  {
    type: 'motor_3ph_wound_rotor',
    defaultTag: '-M1',
    pins: [
      pin('U1', -20, -30),
      pin('V1', 0, -30),
      pin('W1', 20, -30),
      pin('K', -20, 30),
      pin('L', 0, 30),
      pin('M', 20, 30),
      pin('PE', 40, -30),
    ],
    role: { kind: 'motor', motorKind: '3ph_wound_rotor' },
  },
  {
    type: 'motor_dc_pm',
    defaultTag: '-M1',
    pins: [pin('A1', -20, 0), pin('A2', 20, 0), pin('PE', 0, 20)],
    role: { kind: 'motor', motorKind: 'dc_pm' },
  },
  {
    type: 'motor_dc_shunt',
    defaultTag: '-M1',
    pins: [
      pin('A1', -20, 0),
      pin('A2', 20, 0),
      pin('F1', -20, -20),
      pin('F2', 20, -20),
      pin('PE', 0, 20),
    ],
    role: { kind: 'motor', motorKind: 'dc_shunt' },
  },
  {
    type: 'motor_stepper_unipolar',
    defaultTag: '-M1',
    pins: [
      pin('COM', 0, -30),
      pin('COM2', 20, -30, 'C2'),
      pin('A', -30, 30),
      pin('B', -10, 30),
      pin('C', 10, 30),
      pin('D', 30, 30),
    ],
    role: { kind: 'motor', motorKind: 'stepper_unipolar' },
  },
  {
    type: 'motor_stepper_bipolar',
    defaultTag: '-M1',
    pins: [
      pin('A+', -30, 30),
      pin('A-', -10, 30),
      pin('B+', 10, 30),
      pin('B-', 30, 30),
    ],
    role: { kind: 'motor', motorKind: 'stepper_bipolar' },
  },
  {
    type: 'motor_brake',
    defaultTag: '-Fr1',
    pins: [pin('U1', -20, -20), pin('V1', 0, -20), pin('PE', 20, -20)],
    role: { kind: 'motor', motorKind: 'brake' },
  },
  {
    type: 'linear_actuator',
    defaultTag: '-M1',
    pins: [pin('1', -10, -20, '+'), pin('2', 10, -20, '-'), pin('PE', 30, -20, 'PE')],
    role: { kind: 'motor', motorKind: 'linear_actuator' },
  },

  // =========================================================================
  // 6. Potencia (power_blocks)
  // =========================================================================
  {
    type: 'resistor_1p',
    defaultTag: '-R1',
    pins: verticalPoles(POLE_1, X_1),
    role: { kind: 'passthrough', pairs: POLE_1 },
  },
  {
    type: 'resistor_3p',
    defaultTag: '-R1',
    pins: verticalPoles(POLE_3, X_3),
    role: { kind: 'passthrough', pairs: POLE_3 },
  },
  {
    type: 'capacitor_bank_3p',
    defaultTag: '-C1',
    pins: [pin('1', -20, -20, 'L1'), pin('2', 0, -20, 'L2'), pin('3', 20, -20, 'L3')],
    role: {
      kind: 'indicator',
      indicatorKind: 'capacitor_bank',
      pinA: '1',
      pinB: '2',
      pinC: '3',
    },
  },
  {
    type: 'autotransformer_3p',
    defaultTag: '-T1',
    pins: [
      pin('1', -20, -20),
      pin('4', 0, -20),
      pin('7', 20, -20),
      pin('2', -20, 0),
      pin('5', 0, 0),
      pin('8', 20, 0),
      pin('3', -20, 20),
      pin('6', 0, 20),
      pin('9', 20, 20),
    ],
    role: {
      kind: 'passthrough',
      pairs: [
        ['1', '2'],
        ['2', '3'],
        ['4', '5'],
        ['5', '6'],
        ['7', '8'],
        ['8', '9'],
      ],
    },
  },
  {
    type: 'soft_starter_power_3p',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('PE', 40, -30),
      pin('T1', -20, 30),
      pin('T2', 0, 30),
      pin('T3', 20, 30),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'soft_starter_power',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['T1', 'T2', 'T3'],
    },
  },
  {
    type: 'soft_starter_ctrl_1d',
    defaultTag: '-U1',
    pins: [pin('IN', -30, -20), pin('A1', -10, -20), pin('A2', 10, -20)],
    role: {
      kind: 'power_drive',
      driveKind: 'drive_ctrl_1d',
      fwdPin: 'A1',
      comPin: 'A2',
    },
  },
  {
    type: 'soft_starter_ctrl_2d',
    defaultTag: '-U1',
    pins: [
      pin('A1', -40, -20),
      pin('FWD', -20, -20, 'I1'),
      pin('REV', 0, -20, 'I2'),
      pin('COM', 20, -20, 'A2'),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'drive_ctrl_2d',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
    },
  },
  {
    type: 'vfd_power_1ph',
    defaultTag: '-U1',
    pins: [
      pin('L', -10, -30),
      pin('N', 10, -30),
      pin('PE', 30, -30),
      pin('U', -20, 30),
      pin('V', 0, 30),
      pin('W', 20, 30),
      pin('PE2', 40, 30, 'PE'),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'vfd_power_1ph',
      inputPins: ['L', 'N'],
      outputPins: ['U', 'V', 'W'],
    },
  },
  {
    type: 'vfd_power_3ph',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('PE', 40, -30),
      pin('U', -20, 30),
      pin('V', 0, 30),
      pin('W', 20, 30),
      pin('PE2', 40, 30, 'PE'),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'vfd_power_3ph',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['U', 'V', 'W'],
    },
  },
  {
    type: 'vfd_ctrl_ac',
    defaultTag: '-U1',
    pins: [
      pin('RA', -60, -20),
      pin('RC', -40, -20),
      pin('FWD', -20, -20, 'I1'),
      pin('REV', 0, -20, 'I2'),
      pin('COM', 20, -20, '+'),
      pin('I3', 40, -20),
      pin('I4', 60, -20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'drive_ctrl_2d',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
    },
  },
  {
    type: 'dc_drive_1ph_2w',
    defaultTag: '-U1',
    pins: [
      pin('L', -10, -30),
      pin('N', 10, -30),
      pin('PE', 30, -30),
      pin('M1', -10, 30, '+'),
      pin('M2', 10, 30, '-'),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'dc_drive_1ph_2w',
      inputPins: ['L', 'N'],
      outputPins: ['M1', 'M2'],
    },
  },
  {
    type: 'dc_drive_1ph_4w',
    defaultTag: '-U1',
    pins: [
      pin('L', -10, -30),
      pin('N', 10, -30),
      pin('PE', 30, -30),
      pin('M1', -30, 30),
      pin('M2', -10, 30),
      pin('F1', 10, 30),
      pin('F2', 30, 30),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'dc_drive_1ph_4w',
      inputPins: ['L', 'N'],
      outputPins: ['M1', 'M2'],
      fieldPins: ['F1', 'F2'],
    },
  },
  {
    type: 'dc_drive_3ph_2w',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('PE', 40, -30),
      pin('M1', -10, 30, '+'),
      pin('M2', 10, 30, '-'),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'dc_drive_3ph_2w',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['M1', 'M2'],
    },
  },
  {
    type: 'dc_drive_3ph_4w',
    defaultTag: '-U1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('PE', 40, -30),
      pin('M1', -30, 30),
      pin('M2', -10, 30),
      pin('F1', 10, 30),
      pin('F2', 30, 30),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'dc_drive_3ph_4w',
      inputPins: ['L1', 'L2', 'L3'],
      outputPins: ['M1', 'M2'],
      fieldPins: ['F1', 'F2'],
    },
  },
  {
    type: 'dc_drive_ctrl',
    defaultTag: '-U1',
    pins: [
      pin('RA', -60, -20),
      pin('RC', -40, -20),
      pin('FWD', -20, -20, 'IN'),
      pin('REV', 0, -20, 'V+'),
      pin('COM', 20, -20, '+'),
      pin('AI', 40, -20),
      pin('0V', 60, -20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'drive_ctrl_2d',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
    },
  },
  {
    type: 'stepper_driver_basic',
    defaultTag: '-U1',
    pins: [
      pin('FWD', -20, -20, 'I1'),
      pin('REV', 0, -20, 'I2'),
      pin('COM', 20, -20, 'I3'),
      pin('I4', 40, -20, 'I4'),
      pin('A', -30, 20),
      pin('B', -10, 20),
      pin('C', 10, 20),
      pin('D', 30, 20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'stepper_ctrl_basic',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
      outputPins: ['A', 'B', 'C', 'D'],
    },
  },
  {
    type: 'stepper_driver_2clk',
    defaultTag: '-U1',
    pins: [
      pin('FWD', -20, -20, 'CW'),
      pin('REV', 0, -20, 'CCW'),
      pin('COM', 20, -20, 'C'),
      pin('I4', 40, -20, 'I4'),
      pin('A', -30, 20),
      pin('B', -10, 20),
      pin('C', 10, 20),
      pin('D', 30, 20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'stepper_ctrl_2clk',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
      outputPins: ['A', 'B', 'C', 'D'],
    },
  },
  {
    type: 'stepper_driver_clk_dir',
    defaultTag: '-U1',
    pins: [
      pin('FWD', -20, -20, 'CLK'),
      pin('REV', 0, -20, 'DIR'),
      pin('COM', 20, -20, 'C'),
      pin('A', -30, 20),
      pin('B', -10, 20),
      pin('C', 10, 20),
      pin('D', 30, 20),
    ],
    role: {
      kind: 'power_drive',
      driveKind: 'stepper_ctrl_clk_dir',
      fwdPin: 'FWD',
      revPin: 'REV',
      comPin: 'COM',
      outputPins: ['A', 'B', 'C', 'D'],
    },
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
      pin('21', -10, -20),
      pin('22', -10, 20),
      pin('13', 10, -20),
      pin('14', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'coil',
      contacts: [
        { pinA: '21', pinB: '22', normallyClosed: true },
        { pinA: '13', pinB: '14', normallyClosed: false },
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
    type: 'contact_ton_no_nc',
    defaultTag: '-KT1',
    pins: [
      pin('55', -10, -20),
      pin('56', -10, 20),
      pin('67', 10, -20),
      pin('68', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'ton',
      contacts: [
        { pinA: '55', pinB: '56', normallyClosed: true },
        { pinA: '67', pinB: '68', normallyClosed: false },
      ],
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
    type: 'contact_tof_no_nc',
    defaultTag: '-KT1',
    pins: [
      pin('65', -10, -20),
      pin('66', -10, 20),
      pin('57', 10, -20),
      pin('58', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'tof',
      contacts: [
        { pinA: '65', pinB: '66', normallyClosed: true },
        { pinA: '57', pinB: '58', normallyClosed: false },
      ],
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
    type: 'contact_ton_tof_no',
    defaultTag: '-KT1',
    pins: [pin('67', 0, -20), pin('68', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton_tof',
      contacts: [{ pinA: '67', pinB: '68', normallyClosed: false }],
    },
  },
  {
    type: 'contact_ton_tof_nc',
    defaultTag: '-KT1',
    pins: [pin('55', 0, -20), pin('56', 0, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton_tof',
      contacts: [{ pinA: '55', pinB: '56', normallyClosed: true }],
    },
  },
  {
    type: 'contact_ton_tof_no_nc',
    defaultTag: '-KT1',
    pins: [
      pin('55', -10, -20),
      pin('56', -10, 20),
      pin('67', 10, -20),
      pin('68', 10, 20),
    ],
    role: {
      kind: 'slave_contact',
      driver: 'ton_tof',
      contacts: [
        { pinA: '55', pinB: '56', normallyClosed: true },
        { pinA: '67', pinB: '68', normallyClosed: false },
      ],
    },
  },
  {
    type: 'contact_ton_tof_changeover',
    defaultTag: '-KT1',
    pins: [pin('15', 0, -20), pin('16', -10, 20), pin('18', 10, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'ton_tof',
      contacts: [
        { pinA: '15', pinB: '16', normallyClosed: true },
        { pinA: '15', pinB: '18', normallyClosed: false },
      ],
    },
  },

  // =========================================================================
  // 8. Accionamientos (actuators)
  // =========================================================================
  {
    type: 'pushbutton_pad',
    defaultTag: '-S1',
    pins: [],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [],
    },
  },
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
    type: 'pushbutton_changeover',
    defaultTag: '-S1',
    pins: [pin('1', 0, -20), pin('2', -10, 20), pin('4', 10, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '1', pinB: '4', normallyClosed: false },
      ],
    },
  },
  {
    type: 'emergency_stop_no',
    defaultTag: '-S0',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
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
    type: 'emergency_stop_no_nc',
    defaultTag: '-S0',
    pins: [
      pin('1', -10, -20),
      pin('2', -10, 20),
      pin('3', 10, -20),
      pin('4', 10, 20),
    ],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '3', pinB: '4', normallyClosed: false },
      ],
    },
  },
  {
    type: 'emergency_stop_changeover',
    defaultTag: '-S0',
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
    type: 'selector_nc',
    defaultTag: '-S2',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'selector_no_nc',
    defaultTag: '-S2',
    pins: [
      pin('1', -10, -20),
      pin('2', -10, 20),
      pin('3', 10, -20),
      pin('4', 10, 20),
    ],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '3', pinB: '4', normallyClosed: false },
      ],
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
      threePositionMode: 'center_off',
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false, activePosition: -1 },
        { pinA: '1', pinB: '4', normallyClosed: false, activePosition: 1 },
      ],
    },
  },
  {
    type: 'selector_3way',
    defaultTag: '-S2',
    pins: [pin('1', 0, -20), pin('2', -20, 20), pin('3', 0, 20), pin('4', 20, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      threePosition: true,
      threePositionMode: 'all_active',
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: false, activePosition: -1 },
        { pinA: '1', pinB: '3', normallyClosed: false, activePosition: 0 },
        { pinA: '1', pinB: '4', normallyClosed: false, activePosition: 1 },
      ],
    },
  },
  {
    type: 'crossover_switch',
    defaultTag: '-S2',
    pins: [
      pin('1', -10, -20),
      pin('3', 10, -20),
      pin('2', -10, 20),
      pin('4', 10, 20),
    ],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '3', pinB: '4', normallyClosed: true },
        { pinA: '1', pinB: '4', normallyClosed: false },
        { pinA: '3', pinB: '2', normallyClosed: false },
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
  {
    type: 'limit_switch_no_nc',
    defaultTag: '-SQ1',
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
    type: 'limit_switch_changeover',
    defaultTag: '-SQ1',
    pins: [pin('1', 0, -20), pin('2', -10, 20), pin('4', 10, 20)],
    role: {
      kind: 'manual_switch',
      momentary: true,
      contacts: [
        { pinA: '1', pinB: '2', normallyClosed: true },
        { pinA: '1', pinB: '4', normallyClosed: false },
      ],
    },
  },
  // Thermal overload auxiliary contacts (placed at end of Acc matching CADe_SIMU)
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
  {
    type: 'contact_thermal_changeover',
    defaultTag: '-F1',
    pins: [pin('95', 0, -20), pin('96', -10, 20), pin('98', 10, 20)],
    role: {
      kind: 'slave_contact',
      driver: 'thermal',
      contacts: [
        { pinA: '95', pinB: '96', normallyClosed: true },
        { pinA: '95', pinB: '98', normallyClosed: false },
      ],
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
    type: 'detector_capacitive_nc',
    defaultTag: '-B2',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'detector_magnetic_no',
    defaultTag: '-B1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'detector_magnetic_nc',
    defaultTag: '-B1',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'photo_barrier',
    defaultTag: '-B3',
    pins: [
      pin('+', -10, -20, '1'),
      pin('-', 10, -20, '2'),
      pin('3', -20, 20, '3'),
      pin('S', 0, 20, '4'),
      pin('5', 20, 20, '5'),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'photo_barrier_3w',
      pinA: '+',
      pinB: '-',
      contacts: [
        { pinA: '+', pinB: 'S', normallyClosed: false },
        { pinA: '3', pinB: 'S', normallyClosed: false },
        { pinA: '3', pinB: '5', normallyClosed: true },
      ],
    },
  },
  {
    type: 'photo_emitter',
    defaultTag: '-B3',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'indicator',
      indicatorKind: 'photo_emitter',
      pinA: '1',
      pinB: '2',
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
    type: 'detector_photoelectric_nc',
    defaultTag: '-B3',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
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
    type: 'vacuum_switch_no',
    defaultTag: '-BV1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'vacuum_switch_nc',
    defaultTag: '-BV1',
    pins: [pin('1', 0, -20), pin('2', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: true }],
    },
  },
  {
    type: 'thermostat_no',
    defaultTag: '-BT1',
    pins: [pin('3', 0, -20), pin('4', 0, 20)],
    role: {
      kind: 'manual_switch',
      momentary: false,
      contacts: [{ pinA: '3', pinB: '4', normallyClosed: false }],
    },
  },
  {
    type: 'thermostat_nc',
    defaultTag: '-BT1',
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
    type: 'coil_latching',
    defaultTag: '-KA1',
    pins: [pin('A1', -10, -20, 'S'), pin('A3', 10, -20, 'R'), pin('A2', 0, 20)],
    role: {
      kind: 'coil',
      coilKind: 'latching',
      pinA: 'A1',
      pinB: 'A2',
      resetPin: 'A3',
    },
  },
  {
    type: 'impulse_relay',
    defaultTag: '-KA1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'impulse', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_solenoid',
    defaultTag: '-Y1',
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
    type: 'coil_ton_tof',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'ton_tof', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_flasher',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'flasher', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_pulse_generator',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'pulse_gen', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_time_switch',
    defaultTag: '-KT1',
    pins: [pin('A1', 0, -20), pin('A2', 0, 20)],
    role: { kind: 'coil', coilKind: 'time_switch', pinA: 'A1', pinB: 'A2' },
  },
  {
    type: 'coil_pulse_counter',
    defaultTag: '-KC1',
    pins: [
      pin('A1', 0, -20),
      pin('C', 20, -20),
      pin('D', 40, -20),
      pin('R', 60, -20),
      pin('A2', 0, 20),
    ],
    role: {
      kind: 'coil',
      coilKind: 'pulse_counter',
      pinA: 'A1',
      pinB: 'A2',
      countUpPin: 'C',
      countDownPin: 'D',
      resetPin: 'R',
    },
  },
  {
    type: 'pilot_lamp',
    defaultTag: '-H1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'pilot_lamp', pinA: 'X1', pinB: 'X2' },
  },
  {
    type: 'pilot_lamp_flasher',
    defaultTag: '-H1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: {
      kind: 'indicator',
      indicatorKind: 'pilot_lamp_flasher',
      pinA: 'X1',
      pinB: 'X2',
    },
  },
  {
    type: 'bell',
    defaultTag: '-HA1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'bell', pinA: 'X1', pinB: 'X2' },
  },
  {
    type: 'buzzer',
    defaultTag: '-HA1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'buzzer', pinA: 'X1', pinB: 'X2' },
  },
  {
    type: 'siren',
    defaultTag: '-HA1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'siren', pinA: 'X1', pinB: 'X2' },
  },
  {
    type: 'horn',
    defaultTag: '-HA1',
    pins: [pin('X1', 0, -20), pin('X2', 0, 20)],
    role: { kind: 'indicator', indicatorKind: 'horn', pinA: 'X1', pinB: 'X2' },
  },

  // =========================================================================
  // 11. Relés electrónicos (electronic_relays)
  // =========================================================================
  {
    type: 'ssr_dc_1p',
    defaultTag: '-KA1',
    pins: [
      pin('A1', -10, -20, '+'),
      pin('A2', 10, -20, '-'),
      pin('1', -10, 20),
      pin('2', 10, 20),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'ssr_dc',
      pinA: 'A1',
      pinB: 'A2',
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: false }],
    },
  },
  {
    type: 'ssr_ac_1p',
    defaultTag: '-KA1',
    pins: [
      pin('A1', -10, -20),
      pin('A2', 10, -20),
      pin('1', -10, 20),
      pin('2', 10, 20),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'ssr_ac',
      pinA: 'A1',
      pinB: 'A2',
      contacts: [{ pinA: '1', pinB: '2', normallyClosed: false }],
    },
  },
  {
    type: 'ssr_contactor_3p',
    defaultTag: '-KM1',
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
      kind: 'electronic_relay',
      relayKind: 'ssr_3p',
      pinA: 'A1',
      pinB: 'A2',
      contacts: [
        { pinA: 'L1', pinB: 'T1', normallyClosed: false },
        { pinA: 'L2', pinB: 'T2', normallyClosed: false },
        { pinA: 'L3', pinB: 'T3', normallyClosed: false },
      ],
    },
  },
  {
    type: 'ssr_reversing_3p',
    defaultTag: '-KM1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('T1', -20, 30),
      pin('T2', 0, 30),
      pin('T3', 20, 30),
      pin('FWD', -40, -20),
      pin('REV', -40, 0),
      pin('COM', -40, 20),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'ssr_rev_3p',
      pinA: 'FWD',
      pinB: 'COM',
      revPin: 'REV',
      contacts: [
        { pinA: 'L1', pinB: 'T1', normallyClosed: false },
        { pinA: 'L2', pinB: 'T2', normallyClosed: false },
        { pinA: 'L3', pinB: 'T3', normallyClosed: false },
      ],
    },
  },
  {
    type: 'phase_loss_relay_n',
    defaultTag: '-KF1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('N', 40, -30),
      pin('11', 0, 30),
      pin('12', -20, 30),
      pin('14', 20, 30),
    ],
    role: {
      kind: 'phase_relay',
      checkMode: 'loss_only',
      sensePins: ['L1', 'L2', 'L3'],
      neutralPin: 'N',
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
  {
    type: 'phase_loss_relay',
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
      checkMode: 'loss_only',
      sensePins: ['L1', 'L2', 'L3'],
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
  {
    type: 'phase_sequence_relay_n',
    defaultTag: '-KF1',
    pins: [
      pin('L1', -20, -30),
      pin('L2', 0, -30),
      pin('L3', 20, -30),
      pin('N', 40, -30),
      pin('11', 0, 30),
      pin('12', -20, 30),
      pin('14', 20, 30),
    ],
    role: {
      kind: 'phase_relay',
      checkMode: 'sequence',
      sensePins: ['L1', 'L2', 'L3'],
      neutralPin: 'N',
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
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
      checkMode: 'sequence',
      sensePins: ['L1', 'L2', 'L3'],
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },
  {
    type: 'overvoltage_protector_2p',
    defaultTag: '-QU1',
    pins: [
      ...verticalPoles(POLE_2, X_2),
      pin('A1', 40, -20),
      pin('A2', 40, 20),
    ],
    role: {
      kind: 'protection',
      protectionType: 'overvoltage',
      manualSwitch: true,
      poles: POLE_2,
    },
  },
  {
    type: 'overvoltage_protector_4p',
    defaultTag: '-QU1',
    pins: verticalPoles(POLE_4, X_4),
    role: {
      kind: 'protection',
      protectionType: 'overvoltage',
      manualSwitch: true,
      poles: POLE_4,
    },
  },
  {
    type: 'relay_spst',
    defaultTag: '-KA1',
    pins: [
      pin('A1', -20, -20),
      pin('A2', -20, 20),
      pin('13', 10, -20),
      pin('14', 10, 20),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'integrated_spst',
      pinA: 'A1',
      pinB: 'A2',
      contacts: [{ pinA: '13', pinB: '14', normallyClosed: false }],
    },
  },
  {
    type: 'relay_spdt',
    defaultTag: '-KA1',
    pins: [
      pin('A1', -20, -20),
      pin('A2', -20, 20),
      pin('11', 10, -20),
      pin('12', 0, 20),
      pin('14', 20, 20),
    ],
    role: {
      kind: 'electronic_relay',
      relayKind: 'integrated_spdt',
      pinA: 'A1',
      pinB: 'A2',
      contacts: [
        { pinA: '11', pinB: '12', normallyClosed: true },
        { pinA: '11', pinB: '14', normallyClosed: false },
      ],
    },
  },

  // =========================================================================
  // 18. Cables y conexiones (wires)
  // =========================================================================
  {
    type: 'cable_hose',
    defaultTag: '-W1',
    pins: [pin('1', -20, 0), pin('2', 20, 0)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
  {
    type: 'cable_hose_left',
    defaultTag: '-W1',
    pins: [pin('1', -10, 10), pin('2', 10, 0)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
  {
    type: 'cable_hose_right',
    defaultTag: '-W1',
    pins: [pin('1', 10, 10), pin('2', -10, 0)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
  {
    type: 'terminal_block_square',
    defaultTag: '-X1',
    pins: [pin('1', 0, -10), pin('2', 0, 10)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
  {
    type: 'terminal_block',
    defaultTag: '-X1',
    pins: [pin('1', 0, -10), pin('2', 0, 10)],
    role: { kind: 'passthrough', pairs: [['1', '2']] },
  },
  {
    type: 'terminal_strip_2p',
    defaultTag: '-X1',
    pins: verticalPoles(POLE_2, X_2, 10),
    role: { kind: 'passthrough', pairs: POLE_2 },
  },
  {
    type: 'terminal_strip_3p',
    defaultTag: '-X1',
    pins: verticalPoles(POLE_3, X_3, 10),
    role: { kind: 'passthrough', pairs: POLE_3 },
  },
  {
    type: 'terminal_strip_4p',
    defaultTag: '-X1',
    pins: verticalPoles(POLE_4, X_4, 10),
    role: { kind: 'passthrough', pairs: POLE_4 },
  },
  {
    type: 'net_link_out',
    defaultTag: '-X10',
    pins: [pin('1', -10, 0)],
    role: { kind: 'net_link', direction: 'out', pin: '1' },
  },
  {
    type: 'net_link_in',
    defaultTag: '-X10',
    pins: [pin('1', 10, 0)],
    role: { kind: 'net_link', direction: 'in', pin: '1' },
  },
];

const SPEC_BY_TYPE: ReadonlyMap<string, ComponentSpec> = new Map(
  MVP_COMPONENT_SPECS.map((spec) => [spec.type, spec])
);

export function getComponentSpec(type: string): ComponentSpec | undefined {
  return SPEC_BY_TYPE.get(type);
}

/**
 * Returns the pole indices that have a fusible element (excluding solid neutral
 * links on 1P+N and 3P+N fuses).
 */
export function getFusiblePoleIndices(spec: ComponentSpec): readonly number[] {
  if (spec.role.kind !== 'protection') {
    return [];
  }
  const poleCount = spec.role.poles.length;
  const hasNeutralLink =
    spec.type === 'fuse_1p_n' ||
    spec.type === 'fuse_3p_n' ||
    spec.type === 'fuse_disconnector_1p_n' ||
    spec.type === 'fuse_disconnector_3p_n';
  const fusibleCount = hasNeutralLink ? Math.max(1, poleCount - 1) : poleCount;
  const indices: number[] = [];
  for (let i = 0; i < fusibleCount; i++) {
    indices.push(i);
  }
  return indices;
}
