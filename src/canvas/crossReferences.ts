import { getComponentSpec } from '../model/componentSpecs';
import type {
  ComponentInstance,
  GridPoint,
  SheetFormat,
} from '../model/types';
import { getSheetMetrics } from './sheetMetrics';

export type CrossRefContactKind = 'NO' | 'NC' | 'POWER';

export interface CrossReferenceEntry {
  readonly componentId: string;
  readonly contactKind: CrossRefContactKind;
  readonly pinsLabel: string;
  readonly zone: string;
}

function normalizeCrossRefTag(rawTag: string): string {
  return rawTag.trim().toUpperCase().replace(/^[-=+/]+/, '');
}

/**
 * Translate a world-space point on a sheet into its IEC 61082 grid zone (e.g. "B2", "E4").
 */
export function getSheetZone(point: GridPoint, format: SheetFormat): string {
  const metrics = getSheetMetrics(format);
  const innerX = metrics.margin;
  const innerY = metrics.margin;
  const innerW = metrics.width - metrics.margin * 2;
  const innerH = metrics.height - metrics.margin * 2;

  const colIdx = Math.max(
    0,
    Math.min(
      metrics.columns.length - 1,
      Math.floor(((point.x - innerX) / innerW) * metrics.columns.length)
    )
  );
  const rowIdx = Math.max(
    0,
    Math.min(
      metrics.rows.length - 1,
      Math.floor(((point.y - innerY) / innerH) * metrics.rows.length)
    )
  );

  const col = metrics.columns[colIdx] ?? 'A';
  const row = metrics.rows[rowIdx] ?? '1';
  return `${col}${row}`;
}

/**
 * Compute IEC 61082 cross-reference tables keyed by master component ID
 * (coils, thermal relays, and phase relays).
 */
export function computeCrossReferences(
  components: readonly ComponentInstance[],
  sheetFormat: SheetFormat
): ReadonlyMap<string, readonly CrossReferenceEntry[]> {
  const mastersByTag = new Map<
    string,
    Array<{ id: string; driverGroup: 'coil' | 'thermal' }>
  >();

  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const normTag = normalizeCrossRefTag(comp.tag);
    if (!normTag) {
      continue;
    }
    if (
      spec.role.kind === 'coil' ||
      spec.role.kind === 'phase_relay' ||
      (spec.role.kind === 'electronic_relay' &&
        (spec.role.relayKind === 'integrated_spst' ||
          spec.role.relayKind === 'integrated_spdt'))
    ) {
      const list = mastersByTag.get(normTag) ?? [];
      list.push({ id: comp.id, driverGroup: 'coil' });
      mastersByTag.set(normTag, list);
    } else if (spec.role.kind === 'thermal_relay') {
      const list = mastersByTag.get(normTag) ?? [];
      list.push({ id: comp.id, driverGroup: 'thermal' });
      mastersByTag.set(normTag, list);
    } else if (spec.role.kind === 'protection') {
      if (spec.role.manualSwitch || spec.role.drivesThermalContacts) {
        const list = mastersByTag.get(normTag) ?? [];
        if (spec.role.manualSwitch) {
          list.push({ id: comp.id, driverGroup: 'coil' });
        }
        if (spec.role.drivesThermalContacts) {
          list.push({ id: comp.id, driverGroup: 'thermal' });
        }
        mastersByTag.set(normTag, list);
      }
    }
  }

  const result = new Map<string, CrossReferenceEntry[]>();

  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec || spec.role.kind !== 'slave_contact') {
      continue;
    }
    const normTag = normalizeCrossRefTag(comp.tag);
    if (!normTag) {
      continue;
    }
    const masters = mastersByTag.get(normTag);
    if (!masters) {
      continue;
    }

    const requiredGroup = spec.role.driver === 'thermal' ? 'thermal' : 'coil';
    const matchingMasters = masters.filter((m) => m.driverGroup === requiredGroup);
    if (matchingMasters.length === 0) {
      continue;
    }

    const zone = getSheetZone(comp.position, sheetFormat);
    const isPowerContactor =
      comp.type === 'contactor_2p' ||
      comp.type === 'contactor_3p' ||
      comp.type === 'contactor_4p' ||
      comp.type === 'contactor_3p_arc';

    const entries: CrossReferenceEntry[] = [];
    if (isPowerContactor) {
      const first = spec.role.contacts[0];
      const last = spec.role.contacts[spec.role.contacts.length - 1];
      const pinsLabel =
        first && last ? `${first.pinA}-${last.pinB}` : '1-6';
      entries.push({
        componentId: comp.id,
        contactKind: 'POWER',
        pinsLabel,
        zone,
      });
    } else {
      for (const c of spec.role.contacts) {
        entries.push({
          componentId: comp.id,
          contactKind: c.normallyClosed ? 'NC' : 'NO',
          pinsLabel: `${c.pinA}-${c.pinB}`,
          zone,
        });
      }
    }

    for (const master of matchingMasters) {
      const existing = result.get(master.id) ?? [];
      existing.push(...entries);
      result.set(master.id, existing);
    }
  }

  // Deterministic ordering by zone then pin label
  for (const entries of result.values()) {
    entries.sort((a, b) => {
      if (a.zone !== b.zone) {
        return a.zone.localeCompare(b.zone);
      }
      return a.pinsLabel.localeCompare(b.pinsLabel);
    });
  }

  return result;
}
