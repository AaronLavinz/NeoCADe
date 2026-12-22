import { getComponentSpec, type ComponentInstance } from '../model';

export interface LintingWarning {
  readonly code: 'DUPLICATE_COIL_TAG' | 'ORPHAN_CONTACT_TAG';
  readonly tag: string;
  readonly componentIds: readonly string[];
  readonly message: string;
}

/**
 * Normalize an IEC 81346 reference designator so `-KM1`, `KM1`, and ` km1 `
 * resolve to the same canonical key `'KM1'`.
 */
export function normalizeTag(rawTag: string): string {
  return rawTag.trim().toUpperCase().replace(/^[-=+/]+/, '');
}

/**
 * Non-blocking didactic linting:
 * - Detects multiple distinct coils sharing the same normalized tag (`DUPLICATE_COIL_TAG`).
 * - Detects slave contacts whose normalized tag has no matching coil/thermal master (`ORPHAN_CONTACT_TAG`).
 */
export function lintComponentTags(
  components: readonly ComponentInstance[]
): LintingWarning[] {
  const warnings: LintingWarning[] = [];

  const coilsByTag = new Map<string, string[]>();
  const coilMasters = new Set<string>();
  const thermalMasters = new Set<string>();
  const slaveContactsByDriverAndTag = new Map<
    string,
    {
      driver: 'coil' | 'ton' | 'tof' | 'ton_tof' | 'thermal';
      tag: string;
      ids: string[];
    }
  >();

  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const tag = normalizeTag(comp.tag);
    if (!tag) {
      continue;
    }

    if (spec.role.kind === 'coil' || spec.role.kind === 'phase_relay') {
      const list = coilsByTag.get(tag) ?? [];
      list.push(comp.id);
      coilsByTag.set(tag, list);
      coilMasters.add(tag);
    } else if (
      spec.role.kind === 'electronic_relay' ||
      spec.role.kind === 'power_drive'
    ) {
      coilMasters.add(tag);
    } else if (spec.role.kind === 'thermal_relay') {
      thermalMasters.add(tag);
    } else if (spec.role.kind === 'protection') {
      if (spec.role.manualSwitch) {
        coilMasters.add(tag);
      }
      if (spec.role.drivesThermalContacts) {
        thermalMasters.add(tag);
      }
    } else if (spec.role.kind === 'slave_contact') {
      const key = `${spec.role.driver}:${tag}`;
      const existing = slaveContactsByDriverAndTag.get(key);
      if (existing) {
        existing.ids.push(comp.id);
      } else {
        slaveContactsByDriverAndTag.set(key, {
          driver: spec.role.driver,
          tag,
          ids: [comp.id],
        });
      }
    }
  }

  for (const [tag, ids] of coilsByTag.entries()) {
    if (ids.length > 1) {
      warnings.push({
        code: 'DUPLICATE_COIL_TAG',
        tag,
        componentIds: ids,
        message: `Etiqueta de bobina duplicada: ${tag} (${ids.length} bobinas)`,
      });
    }
  }

  for (const entry of slaveContactsByDriverAndTag.values()) {
    const hasMaster =
      entry.driver === 'thermal'
        ? thermalMasters.has(entry.tag)
        : coilMasters.has(entry.tag);

    if (!hasMaster) {
      warnings.push({
        code: 'ORPHAN_CONTACT_TAG',
        tag: entry.tag,
        componentIds: entry.ids,
        message: `Contacto auxiliar sin elemento maestro correspondiente: ${entry.tag}`,
      });
    }
  }

  return warnings;
}
