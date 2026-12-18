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
  supply_3ph: 'power',
  supply_3ph_pe: 'power',
  supply_3ph_n_pe: 'power',
  supply_dc_pos: 'power',
  supply_dc_neg: 'power',
  supply_dc_pair: 'power',
  // 2. Fuses
  fuse_1p: 'fuses',
  fuse_3p: 'fuses',
  fuse_disconnector_1p: 'fuses',
  fuse_disconnector_3p: 'fuses',
  // 3. Breakers
  mcb_1p: 'breakers',
  mcb_1p_n: 'breakers',
  mcb_2p: 'breakers',
  mcb_3p: 'breakers',
  mcb_4p: 'breakers',
  rcd_2p: 'breakers',
  rcd_4p: 'breakers',
  motor_breaker_3p: 'breakers',
  thermal_relay_3p: 'breakers',
  // 4. Contactors
  contactor_1p: 'contactors',
  contactor_3p: 'contactors',
  contactor_4p: 'contactors',
  switch_rotary_3p: 'contactors',
  // 5. Motors
  motor_3ph_3t: 'motors',
  motor_3ph_6t: 'motors',
  motor_1ph: 'motors',
  // 6. Power blocks
  resistor_3p: 'power_blocks',
  soft_starter_3p: 'power_blocks',
  vfd_3p: 'power_blocks',
  // 7. Contacts
  contact_no: 'contacts',
  contact_nc: 'contacts',
  contact_no_nc: 'contacts',
  contact_changeover: 'contacts',
  contact_ton_no: 'contacts',
  contact_ton_nc: 'contacts',
  contact_ton_changeover: 'contacts',
  contact_tof_no: 'contacts',
  contact_tof_nc: 'contacts',
  contact_tof_changeover: 'contacts',
  contact_thermal_nc: 'contacts',
  contact_thermal_no: 'contacts',
  contact_thermal_no_nc: 'contacts',
  // 8. Actuators
  pushbutton_no: 'actuators',
  pushbutton_nc: 'actuators',
  pushbutton_no_nc: 'actuators',
  emergency_stop_nc: 'actuators',
  selector_no: 'actuators',
  selector_changeover: 'actuators',
  selector_3pos: 'actuators',
  limit_switch_no: 'actuators',
  limit_switch_nc: 'actuators',
  // 9. Detectors
  detector_inductive_no: 'detectors',
  detector_inductive_nc: 'detectors',
  detector_capacitive_no: 'detectors',
  detector_photoelectric_no: 'detectors',
  pressure_switch_no: 'detectors',
  pressure_switch_nc: 'detectors',
  float_switch_no: 'detectors',
  // 10. Coils
  coil_contactor: 'coils',
  coil_ton: 'coils',
  coil_tof: 'coils',
  pilot_lamp: 'coils',
  buzzer: 'coils',
  // 11. Electronic relays
  phase_sequence_relay: 'electronic_relays',
  coil_flasher: 'electronic_relays',
  impulse_relay: 'electronic_relays',
  // 18. Wires
  terminal_block: 'wires',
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
  let minX = -16;
  let maxX = 16;
  let minY = -24;
  let maxY = 24;
  for (const p of spec.pins) {
    minX = Math.min(minX, p.dx - 16);
    maxX = Math.max(maxX, p.dx + 16);
    minY = Math.min(minY, p.dy - 14);
    maxY = Math.max(maxY, p.dy + 14);
  }
  if (spec.role.kind === 'source') {
    minY = Math.min(minY, -28);
    maxY = Math.max(maxY, 8);
  }
  if (spec.role.kind === 'motor') {
    minX = Math.min(minX, -28);
    maxX = Math.max(maxX, 46);
    minY = Math.min(minY, -34);
    maxY = Math.max(maxY, 34);
  }
  if (spec.role.kind === 'power_drive' || spec.role.kind === 'phase_relay') {
    minX = Math.min(minX, -44);
    maxX = Math.max(maxX, 32);
    minY = Math.min(minY, -34);
    maxY = Math.max(maxY, 34);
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
  return CATALOG_ENTRIES.filter((entry) => entry.category === category);
}
