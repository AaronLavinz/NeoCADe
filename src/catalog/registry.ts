import { MVP_COMPONENT_SPECS } from '../model/componentSpecs';
import type { ComponentSpec } from '../model/types';
import type { TranslationKey } from '../i18n';
import type { CategoryId } from '../store/uiStore';
import { POWER_SYMBOLS, type SymbolRenderer } from './symbols/power';
import { FUSE_SYMBOLS } from './symbols/fuses';
import { BREAKER_SYMBOLS } from './symbols/breakers';
import { CONTACTOR_SYMBOLS } from './symbols/contactors';
import { MOTOR_SYMBOLS } from './symbols/motors';
import { POWER_BLOCK_SYMBOLS } from './symbols/powerBlocks';
import { CONTACT_SYMBOLS } from './symbols/contacts';
import { ACTUATOR_SYMBOLS } from './symbols/actuators';
import { DETECTOR_SYMBOLS } from './symbols/detectors';
import { COIL_SYMBOLS } from './symbols/coils';
import { ELECTRONIC_RELAY_SYMBOLS } from './symbols/electronicRelays';
import { WIRE_COMPONENT_SYMBOLS } from './symbols/wires';

export interface CatalogEntry {
  readonly spec: ComponentSpec;
  readonly category: CategoryId;
  readonly labelKey: TranslationKey;
  readonly render: SymbolRenderer;
  readonly previewViewBox: string;
}

