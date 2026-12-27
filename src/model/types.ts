import type {
  ClipboardPayload,
  ComponentInstance,
  GraphicAnnotation,
  GridStyle,
  JunctionNode,
  NeoCadeDocument,
  Potential,
  Rotation,
  SheetDocument,
  SheetFormat,
  StrokeWeight,
  TitleBlock,
  WireSegment,
  WireStyle,
} from './schema';

export type {
  ClipboardPayload,
  ComponentInstance,
  GraphicAnnotation,
  GridStyle,
  JunctionNode,
  NeoCadeDocument,
  Potential,
  Rotation,
  SheetDocument,
  SheetFormat,
  StrokeWeight,
  TitleBlock,
  WireSegment,
  WireStyle,
};

/** Logical SVG units per grid step (IEC 60617 integer grid). */
export const GRID_STEP = 10;

/** Standard spacing between three-phase poles (2 grid steps = 20 units). */
export const THREE_PHASE_PITCH = GRID_STEP * 2;

export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

export interface PinDefinition {
  readonly id: string;
  readonly label: string;
  readonly dx: number;
  readonly dy: number;
}

export interface WorldPin {
  readonly componentId: string;
  readonly pinId: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

export interface ContactPairSpec {
  readonly pinA: string;
  readonly pinB: string;
  /** Normally closed when unactuated/de-energized. */
  readonly normallyClosed: boolean;
  /**
   * Optional selector position index that closes this contact (for 3-pos selectors).
   * -1 = left (pos I), 0 = center (off or pos II), 1 = right (pos III).
   */
  readonly activePosition?: -1 | 0 | 1;
}

export type MotorKind =
  | '3ph_3t'
  | '3ph_6t'
  | '1ph'
  | '1ph_cap'
  | '3ph_steinmetz'
  | '3ph_dahlander'
  | '3ph_2speed'
  | '3ph_wound_rotor'
  | 'dc_pm'
  | 'dc_shunt'
  | 'stepper_unipolar'
  | 'stepper_bipolar'
  | 'brake'
  | 'linear_actuator';

export type CoilKind =
  | 'contactor'
  | 'latching'
  | 'ton'
  | 'tof'
  | 'ton_tof'
  | 'flasher'
  | 'pulse_gen'
  | 'time_switch'
  | 'pulse_counter'
  | 'impulse';

export type PowerDriveKind =
  | 'soft_starter'
  | 'vfd'
  | 'soft_starter_power'
  | 'vfd_power_1ph'
  | 'vfd_power_3ph'
  | 'dc_drive_1ph_2w'
  | 'dc_drive_1ph_4w'
  | 'dc_drive_3ph_2w'
  | 'dc_drive_3ph_4w'
  | 'drive_ctrl_1d'
  | 'drive_ctrl_2d'
  | 'stepper_ctrl_basic'
  | 'stepper_ctrl_2clk'
  | 'stepper_ctrl_clk_dir';

export type ComponentRole =
  | {
      readonly kind: 'source';
      readonly pinPotentials: Readonly<Record<string, Potential>>;
    }
  | {
      readonly kind: 'power_converter';
      readonly converterKind:
        | 'transformer_1ph'
        | 'transformer_3ph'
        | 'rectifier_bridge'
        | 'psu_1ph'
        | 'psu_3ph';
      readonly inputPins: readonly string[];
      readonly outputPotentials: Readonly<Record<string, Potential>>;
    }
  | {
      readonly kind: 'diode';
      readonly anodePin: string;
      readonly cathodePin: string;
    }
  | {
      readonly kind: 'protection';
      readonly protectionType:
        | 'fuse'
        | 'fuse_disconnector'
        | 'mcb'
        | 'rcd'
        | 'motor_breaker'
        | 'overvoltage';
      readonly manualSwitch: boolean;
      readonly poles: readonly (readonly [string, string])[];
      /** Whether each pole can be opened/blown independently (e.g. fuses). */
      readonly independentPoles?: boolean;
      /** Whether tripping this device also drives thermal auxiliary contacts with the same tag. */
      readonly drivesThermalContacts?: boolean;
    }
  | {
      readonly kind: 'surge_protector';
      readonly linePins: readonly string[];
      readonly pePin: string;
    }
  | {
      readonly kind: 'thermal_relay';
      readonly poles: readonly (readonly [string, string])[];
    }
  | {
      readonly kind: 'manual_switch';
      readonly momentary: boolean;
      readonly threePosition?: boolean;
      /** Cycle mode for 3-position switches: 'center_off' (-1,0,1) or 'all_active' (-1 -> 0 -> 1). */
      readonly threePositionMode?: 'center_off' | 'all_active';
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'mechanical_interlock';
    }
  | {
      readonly kind: 'slave_contact';
      readonly driver: 'coil' | 'ton' | 'tof' | 'ton_tof' | 'thermal';
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'coil';
      readonly coilKind: CoilKind;
      readonly pinA: string;
      readonly pinB: string;
      /** Optional count-up pin for pulse counters (C relative to pinB common A2). */
      readonly countUpPin?: string;
      /** Optional count-down pin for pulse counters (D relative to pinB common A2). */
      readonly countDownPin?: string;
      /** Optional reset pin for latching coils (A3) or pulse counters (R relative to pinB common A2). */
      readonly resetPin?: string;
    }
  | {
      readonly kind: 'electronic_relay';
      readonly relayKind:
        | 'ssr_dc'
        | 'ssr_ac'
        | 'ssr_3p'
        | 'ssr_rev_3p'
        | 'integrated_spst'
        | 'integrated_spdt'
        | 'photo_barrier_3w';
      readonly pinA: string;
      readonly pinB: string;
      readonly revPin?: string;
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'power_drive';
      readonly driveKind: PowerDriveKind;
      readonly inputPins?: readonly string[];
      readonly outputPins?: readonly string[];
      readonly fieldPins?: readonly [string, string];
      readonly fwdPin?: string;
      readonly revPin?: string;
      readonly comPin?: string;
    }
  | {
      readonly kind: 'phase_relay';
      readonly checkMode: 'sequence' | 'loss_only';
      readonly sensePins: readonly [string, string, string];
      readonly neutralPin?: string;
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'indicator';
      readonly indicatorKind:
        | 'pilot_lamp'
        | 'pilot_lamp_flasher'
        | 'buzzer'
        | 'bell'
        | 'siren'
        | 'horn'
        | 'socket_outlet'
        | 'capacitor_bank'
        | 'photo_emitter';
      readonly pinA: string;
      readonly pinB: string;
      readonly pinC?: string;
    }
  | {
      readonly kind: 'motor';
      readonly motorKind: MotorKind;
    }
  | {
      readonly kind: 'passthrough';
      readonly pairs: readonly (readonly [string, string])[];
    }
  | {
      readonly kind: 'net_link';
      readonly direction: 'out' | 'in';
      readonly pin: string;
    };

export interface ComponentSpec {
  readonly type: string;
  readonly defaultTag: string;
  readonly pins: readonly PinDefinition[];
  readonly role: ComponentRole;
  /** Whether this component exists strictly for back-compat and is hidden from the sub-toolbar. */
  readonly hiddenFromToolbar?: boolean;
}
