import { describe, expect, it } from 'vitest';
import { CATALOG_CATEGORIES } from '../../src/catalog/categories';
import { CATALOG_ENTRIES, getCatalogEntry } from '../../src/catalog/registry';
import { translate } from '../../src/i18n';
import { MVP_COMPONENT_SPECS } from '../../src/model/componentSpecs';
import { getComponentWorldPins, isOnGrid } from '../../src/model/grid';
import { GRID_STEP, type Rotation } from '../../src/model/types';

const ALL_ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];
const MIRROR_OPTIONS: readonly boolean[] = [false, true];
const ZERO_PIN_TYPES: ReadonlySet<string> = new Set([
  'pushbutton_pad',
  'mechanical_interlock',
]);

describe('Catalog Pin Grid & Registry Invariants', () => {
  it('registers all 18 CADe_SIMU categories in exact SPEC order', () => {
    expect(CATALOG_CATEGORIES.map((c) => c.id)).toEqual([
      'power',
      'fuses',
      'breakers',
      'contactors',
      'motors',
      'power_blocks',
      'contacts',
      'actuators',
      'detectors',
      'coils',
      'electronic_relays',
      'logic',
      'ladder',
      'grafcet',
      'plc_io',
      'pneumatics',
      'pictorial',
      'wires',
    ]);
  });

  it('registers every component spec with a valid category, SVG renderer, and ES/EN translations', () => {
    expect(CATALOG_ENTRIES.length).toBe(MVP_COMPONENT_SPECS.length);
    const validCategories = new Set(CATALOG_CATEGORIES.map((c) => c.id));

    for (const spec of MVP_COMPONENT_SPECS) {
      const entry = getCatalogEntry(spec.type);
      expect(entry, `Missing catalog entry for ${spec.type}`).toBeDefined();
      expect(validCategories.has(entry!.category)).toBe(true);
      expect(typeof entry!.render).toBe('function');

      const esLabel = translate('es', entry!.labelKey);
      const enLabel = translate('en', entry!.labelKey);
      expect(esLabel, `Missing ES translation for ${entry!.labelKey}`).not.toBe(
        entry!.labelKey
      );
      expect(enLabel, `Missing EN translation for ${entry!.labelKey}`).not.toBe(
        entry!.labelKey
      );
    }
  });

  it('places 100% of pins on exact integer multiples of GRID_STEP=10 in all 4 rotations and mirror states', () => {
    const origins = [
      { x: 0, y: 0 },
      { x: 100, y: 200 },
      { x: 370, y: 410 },
    ];

    for (const entry of CATALOG_ENTRIES) {
      if (ZERO_PIN_TYPES.has(entry.spec.type)) {
        expect(entry.spec.pins.length).toBe(0);
        continue;
      }
      expect(
        entry.spec.pins.length,
        `${entry.spec.type} should have at least 1 pin`
      ).toBeGreaterThan(0);

      for (const origin of origins) {
        for (const rotation of ALL_ROTATIONS) {
          for (const mirrorX of MIRROR_OPTIONS) {
            const worldPins = getComponentWorldPins(
              {
                id: `test-${entry.spec.type}`,
                position: origin,
                rotation,
                mirrorX,
              },
              entry.spec.pins
            );

            for (const wp of worldPins) {
              expect(
                isOnGrid(wp.x, GRID_STEP),
                `${entry.spec.type} pin "${wp.pinId}" x=${wp.x} is not on GRID_STEP=${GRID_STEP} (rot=${rotation}, mirror=${mirrorX})`
              ).toBe(true);
              expect(
                isOnGrid(wp.y, GRID_STEP),
                `${entry.spec.type} pin "${wp.pinId}" y=${wp.y} is not on GRID_STEP=${GRID_STEP} (rot=${rotation}, mirror=${mirrorX})`
              ).toBe(true);
            }
          }
        }
      }
    }
  });
});