const CATEGORY_BY_TYPE: Readonly<Record<string, CategoryId>> = {
  // 1. Power
  supply_l1: 'power',
  supply_l2: 'power',
  supply_l3: 'power',
  supply_n: 'power',
  supply_pe: 'power',
  supply_1ph_n: 'power',
  supply_1ph_n_pe: 'power',
  supply_3ph: 'power',
  supply_3ph_pe: 'power',
  supply_3ph_n: 'power',
  supply_3ph_n_pe: 'power',
  supply_dc_pos: 'power',
  supply_dc_neg: 'power',
  supply_dc_pair: 'power',
  supply_pe_ground: 'power',
  transformer_1ph: 'power',
  transformer_3ph: 'power',
  diode: 'power',
  rectifier_bridge: 'power',
  psu_ac_dc_1ph: 'power',
  psu_ac_dc_3ph: 'power',
  battery_dc: 'power',
  socket_outlet_1ph: 'power',

  // 2. Fuses
  fuse_1p: 'fuses',
  fuse_1p_n: 'fuses',
  fuse_2p: 'fuses',
  fuse_3p: 'fuses',
  fuse_3p_n: 'fuses',
  fuse_disconnector_1p: 'fuses',
  fuse_disconnector_1p_n: 'fuses',
  fuse_disconnector_2p: 'fuses',
  fuse_disconnector_3p: 'fuses',
  fuse_disconnector_3p_n: 'fuses',

  // 3. Breakers
  mcb_1p: 'breakers',
  mcb_1p_n: 'breakers',
  mcb_2p: 'breakers',
  mcb_3p: 'breakers',
  mcb_4p: 'breakers',
  rcd_2p: 'breakers',
  rcd_4p: 'breakers',
  thermal_relay_3p: 'breakers',
  motor_breaker_1p: 'breakers',
  motor_breaker_1p_n: 'breakers',
  motor_breaker_2p: 'breakers',
  motor_breaker_3p: 'breakers',
  motor_breaker_4p: 'breakers',
  spd_1p_n: 'breakers',
  spd_3p_n: 'breakers',

  // 4. Contactors
  contactor_1p: 'contactors',
  contactor_2p: 'contactors',
  contactor_3p: 'contactors',
  contactor_4p: 'contactors',
  contactor_3p_arc: 'contactors',
  switch_rotary_1p: 'contactors',
  switch_rotary_2p: 'contactors',
  switch_rotary_3p: 'contactors',
  switch_rotary_4p: 'contactors',
  mechanical_interlock: 'contactors',

  // 5. Motors
  motor_3ph_3t: 'motors',
  motor_3ph_6t: 'motors',
  motor_1ph: 'motors',
  motor_1ph_cap: 'motors',
  motor_3ph_steinmetz: 'motors',
  motor_3ph_dahlander: 'motors',
  motor_3ph_2speed: 'motors',
  motor_3ph_wound_rotor: 'motors',
  motor_dc_pm: 'motors',
  motor_dc_shunt: 'motors',
  motor_stepper_unipolar: 'motors',
  motor_stepper_bipolar: 'motors',
  motor_brake: 'motors',
  linear_actuator: 'motors',

  // 6. Power blocks
  resistor_1p: 'power_blocks',
  resistor_3p: 'power_blocks',
  capacitor_bank_3p: 'power_blocks',
  autotransformer_3p: 'power_blocks',
  soft_starter_power_3p: 'power_blocks',
  soft_starter_ctrl_1d: 'power_blocks',
  soft_starter_ctrl_2d: 'power_blocks',
  vfd_power_1ph: 'power_blocks',
  vfd_power_3ph: 'power_blocks',
  vfd_ctrl_ac: 'power_blocks',
  dc_drive_1ph_2w: 'power_blocks',
  dc_drive_1ph_4w: 'power_blocks',
  dc_drive_3ph_2w: 'power_blocks',
  dc_drive_3ph_4w: 'power_blocks',
  dc_drive_ctrl: 'power_blocks',
  stepper_driver_basic: 'power_blocks',
  stepper_driver_2clk: 'power_blocks',
  stepper_driver_clk_dir: 'power_blocks',
  soft_starter_3p: 'power_blocks',
  vfd_3p: 'power_blocks',

  // 7. Contacts
  contact_no: 'contacts',
  contact_nc: 'contacts',
  contact_no_nc: 'contacts',
  contact_changeover: 'contacts',
  contact_ton_no: 'contacts',
  contact_ton_nc: 'contacts',
  contact_ton_no_nc: 'contacts',
  contact_ton_changeover: 'contacts',
  contact_tof_no: 'contacts',
  contact_tof_nc: 'contacts',
  contact_tof_no_nc: 'contacts',
  contact_tof_changeover: 'contacts',
  contact_ton_tof_no: 'contacts',
  contact_ton_tof_nc: 'contacts',
  contact_ton_tof_no_nc: 'contacts',
  contact_ton_tof_changeover: 'contacts',

  // 8. Actuators (including thermal relay contacts at end matching CADe_SIMU)
  pushbutton_pad: 'actuators',
  pushbutton_no: 'actuators',
  pushbutton_nc: 'actuators',
  pushbutton_no_nc: 'actuators',
  pushbutton_changeover: 'actuators',
  emergency_stop_no: 'actuators',
  emergency_stop_nc: 'actuators',
  emergency_stop_no_nc: 'actuators',
  emergency_stop_changeover: 'actuators',
  selector_no: 'actuators',
  selector_nc: 'actuators',
  selector_no_nc: 'actuators',
  selector_changeover: 'actuators',
  selector_3pos: 'actuators',
  selector_3way: 'actuators',
  crossover_switch: 'actuators',
  limit_switch_no: 'actuators',
  limit_switch_nc: 'actuators',
  limit_switch_no_nc: 'actuators',
  limit_switch_changeover: 'actuators',
  contact_thermal_no: 'actuators',
  contact_thermal_nc: 'actuators',
  contact_thermal_no_nc: 'actuators',
  contact_thermal_changeover: 'actuators',

  // 9. Detectors
  detector_inductive_no: 'detectors',
  detector_inductive_nc: 'detectors',
  detector_capacitive_no: 'detectors',
  detector_capacitive_nc: 'detectors',
  detector_magnetic_no: 'detectors',
  detector_magnetic_nc: 'detectors',
  photo_barrier: 'detectors',
  photo_emitter: 'detectors',
  detector_photoelectric_no: 'detectors',
  detector_photoelectric_nc: 'detectors',
  pressure_switch_no: 'detectors',
  pressure_switch_nc: 'detectors',
  vacuum_switch_no: 'detectors',
  vacuum_switch_nc: 'detectors',
  thermostat_no: 'detectors',
  thermostat_nc: 'detectors',
  float_switch_no: 'detectors',

  // 10. Coils (including impulse_relay & coil_flasher matching CADe_SIMU)
  coil_contactor: 'coils',
  coil_latching: 'coils',
  impulse_relay: 'coils',
  coil_solenoid: 'coils',
  coil_ton: 'coils',
  coil_tof: 'coils',
  coil_ton_tof: 'coils',
  coil_flasher: 'coils',
  coil_pulse_generator: 'coils',
  coil_time_switch: 'coils',
  coil_pulse_counter: 'coils',
  pilot_lamp: 'coils',
  pilot_lamp_flasher: 'coils',
  bell: 'coils',
  buzzer: 'coils',
  siren: 'coils',
  horn: 'coils',

  // 11. Electronic relays
  ssr_dc_1p: 'electronic_relays',
  ssr_ac_1p: 'electronic_relays',
  ssr_contactor_3p: 'electronic_relays',
  ssr_reversing_3p: 'electronic_relays',
  phase_loss_relay_n: 'electronic_relays',
  phase_loss_relay: 'electronic_relays',
  phase_sequence_relay_n: 'electronic_relays',
  phase_sequence_relay: 'electronic_relays',
  overvoltage_protector_2p: 'electronic_relays',
  overvoltage_protector_4p: 'electronic_relays',
  relay_spst: 'electronic_relays',
  relay_spdt: 'electronic_relays',

  // 18. Wires
  cable_hose: 'wires',
  cable_hose_left: 'wires',
  cable_hose_right: 'wires',
  terminal_block_square: 'wires',
  terminal_block: 'wires',
  terminal_strip_2p: 'wires',
  terminal_strip_3p: 'wires',
  terminal_strip_4p: 'wires',
  net_link_out: 'wires',
  net_link_in: 'wires',
};

