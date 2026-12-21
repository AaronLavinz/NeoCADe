import { ClipboardPayloadSchema } from '../model/schema';
import {
  GRID_STEP,
  type ClipboardPayload,
  type ComponentInstance,
  type GraphicAnnotation,
  type GridPoint,
  type JunctionNode,
  type SheetDocument,
  type WireSegment,
} from '../model/types';
import { getComponentSpec } from '../model/componentSpecs';
import { normalizeTag } from '../engine/tagNormalizer';
import {
  allocateNextTagForExisting,
  FIXED_SUPPLY_TAGS,
  isPowerContactorType,
} from './tagGenerator';
import { snapToGrid } from '../model/grid';

/**
 * Build a validated `neocade/clipboard-v1` payload from the currently selected IDs.
 */
export function buildClipboardPayload(
  sheet: SheetDocument,
  selectedIds: ReadonlySet<string>
): ClipboardPayload {
  return {
    format: 'neocade/clipboard-v1',
    components: sheet.components
      .filter((c) => selectedIds.has(c.id))
      .map((c) => ({
        ...c,
        position: { ...c.position },
        props: { ...c.props },
        ...(c.labelOffset ? { labelOffset: { ...c.labelOffset } } : {}),
      })),
    wires: sheet.wires
      .filter((w) => selectedIds.has(w.id))
      .map((w) => ({ ...w })),
    junctions: sheet.junctions
      .filter((j) => selectedIds.has(j.id))
      .map((j) => ({ ...j })),
    annotations: sheet.annotations
      .filter((a) => selectedIds.has(a.id))
      .map((a) => ({ ...a })),
  };
}

/**
 * Parse and strictly validate a serialized `neocade/clipboard-v1` JSON string using Zod.
 */
