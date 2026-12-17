import type { TranslationKey } from '../i18n';
import type { CategoryId } from '../store/uiStore';

export interface CategoryDefinition {
  readonly id: CategoryId;
  readonly labelKey: TranslationKey;
  readonly shortLabelKey: TranslationKey;
  readonly enabled: boolean;
  readonly plannedPhase?: number;
  readonly groupDividerBefore?: boolean;
}

/**
 * Exact 18-category order from SPEC.md §3.1 matching CADe_SIMU's top toolbar.
 */
export const CATALOG_CATEGORIES: readonly CategoryDefinition[] = [
  { id: 'power', labelKey: 'categories.power', shortLabelKey: 'categoriesShort.power', enabled: true },
  { id: 'fuses', labelKey: 'categories.fuses', shortLabelKey: 'categoriesShort.fuses', enabled: true },
  { id: 'breakers', labelKey: 'categories.breakers', shortLabelKey: 'categoriesShort.breakers', enabled: true },
  { id: 'contactors', labelKey: 'categories.contactors', shortLabelKey: 'categoriesShort.contactors', enabled: true },
  { id: 'motors', labelKey: 'categories.motors', shortLabelKey: 'categoriesShort.motors', enabled: true },
  { id: 'power_blocks', labelKey: 'categories.power_blocks', shortLabelKey: 'categoriesShort.power_blocks', enabled: false, plannedPhase: 5 },
  { id: 'contacts', labelKey: 'categories.contacts', shortLabelKey: 'categoriesShort.contacts', enabled: true, groupDividerBefore: true },
  { id: 'actuators', labelKey: 'categories.actuators', shortLabelKey: 'categoriesShort.actuators', enabled: true },
  { id: 'detectors', labelKey: 'categories.detectors', shortLabelKey: 'categoriesShort.detectors', enabled: false, plannedPhase: 5 },
  { id: 'coils', labelKey: 'categories.coils', shortLabelKey: 'categoriesShort.coils', enabled: true },
  { id: 'electronic_relays', labelKey: 'categories.electronic_relays', shortLabelKey: 'categoriesShort.electronic_relays', enabled: false, plannedPhase: 5 },
  { id: 'logic', labelKey: 'categories.logic', shortLabelKey: 'categoriesShort.logic', enabled: false, plannedPhase: 7, groupDividerBefore: true },
  { id: 'ladder', labelKey: 'categories.ladder', shortLabelKey: 'categoriesShort.ladder', enabled: false, plannedPhase: 7 },
  { id: 'grafcet', labelKey: 'categories.grafcet', shortLabelKey: 'categoriesShort.grafcet', enabled: false, plannedPhase: 7 },
  { id: 'plc_io', labelKey: 'categories.plc_io', shortLabelKey: 'categoriesShort.plc_io', enabled: false, plannedPhase: 8 },
  { id: 'pneumatics', labelKey: 'categories.pneumatics', shortLabelKey: 'categoriesShort.pneumatics', enabled: false, plannedPhase: 9 },
  { id: 'pictorial', labelKey: 'categories.pictorial', shortLabelKey: 'categoriesShort.pictorial', enabled: false, plannedPhase: 10 },
  { id: 'wires', labelKey: 'categories.wires', shortLabelKey: 'categoriesShort.wires', enabled: true, groupDividerBefore: true },
];