const ALL_RENDERERS: Readonly<Record<string, SymbolRenderer>> = {
  ...POWER_SYMBOLS,
  ...FUSE_SYMBOLS,
  ...BREAKER_SYMBOLS,
  ...CONTACTOR_SYMBOLS,
  ...MOTOR_SYMBOLS,
  ...POWER_BLOCK_SYMBOLS,
  ...CONTACT_SYMBOLS,
  ...ACTUATOR_SYMBOLS,
  ...DETECTOR_SYMBOLS,
  ...COIL_SYMBOLS,
  ...ELECTRONIC_RELAY_SYMBOLS,
  ...WIRE_COMPONENT_SYMBOLS,
};

function computePreviewViewBox(spec: ComponentSpec): string {
  let minX = -18;
  let maxX = 18;
  let minY = -24;
  let maxY = 24;
  for (const p of spec.pins) {
    minX = Math.min(minX, p.dx - 16);
    maxX = Math.max(maxX, p.dx + 16);
    minY = Math.min(minY, p.dy - 14);
    maxY = Math.max(maxY, p.dy + 14);
  }
  if (spec.role.kind === 'source' && spec.type !== 'battery_dc') {
    if (spec.type === 'supply_pe_ground') {
      minY = -8;
      maxY = 22;
    } else {
      minY = Math.min(minY, -28);
      maxY = Math.max(maxY, 8);
    }
  }
  if (spec.role.kind === 'motor') {
    minX = Math.min(minX, -28);
    maxX = Math.max(maxX, 46);
    minY = Math.min(minY, -34);
    maxY = Math.max(maxY, 34);
  }
  if (spec.role.kind === 'power_drive' || spec.role.kind === 'phase_relay') {
    minX = Math.min(minX, -44);
    maxX = Math.max(maxX, 36);
    minY = Math.min(minY, -34);
    maxY = Math.max(maxY, 34);
  }
  if (
    spec.role.kind === 'protection' &&
    spec.role.protectionType === 'motor_breaker'
  ) {
    minX = Math.min(minX, (spec.pins[0]?.dx ?? 0) - 20);
    minY = -34;
    maxY = 34;
  }
  if (
    spec.type === 'overvoltage_protector_2p' ||
    spec.type === 'overvoltage_protector_4p'
  ) {
    maxX = Math.max(maxX, (spec.type === 'overvoltage_protector_4p' ? 40 : 20) + 24);
  }
  return `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;
}

export const CATALOG_ENTRIES: readonly CatalogEntry[] = MVP_COMPONENT_SPECS.map(
  (spec) => {
    const category = CATEGORY_BY_TYPE[spec.type];
    const render = ALL_RENDERERS[spec.type];
    if (!category || !render) {
      throw new Error(`Catalog entry missing category or renderer for type "${spec.type}"`);
    }
    return {
      spec,
      category,
      labelKey: `symbols.${spec.type}` as TranslationKey,
      render,
      previewViewBox: computePreviewViewBox(spec),
    };
  }
);

const ENTRY_BY_TYPE: ReadonlyMap<string, CatalogEntry> = new Map(
  CATALOG_ENTRIES.map((entry) => [entry.spec.type, entry])
);

export function getCatalogEntry(type: string): CatalogEntry | undefined {
  return ENTRY_BY_TYPE.get(type);
}

export function getCatalogEntriesByCategory(
  category: CategoryId
): readonly CatalogEntry[] {
  return CATALOG_ENTRIES.filter(
    (entry) => entry.category === category && !entry.spec.hiddenFromToolbar
  );
}
