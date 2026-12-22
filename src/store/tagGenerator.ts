import { getComponentSpec } from '../model/componentSpecs';
import type { ComponentInstance } from '../model/types';

export const FIXED_SUPPLY_TAGS: ReadonlySet<string> = new Set([
  'L1',
  'L2',
  'L3',
  'N',
  'PE',
  '+',
  '-',
]);

export function isPowerContactorType(componentType: string): boolean {
  return (
    componentType === 'contactor_1p' ||
    componentType === 'contactor_2p' ||
    componentType === 'contactor_3p' ||
    componentType === 'contactor_4p' ||
    componentType === 'contactor_3p_arc'
  );
}

export interface ParsedTag {
  readonly prefix: string;
  readonly normalizedPrefix: string;
  readonly num: number;
}

export function parseNumberedTag(rawTag: string): ParsedTag | null {
  const trimmed = rawTag.trim();
  const match = /^([-=+/]?[A-Za-z][A-Za-z0-9_-]*?)(\d+)$/.exec(trimmed);
  if (!match || !match[1] || !match[2]) {
    return null;
  }
  const prefix = match[1];
  const num = Number.parseInt(match[2], 10);
  if (!Number.isFinite(num)) {
    return null;
  }
  return {
    prefix,
    normalizedPrefix: prefix.replace(/^[-=+/]+/, '').toUpperCase(),
    num,
  };
}

/**
 * Generate the next IEC 81346 reference designator for a newly placed component.
 * - Fixed supply tags (`L1`, `L2`, `L3`, `N`, `PE`, `+`, `-`) are kept verbatim.
 * - Slave auxiliary contacts (`contact_no`, `contact_nc`, etc.) default to their
 *   base tag (e.g. `-KM1`, `-KT1`, `-F1`) so they immediately pair with an existing master.
 * - Coils check existing coils (and avoid colliding with other coils of the same prefix).
 * - Power contactors check existing power contactors of the same prefix (so placing a
 *   contactor `-KM1` and then a coil gives the coil `-KM1` too!).
 * - All other numbered components auto-increment (`-Q1` -> `-Q2`, `-S1` -> `-S2`, `-H1` -> `-H2`, `-M1` -> `-M2`).
 */
export function generateNextTag(
  componentType: string,
  existingComponents: readonly ComponentInstance[]
): string {
  const spec = getComponentSpec(componentType);
  if (!spec) {
    return '';
  }

  const defaultTag = spec.defaultTag;
  if (FIXED_SUPPLY_TAGS.has(defaultTag)) {
    return defaultTag;
  }

  // Slave contacts (auxiliary contacts & contactor power poles):
  // - Auxiliary contacts (13-14, 21-22, 67-68, 95-96) default to the spec defaultTag.
  // - Power contactors (`contactor_1p`, `contactor_3p`, `contactor_4p`) increment among power contactors.
  const isPowerContactor = isPowerContactorType(componentType);

  if (
    (spec.role.kind === 'slave_contact' && !isPowerContactor) ||
    componentType === 'pushbutton_pad' ||
    componentType === 'mechanical_interlock' ||
    componentType === 'net_link_in' ||
    (spec.role.kind === 'power_drive' &&
      spec.role.fwdPin !== undefined &&
      spec.role.inputPins === undefined)
  ) {
    return defaultTag;
  }

  const parsedDefault = parseNumberedTag(defaultTag);
  if (!parsedDefault) {
    return defaultTag;
  }

  const usedNumbers = new Set<number>();

  for (const existing of existingComponents) {
    const existingSpec = getComponentSpec(existing.type);
    if (!existingSpec) {
      continue;
    }

    // Scope uniqueness by family so `-KM1` coil + `-KM1` contactor + `-KM1` contacts can coexist
    if (spec.role.kind === 'coil' && existingSpec.role.kind !== 'coil') {
      continue;
    }
    if (isPowerContactor) {
      if (!isPowerContactorType(existing.type)) {
        continue;
      }
    }
    if (
      spec.role.kind !== 'coil' &&
      !isPowerContactor &&
      existingSpec.role.kind === 'slave_contact'
    ) {
      continue;
    }

    const parsedExisting = parseNumberedTag(existing.tag);
    if (
      parsedExisting &&
      parsedExisting.normalizedPrefix === parsedDefault.normalizedPrefix
    ) {
      usedNumbers.add(parsedExisting.num);
    }
  }

  let candidate = parsedDefault.num;
  while (usedNumbers.has(candidate)) {
    candidate += 1;
  }

  return `${parsedDefault.prefix}${candidate}`;
}

/**
 * Allocate the next available numbered tag for a given existing tag string
 * (used when auto-renaming duplicated coils during paste/duplicate).
 */
export function allocateNextTagForExisting(
  rawTag: string,
  forbiddenNormalizedTags: ReadonlySet<string>
): string {
  const parsed = parseNumberedTag(rawTag);
  if (!parsed) {
    return rawTag;
  }

  let candidate = parsed.num + 1;
  while (
    forbiddenNormalizedTags.has(`${parsed.normalizedPrefix}${candidate}`)
  ) {
    candidate += 1;
  }
  return `${parsed.prefix}${candidate}`;
}
