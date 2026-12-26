import type { Rotation } from '../model/types';

/** CADe_SIMU native integer grid step (3 logical units = 1 grid cell). */
export const CAD_GRID_STEP = 3;

export interface CadStepPoint {
  readonly sx: number;
  readonly sy: number;
}

export interface CadSymbolDescriptor {
  readonly cadTypeCode: number;
  readonly neoType: string;
  /** Local CADe_SIMU bounding box [bx1, by1, bx2, by2] at orientation 0. */
  readonly bbox: readonly [number, number, number, number];
  /**
   * Offset in NeoCADe grid units from CADe_SIMU's anchor `(x_cad/3*10, y_cad/3*10)`
   * to NeoCADe's `ComponentInstance.position` at rotation 0, mirrorX false.
   */
  readonly anchorOffset: { readonly dx: number; readonly dy: number };
  /**
   * Exact CADe_SIMU terminal coordinates in grid steps (`x_cad / 3`, `y_cad / 3`)
   * relative to the CADe_SIMU anchor at orientation 0, keyed by NeoCADe pin ID.
   */
  readonly cadPinsInSteps: Readonly<Record<string, CadStepPoint>>;
  /** Default pin label list written into the `#`-delimited header on export. */
  readonly defaultPinLabels: readonly string[];
  /** Number of visible pin flags (1s) in tokens 2..9 on export. */
  readonly visiblePinCount: number;
  /** Whether this CADe_SIMU code is the canonical export target for `neoType`. */
  readonly canonicalExport?: boolean;
}

const VERTICAL_1P_4: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 4 },
};
const VERTICAL_2P_4: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 4 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 4 },
};
const VERTICAL_3P_4: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 4 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 4 },
  '5': { sx: 4, sy: 0 },
  '6': { sx: 4, sy: 4 },
};
const VERTICAL_4P_4: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 4 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 4 },
  '5': { sx: 4, sy: 0 },
  '6': { sx: 4, sy: 4 },
  '7': { sx: 6, sy: 0 },
  '8': { sx: 6, sy: 4 },
};

const VERTICAL_1P_7: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 7 },
};
const VERTICAL_2P_7: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 7 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 7 },
};
const VERTICAL_3P_7: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 7 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 7 },
  '5': { sx: 4, sy: 0 },
  '6': { sx: 4, sy: 7 },
};
const VERTICAL_4P_7: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 7 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 7 },
  '5': { sx: 4, sy: 0 },
  '6': { sx: 4, sy: 7 },
  '7': { sx: 6, sy: 0 },
  '8': { sx: 6, sy: 7 },
};

const VERTICAL_4P_6: Readonly<Record<string, CadStepPoint>> = {
  '1': { sx: 0, sy: 0 },
  '2': { sx: 0, sy: 6 },
  '3': { sx: 2, sy: 0 },
  '4': { sx: 2, sy: 6 },
  '5': { sx: 4, sy: 0 },
  '6': { sx: 4, sy: 6 },
  '7': { sx: 6, sy: 0 },
  '8': { sx: 6, sy: 6 },
};

function contact2(pinA: string, pinB: string): Readonly<Record<string, CadStepPoint>> {
  return {
    [pinA]: { sx: 0, sy: 0 },
    [pinB]: { sx: 0, sy: 4 },
  };
}

function contact4Wide3(
  leftA: string,
  leftB: string,
  rightA: string,
  rightB: string
): Readonly<Record<string, CadStepPoint>> {
  return {
    [leftA]: { sx: 0, sy: 0 },
    [leftB]: { sx: 0, sy: 4 },
    [rightA]: { sx: 3, sy: 0 },
    [rightB]: { sx: 3, sy: 4 },
  };
}

function contactChangeover(
  com: string,
  nc: string,
  no: string
): Readonly<Record<string, CadStepPoint>> {
  return {
    [com]: { sx: 0, sy: 0 },
    [nc]: { sx: 0, sy: 4 },
    [no]: { sx: 2, sy: 4 },
  };
}