export function parseClipboardPayload(rawText: string): ClipboardPayload | null {
  try {
    const parsedJson: unknown = JSON.parse(rawText);
    const result = ClipboardPayloadSchema.safeParse(parsedJson);
    if (!result.success) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

export interface InstantiateClipboardOptions {
  /**
   * When `false` (default, used by Ctrl+C / Ctrl+V), preserves all tags verbatim.
   * When `true` (used by Ctrl+D duplicate), auto-increments tags by family
   * (matching palette placement rules) and rebinds slave contacts included in
   * the same duplicated block to their renamed master (coils, phase relays,
   * thermal relays, and motor breakers).
   */
  readonly autoRename?: boolean;
}

export interface InstantiatedClipboardBlock {
  readonly components: ComponentInstance[];
  readonly wires: WireSegment[];
  readonly junctions: JunctionNode[];
  readonly annotations: GraphicAnnotation[];
  readonly newIds: string[];
  readonly renamedTags: Readonly<Record<string, string>>;
}

function isCoilMaster(type: string): boolean {
  const spec = getComponentSpec(type);
  return spec?.role.kind === 'coil' || spec?.role.kind === 'phase_relay';
}

function isThermalMaster(type: string): boolean {
  const spec = getComponentSpec(type);
  return (
    spec?.role.kind === 'thermal_relay' ||
    (spec?.role.kind === 'protection' && spec.role.drivesThermalContacts === true)
  );
}

/**
 * Instantiate a clipboard payload onto a sheet with a grid-snapped offset:
 * - Preserves all relative coordinates between components, wires, junctions, and annotations.
 * - Generates fresh IDs for every pasted element.
 * - When `options.autoRename` is `true` (Ctrl+D duplicate):
 *   - Fixed single-pole supplies (`L1`, `L2`, `L3`, `N`, `PE`, `+`, `-`) stay unchanged.
 *   - Coils / phase relays increment within the coil family; thermal relays / motor breakers
 *     and all other independent components increment within the general family; standalone
 *     power contactors increment within the power contactor family.
 *   - Slave contacts inside the SAME block follow their renamed master; standalone auxiliary
 *     contacts keep their original tag.
 *   - Tags without a trailing number (e.g. `BOMBA`) are preserved verbatim.
 */
export function instantiateClipboardPayload(
  payload: ClipboardPayload,
  existingComponents: readonly ComponentInstance[],
  offset: GridPoint,
  createId: (prefix: string) => string,
  options?: InstantiateClipboardOptions
): InstantiatedClipboardBlock {
  const dx = snapToGrid(offset.x, GRID_STEP);
  const dy = snapToGrid(offset.y, GRID_STEP);
  const autoRename = options?.autoRename === true;

  const renamedTags: Record<string, string> = {};
  const assignedTags: (string | undefined)[] = new Array<string | undefined>(
    payload.components.length
  );

  if (autoRename) {
    // Collect existing tags scoped by family (matching generateNextTag rules)
    const usedCoilTags = new Set<string>();
    const usedContactorTags = new Set<string>();
    const usedGeneralTags = new Set<string>();

    for (const comp of existingComponents) {
      const norm = normalizeTag(comp.tag);
      if (!norm) {
        continue;
      }
      const spec = getComponentSpec(comp.type);
      if (!spec) {
        usedGeneralTags.add(norm);
        continue;
      }
      if (isCoilMaster(comp.type)) {
        usedCoilTags.add(norm);
      } else if (isPowerContactorType(comp.type)) {
        usedContactorTags.add(norm);
      } else if (spec.role.kind !== 'slave_contact') {
        usedGeneralTags.add(norm);
      }
    }

    const allocateForFamily = (
      rawTag: string,
      familyUsed: Set<string>
    ): string => {
      const norm = normalizeTag(rawTag);
      if (!norm) {
        return rawTag;
      }
      if (familyUsed.has(norm)) {
        const nextTag = allocateNextTagForExisting(rawTag, familyUsed);
        const nextNorm = normalizeTag(nextTag);
        if (nextNorm) {
          familyUsed.add(nextNorm);
        }
        if (nextTag !== rawTag) {
          renamedTags[rawTag] = nextTag;
        }
        return nextTag;
      }
      familyUsed.add(norm);
      return rawTag;
    };

    const coilRenameMap = new Map<string, string>();
    const thermalRenameMap = new Map<string, string>();

    // Pass 1: Allocate tags for masters (coils/phase relays & thermal masters)
    // so slave contacts in the same duplicated block can follow them.
    for (let i = 0; i < payload.components.length; i++) {
      const comp = payload.components[i];
      if (!comp) {
        continue;
      }
      const norm = normalizeTag(comp.tag);
      if (isCoilMaster(comp.type)) {
        const nextTag = allocateForFamily(comp.tag, usedCoilTags);
        assignedTags[i] = nextTag;
        if (norm && nextTag !== comp.tag && !coilRenameMap.has(norm)) {
          coilRenameMap.set(norm, nextTag);
        }
      } else if (isThermalMaster(comp.type)) {
        const nextTag = allocateForFamily(comp.tag, usedGeneralTags);
        assignedTags[i] = nextTag;
        if (norm && nextTag !== comp.tag && !thermalRenameMap.has(norm)) {
          thermalRenameMap.set(norm, nextTag);
        }
      }
    }

    // Pass 2: Allocate tags for remaining components (slaves + independent devices)
    for (let i = 0; i < payload.components.length; i++) {
      if (assignedTags[i] !== undefined) {
        continue;
      }
      const comp = payload.components[i];
      if (!comp) {
        continue;
      }
      const spec = getComponentSpec(comp.type);
      if (!spec) {
        assignedTags[i] = allocateForFamily(comp.tag, usedGeneralTags);
        continue;
      }

      // Single-pole fixed supplies (`L1`, `L2`, `L3`, `N`, `PE`, `+`, `-`) never rename
      if (FIXED_SUPPLY_TAGS.has(spec.defaultTag)) {
        assignedTags[i] = comp.tag;
        continue;
      }

      const norm = normalizeTag(comp.tag);

      if (spec.role.kind === 'slave_contact') {
        if (spec.role.driver === 'thermal') {
          assignedTags[i] =
            norm && thermalRenameMap.has(norm)
              ? (thermalRenameMap.get(norm) ?? comp.tag)
              : comp.tag;
        } else if (isPowerContactorType(comp.type)) {
          if (norm && coilRenameMap.has(norm)) {
            const followedTag = coilRenameMap.get(norm) ?? comp.tag;
            const followedNorm = normalizeTag(followedTag);
            if (followedNorm) {
              usedContactorTags.add(followedNorm);
            }
            assignedTags[i] = followedTag;
          } else {
            assignedTags[i] = allocateForFamily(comp.tag, usedContactorTags);
          }
        } else {
          // Auxiliary contact (13-14, 21-22, 67-68, etc.)
          assignedTags[i] =
            norm && coilRenameMap.has(norm)
              ? (coilRenameMap.get(norm) ?? comp.tag)
              : comp.tag;
        }
        continue;
      }

      // All other independent components (motors, pushbuttons, protections, indicators,
      // multipole supplies like X0, terminal blocks, power drives, resistors, etc.)
      assignedTags[i] = allocateForFamily(comp.tag, usedGeneralTags);
    }
  }

  const newIds: string[] = [];

  const components: ComponentInstance[] = payload.components.map((comp, i) => {
    const id = createId('cmp');
    newIds.push(id);
    const tag = autoRename ? (assignedTags[i] ?? comp.tag) : comp.tag;

    return {
      ...comp,
      id,
      tag,
      position: {
        x: comp.position.x + dx,
        y: comp.position.y + dy,
      },
      props: { ...comp.props },
      ...(comp.labelOffset ? { labelOffset: { ...comp.labelOffset } } : {}),
    };
  });

  const wires: WireSegment[] = payload.wires.map((w) => {
    const id = createId('w');
    newIds.push(id);
    return {
      ...w,
      id,
      x1: w.x1 + dx,
      y1: w.y1 + dy,
      x2: w.x2 + dx,
      y2: w.y2 + dy,
    };
  });

  const junctions: JunctionNode[] = payload.junctions.map((j) => {
    const id = createId('j');
    newIds.push(id);
    return {
      ...j,
      id,
      x: j.x + dx,
      y: j.y + dy,
    };
  });

  const annotations: GraphicAnnotation[] = payload.annotations.map((ann) => {
    const id = createId('ann');
    newIds.push(id);
    if (ann.kind === 'text') {
      return {
        ...ann,
        id,
        x: ann.x + dx,
        y: ann.y + dy,
      };
    }
    return {
      ...ann,
      id,
      x1: ann.x1 + dx,
      y1: ann.y1 + dy,
      x2: ann.x2 + dx,
      y2: ann.y2 + dy,
    };
  });

  return {
    components,
    wires,
    junctions,
    annotations,
    newIds,
    renamedTags,
  };
}
