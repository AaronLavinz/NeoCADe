import type {
  ClipboardPayload,
  ComponentInstance,
  GraphicAnnotation,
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
   * -1 = left, 0 = center/off, 1 = right.
   */
  readonly activePosition?: -1 | 1;
}

export type ComponentRole =
  | {
      readonly kind: 'source';
      readonly pinPotentials: Readonly<Record<string, Potential>>;
    }
  | {
      readonly kind: 'protection';
      readonly protectionType: 'fuse' | 'fuse_disconnector' | 'mcb' | 'rcd' | 'motor_breaker';
      readonly manualSwitch: boolean;
      readonly poles: readonly (readonly [string, string])[];
      /** Whether each pole can be opened/blown independently (e.g. fuses). */
      readonly independentPoles?: boolean;
      /** Whether tripping this device also drives thermal auxiliary contacts with the same tag. */
      readonly drivesThermalContacts?: boolean;
    }
  | {
      readonly kind: 'thermal_relay';
      readonly poles: readonly (readonly [string, string])[];
    }
  | {
      readonly kind: 'manual_switch';
      readonly momentary: boolean;
      readonly threePosition?: boolean;
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'slave_contact';
      readonly driver: 'coil' | 'ton' | 'tof' | 'thermal';
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'coil';
      readonly coilKind: 'contactor' | 'ton' | 'tof' | 'flasher' | 'impulse';
      readonly pinA: string;
      readonly pinB: string;
    }
  | {
      readonly kind: 'power_drive';
      readonly driveKind: 'soft_starter' | 'vfd';
      readonly inputPins: readonly [string, string, string];
      readonly outputPins: readonly [string, string, string];
      readonly fwdPin: string;
      readonly revPin?: string;
      readonly comPin: string;
    }
  | {
      readonly kind: 'phase_relay';
      readonly sensePins: readonly [string, string, string];
      readonly contacts: readonly ContactPairSpec[];
    }
  | {
      readonly kind: 'indicator';
      readonly indicatorKind: 'pilot_lamp' | 'buzzer';
      readonly pinA: string;
      readonly pinB: string;
    }
  | {
      readonly kind: 'motor';
      readonly motorKind: '3ph_3t' | '3ph_6t' | '1ph';
    }
  | {
      readonly kind: 'passthrough';
      readonly pairs: readonly (readonly [string, string])[];
    };

export interface ComponentSpec {
  readonly type: string;
  readonly defaultTag: string;
  readonly pins: readonly PinDefinition[];
  readonly role: ComponentRole;
}