/**
 * Bidirectional symbol table between CADe_SIMU v3.x/v4.x `typeCode` and NeoCADe `type`.
 * Every verified code from real `.cad` files is marked with exact bounding boxes and pin spans.
 */
export const CAD_SYMBOL_DESCRIPTORS: readonly CadSymbolDescriptor[] = [
  // =========================================================================
  // 1000..1099 — Motors
  // =========================================================================
  {
    cadTypeCode: 1000,
    neoType: 'motor_3ph_3t',
    bbox: [-12, -6, 24, 24],
    anchorOffset: { dx: 20, dy: 30 },
    cadPinsInSteps: {
      U1: { sx: 0, sy: 0 },
      V1: { sx: 2, sy: 0 },
      W1: { sx: 4, sy: 0 },
      PE: { sx: 6, sy: 0 },
    },
    defaultPinLabels: ['U1', 'V1', 'W1', 'PE'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1001,
    neoType: 'motor_3ph_6t',
    bbox: [-12, -6, 24, 27],
    anchorOffset: { dx: 20, dy: 30 },
    cadPinsInSteps: {
      U1: { sx: 0, sy: 0 },
      V1: { sx: 2, sy: 0 },
      W1: { sx: 4, sy: 0 },
      PE: { sx: 6, sy: 0 },
      W2: { sx: 0, sy: 8 },
      U2: { sx: 2, sy: 8 },
      V2: { sx: 4, sy: 8 },
    },
    defaultPinLabels: ['U1', 'V1', 'W1', 'PE', 'W2', 'U2', 'V2'],
    visiblePinCount: 7,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1002,
    neoType: 'motor_3ph_dahlander',
    bbox: [-12, -6, 24, 27],
    anchorOffset: { dx: 20, dy: 30 },
    cadPinsInSteps: {
      '1U': { sx: 0, sy: 0 },
      '1V': { sx: 2, sy: 0 },
      '1W': { sx: 4, sy: 0 },
      PE: { sx: 6, sy: 0 },
      '2U': { sx: 0, sy: 8 },
      '2V': { sx: 2, sy: 8 },
      '2W': { sx: 4, sy: 8 },
    },
    defaultPinLabels: ['1U', '1V', '1W', 'PE', '2U', '2V', '2W'],
    visiblePinCount: 7,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1003,
    neoType: 'motor_3ph_2speed',
    bbox: [-12, -6, 24, 27],
    anchorOffset: { dx: 20, dy: 30 },
    cadPinsInSteps: {
      '1U': { sx: 0, sy: 0 },
      '1V': { sx: 2, sy: 0 },
      '1W': { sx: 4, sy: 0 },
      PE: { sx: 6, sy: 0 },
      '2U': { sx: 0, sy: 8 },
      '2V': { sx: 2, sy: 8 },
      '2W': { sx: 4, sy: 8 },
    },
    defaultPinLabels: ['1U', '1V', '1W', 'PE', '2U', '2V', '2W'],
    visiblePinCount: 7,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1004,
    neoType: 'motor_1ph',
    bbox: [-12, -6, 24, 24],
    anchorOffset: { dx: 10, dy: 30 },
    cadPinsInSteps: {
      U1: { sx: 0, sy: 0 },
      U2: { sx: 2, sy: 0 },
      PE: { sx: 4, sy: 0 },
    },
    defaultPinLabels: ['U1', 'U2', 'PE'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1005,
    neoType: 'motor_1ph_cap',
    bbox: [-12, -6, 24, 27],
    anchorOffset: { dx: 10, dy: 30 },
    cadPinsInSteps: {
      U1: { sx: 0, sy: 0 },
      U2: { sx: 2, sy: 0 },
      PE: { sx: 4, sy: 0 },
      Z1: { sx: 0, sy: 8 },
      Z2: { sx: 2, sy: 8 },
    },
    defaultPinLabels: ['U1', 'U2', 'PE', 'Z1', 'Z2'],
    visiblePinCount: 5,
    canonicalExport: true,
  },
  {
    cadTypeCode: 1006,
    neoType: 'motor_dc_pm',
    bbox: [-12, -6, 24, 24],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      A1: { sx: 0, sy: 0 },
      A2: { sx: 4, sy: 0 },
    },
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },

  // =========================================================================
  // 2000..2099 — Contactors & Rotary Switches
  // =========================================================================
  {
    cadTypeCode: 2000,
    neoType: 'contactor_1p',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_4,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2006,
    neoType: 'contactor_1p',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_4,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
  },
  {
    cadTypeCode: 2007,
    neoType: 'contactor_2p',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2001,
    neoType: 'contactor_3p',
    bbox: [-12, -3, 18, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_4,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2002,
    neoType: 'contactor_4p',
    bbox: [-12, -3, 24, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_4,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2003,
    neoType: 'switch_rotary_1p',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_4,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2004,
    neoType: 'switch_rotary_2p',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2005,
    neoType: 'switch_rotary_3p',
    bbox: [-12, -3, 18, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_4,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 2008,
    neoType: 'switch_rotary_4p',
    bbox: [-12, -3, 24, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_4,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },

  // =========================================================================
  // 3000..3099 — Power Supplies & Converters
  // =========================================================================
  {
    cadTypeCode: 3000,
    neoType: 'supply_l1',
    bbox: [-12, -9, 6, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '1': { sx: 0, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3001,
    neoType: 'supply_n',
    bbox: [-12, -9, 6, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '1': { sx: 0, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3002,
    neoType: 'supply_pe',
    bbox: [-12, -9, 6, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '1': { sx: 0, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3003,
    neoType: 'supply_1ph_n',
    bbox: [-12, -9, 12, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { L: { sx: 0, sy: 0 }, N: { sx: 2, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3004,
    neoType: 'supply_3ph',
    bbox: [-12, -9, 18, 3],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      L1: { sx: 0, sy: 0 },
      L2: { sx: 2, sy: 0 },
      L3: { sx: 4, sy: 0 },
    },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3011,
    neoType: 'supply_3ph',
    bbox: [-12, -9, 18, 3],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      L1: { sx: 0, sy: 0 },
      L2: { sx: 2, sy: 0 },
      L3: { sx: 4, sy: 0 },
    },
    defaultPinLabels: [],
    visiblePinCount: 0,
  },
  {
    cadTypeCode: 3005,
    neoType: 'supply_3ph_pe',
    bbox: [-12, -9, 24, 3],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      L1: { sx: 0, sy: 0 },
      L2: { sx: 2, sy: 0 },
      L3: { sx: 4, sy: 0 },
      PE: { sx: 6, sy: 0 },
    },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3006,
    neoType: 'supply_3ph_n',
    bbox: [-12, -9, 24, 3],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      L1: { sx: 0, sy: 0 },
      L2: { sx: 2, sy: 0 },
      L3: { sx: 4, sy: 0 },
      N: { sx: 6, sy: 0 },
    },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3007,
    neoType: 'supply_3ph_n_pe',
    bbox: [-12, -9, 30, 3],
    anchorOffset: { dx: 20, dy: 0 },
    cadPinsInSteps: {
      L1: { sx: 0, sy: 0 },
      L2: { sx: 2, sy: 0 },
      L3: { sx: 4, sy: 0 },
      N: { sx: 6, sy: 0 },
      PE: { sx: 8, sy: 0 },
    },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3008,
    neoType: 'supply_dc_pos',
    bbox: [-12, -9, 6, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '+': { sx: 0, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3009,
    neoType: 'supply_dc_neg',
    bbox: [-12, -9, 6, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '-': { sx: 0, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3010,
    neoType: 'supply_dc_pair',
    bbox: [-12, -9, 12, 3],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: { '+': { sx: 0, sy: 0 }, '-': { sx: 2, sy: 0 } },
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3012,
    neoType: 'transformer_1ph',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      '1': { sx: 0, sy: 0 },
      '2': { sx: 2, sy: 0 },
      '3': { sx: 0, sy: 4 },
      '4': { sx: 2, sy: 4 },
    },
    defaultPinLabels: ['1', '2', '3', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3013,
    neoType: 'rectifier_bridge',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      AC1: { sx: 0, sy: 0 },
      AC2: { sx: 2, sy: 0 },
      '+': { sx: 0, sy: 4 },
      '-': { sx: 2, sy: 4 },
    },
    defaultPinLabels: ['~', '~', '+', '-'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 3014,
    neoType: 'psu_ac_dc_1ph',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      L: { sx: 0, sy: 0 },
      N: { sx: 2, sy: 0 },
      '+': { sx: 0, sy: 4 },
      '-': { sx: 2, sy: 4 },
    },
    defaultPinLabels: ['L', 'N', '+', '-'],
    visiblePinCount: 4,
    canonicalExport: true,
  },

  // =========================================================================
  // 5000..5099 — Fuses
  // =========================================================================
  {
    cadTypeCode: 5000,
    neoType: 'fuse_1p',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_4,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 5001,
    neoType: 'fuse_1p_n',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 5002,
    neoType: 'fuse_2p',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 5003,
    neoType: 'fuse_3p',
    bbox: [-12, -3, 18, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_4,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 5004,
    neoType: 'fuse_3p_n',
    bbox: [-12, -3, 24, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_4,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },

  // =========================================================================
  // 6000..6099 — Disconnectors, Breakers, RCDs & Thermal Relays
  // =========================================================================
  {
    cadTypeCode: 6000,
    neoType: 'fuse_disconnector_1p',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_4,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6001,
    neoType: 'fuse_disconnector_1p_n',
    bbox: [-15, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6002,
    neoType: 'fuse_disconnector_2p',
    bbox: [-15, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_4,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6003,
    neoType: 'fuse_disconnector_3p',
    bbox: [-15, -3, 18, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_4,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6006,
    neoType: 'fuse_disconnector_3p_n',
    bbox: [-21, -3, 24, 21],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_6,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6007,
    neoType: 'thermal_relay_3p',
    bbox: [-15, -3, 21, 15],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_4,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6009,
    neoType: 'motor_breaker_3p',
    bbox: [-21, -3, 18, 24],
    anchorOffset: { dx: 20, dy: 30 },
    cadPinsInSteps: VERTICAL_3P_7,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6010,
    neoType: 'motor_breaker_1p',
    bbox: [-21, -3, 6, 24],
    anchorOffset: { dx: 0, dy: 30 },
    cadPinsInSteps: VERTICAL_1P_7,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6011,
    neoType: 'mcb_1p_n',
    bbox: [-21, -3, 12, 24],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_7,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6012,
    neoType: 'mcb_2p',
    bbox: [-21, -3, 12, 24],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_7,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6013,
    neoType: 'mcb_3p',
    bbox: [-21, -3, 18, 24],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_3P_7,
    defaultPinLabels: ['1', '3', '5', '2', '4', '6'],
    visiblePinCount: 6,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6014,
    neoType: 'mcb_4p',
    bbox: [-21, -3, 24, 24],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_7,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6015,
    neoType: 'rcd_2p',
    bbox: [-21, -3, 12, 24],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_2P_7,
    defaultPinLabels: ['1', '3', '2', '4'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 6016,
    neoType: 'rcd_4p',
    bbox: [-21, -3, 24, 24],
    anchorOffset: { dx: 20, dy: 20 },
    cadPinsInSteps: VERTICAL_4P_7,
    defaultPinLabels: ['1', '3', '5', '7', '2', '4', '6', '8'],
    visiblePinCount: 8,
    canonicalExport: true,
  },

  // =========================================================================
  // 7000..7099 — Auxiliary & Timer Contacts
  // =========================================================================
  {
    cadTypeCode: 7000,
    neoType: 'contact_no',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('13', '14'),
    defaultPinLabels: ['13', '14'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7001,
    neoType: 'contact_nc',
    bbox: [-12, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('21', '22'),
    defaultPinLabels: ['21', '22'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7002,
    neoType: 'contact_no_nc',
    bbox: [-12, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: contact4Wide3('13', '14', '21', '22'),
    defaultPinLabels: ['13', '21', '14', '22'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7003,
    neoType: 'contact_changeover',
    bbox: [-12, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contactChangeover('11', '12', '14'),
    defaultPinLabels: ['11', '12', '14'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7004,
    neoType: 'contact_ton_no',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('67', '68'),
    defaultPinLabels: ['67', '68'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7005,
    neoType: 'contact_ton_nc',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('55', '56'),
    defaultPinLabels: ['55', '56'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7006,
    neoType: 'contact_ton_no_nc',
    bbox: [-15, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    // In CADe_SIMU 7006: left column (0,0)-(0,4) is NC (15-16 -> 55-56), right column (3,0)-(3,4) is NO (17-18 -> 67-68)
    cadPinsInSteps: contact4Wide3('55', '56', '67', '68'),
    defaultPinLabels: ['55', '67', '56', '68'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7007,
    neoType: 'contact_ton_changeover',
    bbox: [-15, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contactChangeover('15', '16', '18'),
    defaultPinLabels: ['15', '16', '18'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7008,
    neoType: 'contact_tof_no',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('57', '58'),
    defaultPinLabels: ['57', '58'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7009,
    neoType: 'contact_tof_nc',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('65', '66'),
    defaultPinLabels: ['65', '66'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7010,
    neoType: 'contact_tof_no_nc',
    bbox: [-15, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: contact4Wide3('65', '66', '57', '58'),
    defaultPinLabels: ['65', '57', '66', '58'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7011,
    neoType: 'contact_tof_changeover',
    bbox: [-15, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contactChangeover('15', '16', '18'),
    defaultPinLabels: ['15', '16', '18'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7012,
    neoType: 'contact_ton_tof_no',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('67', '68'),
    defaultPinLabels: ['67', '68'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7013,
    neoType: 'contact_ton_tof_nc',
    bbox: [-15, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('55', '56'),
    defaultPinLabels: ['55', '56'],
    visiblePinCount: 2,
    canonicalExport: true,
  },

  // =========================================================================
  // 7500..7599 — Detectors
  // =========================================================================
  {
    cadTypeCode: 7501,
    neoType: 'photo_barrier',
    bbox: [-18, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      '+': { sx: 0, sy: 0 },
      '-': { sx: 0, sy: 4 },
      S: { sx: 3, sy: 2 },
    },
    defaultPinLabels: ['+', '-', 'S'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7512,
    neoType: 'detector_magnetic_no',
    bbox: [-18, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('3', '4'),
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 7513,
    neoType: 'photo_barrier',
    bbox: [-18, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      '+': { sx: 0, sy: 0 },
      '-': { sx: 0, sy: 4 },
      S: { sx: 3, sy: 2 },
    },
    defaultPinLabels: ['+', '-', 'S'],
    visiblePinCount: 3,
  },

  // =========================================================================
  // 8000..8099 — Actuators & Thermal Contacts
  // =========================================================================
  {
    cadTypeCode: 8000,
    neoType: 'pushbutton_no',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('3', '4'),
    defaultPinLabels: ['13', '14'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8001,
    neoType: 'pushbutton_nc',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('1', '2'),
    defaultPinLabels: ['11', '12'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8002,
    neoType: 'pushbutton_no_nc',
    bbox: [-18, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: contact4Wide3('1', '2', '3', '4'),
    defaultPinLabels: ['11', '13', '12', '14'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8003,
    neoType: 'emergency_stop_nc',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('1', '2'),
    defaultPinLabels: ['11', '12'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8004,
    neoType: 'selector_no',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('3', '4'),
    defaultPinLabels: ['13', '14'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8005,
    neoType: 'selector_nc',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('1', '2'),
    defaultPinLabels: ['11', '12'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8008,
    neoType: 'limit_switch_no',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('3', '4'),
    defaultPinLabels: ['13', '14'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8009,
    neoType: 'limit_switch_nc',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('1', '2'),
    defaultPinLabels: ['11', '12'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8016,
    neoType: 'contact_thermal_no',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('97', '98'),
    defaultPinLabels: ['97', '98'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8017,
    neoType: 'contact_thermal_nc',
    bbox: [-18, -3, 6, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('95', '96'),
    defaultPinLabels: ['95', '96'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8018,
    neoType: 'contact_thermal_no_nc',
    bbox: [-18, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: contact4Wide3('95', '96', '97', '98'),
    defaultPinLabels: ['95', '97', '96', '98'],
    visiblePinCount: 4,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8019,
    neoType: 'contact_thermal_changeover',
    bbox: [-18, -3, 12, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contactChangeover('95', '96', '98'),
    defaultPinLabels: ['95', '96', '98'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 8023,
    neoType: 'pushbutton_pad',
    bbox: [-18, -6, 6, 6],
    anchorOffset: { dx: 0, dy: 0 },
    cadPinsInSteps: {},
    defaultPinLabels: [],
    visiblePinCount: 0,
    canonicalExport: true,
  },

  // =========================================================================
  // 9000..9099 — Coils & Signaling
  // =========================================================================
  {
    cadTypeCode: 9000,
    neoType: 'coil_contactor',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9001,
    neoType: 'coil_latching',
    bbox: [-15, -3, 15, 15],
    anchorOffset: { dx: 10, dy: 20 },
    cadPinsInSteps: {
      A1: { sx: 0, sy: 0 },
      A3: { sx: 2, sy: 0 },
      A2: { sx: 1, sy: 4 },
    },
    defaultPinLabels: ['A1', 'A3', 'A2'],
    visiblePinCount: 3,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9002,
    neoType: 'impulse_relay',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9003,
    neoType: 'coil_solenoid',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9004,
    neoType: 'coil_ton',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9005,
    neoType: 'coil_tof',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9006,
    neoType: 'coil_ton_tof',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9007,
    neoType: 'coil_flasher',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('A1', 'A2'),
    defaultPinLabels: ['A1', 'A2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9008,
    neoType: 'pilot_lamp',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9009,
    neoType: 'pilot_lamp_flasher',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9010,
    neoType: 'bell',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9011,
    neoType: 'buzzer',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9012,
    neoType: 'siren',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
  {
    cadTypeCode: 9013,
    neoType: 'horn',
    bbox: [-15, -3, 9, 15],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: contact2('X1', 'X2'),
    defaultPinLabels: ['X1', 'X2'],
    visiblePinCount: 2,
    canonicalExport: true,
  },
];

// Export-only fallbacks for NeoCADe types whose distinct CADe_SIMU typeCode
// has not yet been captured from a real .cad file (import still maps 6010 -> motor_breaker_1p).
const EXPORT_ONLY_FALLBACKS: readonly CadSymbolDescriptor[] = [
  {
    cadTypeCode: 6010,
    neoType: 'mcb_1p',
    bbox: [-21, -3, 6, 24],
    anchorOffset: { dx: 0, dy: 20 },
    cadPinsInSteps: VERTICAL_1P_7,
    defaultPinLabels: ['1', '2'],
    visiblePinCount: 2,
  },
];

const BY_CAD_CODE = new Map<number, CadSymbolDescriptor>(
  CAD_SYMBOL_DESCRIPTORS.map((d) => [d.cadTypeCode, d])
);

const BY_NEO_TYPE = new Map<string, CadSymbolDescriptor>();
for (const desc of CAD_SYMBOL_DESCRIPTORS) {
  if (desc.canonicalExport || !BY_NEO_TYPE.has(desc.neoType)) {
    BY_NEO_TYPE.set(desc.neoType, desc);
  }
}
for (const desc of EXPORT_ONLY_FALLBACKS) {
  if (!BY_NEO_TYPE.has(desc.neoType)) {
    BY_NEO_TYPE.set(desc.neoType, desc);
  }
}

export function getDescriptorByCadCode(
  cadTypeCode: number
): CadSymbolDescriptor | undefined {
  return BY_CAD_CODE.get(cadTypeCode);
}

export function getDescriptorByNeoType(
  neoType: string
): CadSymbolDescriptor | undefined {
  return BY_NEO_TYPE.get(neoType);
}

/**
 * Decode CADe_SIMU orientation flag (`r[19]`, values 0..7) into NeoCADe
 * clockwise rotation (`0 | 90 | 180 | 270`) and horizontal mirror flag.
 */
export function decodeCadOrientation(orientFlag: number): {
  readonly rotation: Rotation;
  readonly mirrorX: boolean;
} {
  const normalized = Number.isFinite(orientFlag) ? Math.trunc(orientFlag) : 0;
  const mirrorX = normalized >= 4 && normalized <= 7;
  const rotIdx = ((normalized % 4) + 4) % 4;
  switch (rotIdx) {
    case 1:
      return { rotation: 90, mirrorX };
    case 2:
      return { rotation: 180, mirrorX };
    case 3:
      return { rotation: 270, mirrorX };
    default:
      return { rotation: 0, mirrorX };
  }
}

/**
 * Encode NeoCADe rotation and mirrorX back into CADe_SIMU `r[19]` orientation flag.
 */
export function encodeCadOrientation(
  rotation: Rotation,
  mirrorX: boolean
): number {
  let rotIdx: number;
  switch (rotation) {
    case 90:
      rotIdx = 1;
      break;
    case 180:
      rotIdx = 2;
      break;
    case 270:
      rotIdx = 3;
      break;
    default:
      rotIdx = 0;
      break;
  }
  return mirrorX ? rotIdx + 4 : rotIdx;
}

/**
 * Human-readable label for known CADe_SIMU symbol families that belong to
 * upcoming NeoCADe phases (Phases 7–10: Logic, Ladder, Grafcet, PLC, Pneumatics, 2D/3D).
 */
export function describeUnsupportedCadCode(cadTypeCode: number): string {
  if (cadTypeCode === 10202) {
    return 'PLC Siemens LOGO! (10202 — Fase 8)';
  }
  if (cadTypeCode >= 10200 && cadTypeCode < 10300) {
    return `Bloque PLC / E/S (${cadTypeCode} — Fase 8)`;
  }
  if (cadTypeCode >= 10500 && cadTypeCode < 10600) {
    return `Actuador / válvula neumática (${cadTypeCode} — Fase 9)`;
  }
  if (cadTypeCode >= 10050 && cadTypeCode < 10100) {
    return `Elemento Ladder KOP (${cadTypeCode} — Fase 7)`;
  }
  if (cadTypeCode >= 10000 && cadTypeCode < 10050) {
    return `Puerta lógica digital (${cadTypeCode} — Fase 7)`;
  }
  if (cadTypeCode >= 10100 && cadTypeCode < 10200) {
    return `Elemento Grafcet SFC (${cadTypeCode} — Fase 7)`;
  }
  if (cadTypeCode >= 10600) {
    return `Componente pictórico 2D/3D (${cadTypeCode} — Fase 10)`;
  }
  return `Símbolo CADe_SIMU no soportado (código ${cadTypeCode})`;
}
