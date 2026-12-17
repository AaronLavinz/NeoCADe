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
import { allocateNextTagForExisting } from './tagGenerator';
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

export interface InstantiatedClipboardBlock {
  readonly components: ComponentInstance[];
  readonly wires: WireSegment[];
  readonly junctions: JunctionNode[];
  readonly annotations: GraphicAnnotation[];
  readonly newIds: string[];
  readonly renamedCoilTags: Readonly<Record<string, string>>;
}

/**
 * Instantiate a clipboard payload onto a sheet with a grid-snapped offset:
 * - Preserves all relative coordinates between components, wires, junctions, and annotations.
 * - Generates fresh IDs for every pasted element.
 * - Smart coil auto-renaming: if the block contains a coil (`-KM1`, `-KT1`, etc.) whose tag
 *   already exists on the sheet, increments it (`-KM2`) and updates all slave contacts
 *   (and power contactors) inside the SAME pasted block that referenced that coil tag.
 */
export function instantiateClipboardPayload(
  payload: ClipboardPayload,
  existingComponents: readonly ComponentInstance[],
  offset: GridPoint,
  createId: (prefix: string) => string
): InstantiatedClipboardBlock {
  const dx = snapToGrid(offset.x, GRID_STEP);
  const dy = snapToGrid(offset.y, GRID_STEP);

  // Collect all normalized tags currently used by coils or components on the sheet
  const usedTags = new Set<string>();
  const existingCoilTags = new Set<string>();
  for (const comp of existingComponents) {
    const norm = normalizeTag(comp.tag);
    if (norm) {
      usedTags.add(norm);
      const spec = getComponentSpec(comp.type);
      if (spec?.role.kind === 'coil') {
        existingCoilTags.add(norm);
      }
    }
  }

  // Build smart rename map for coils inside the pasted block
  const renameMap = new Map<string, string>();
  const renamedCoilTags: Record<string, string> = {};

  for (const comp of payload.components) {
    const spec = getComponentSpec(comp.type);
    if (spec?.role.kind !== 'coil') {
      continue;
    }
    const norm = normalizeTag(comp.tag);
    if (!norm || renameMap.has(norm)) {
      continue;
    }
    if (existingCoilTags.has(norm)) {
      const nextTag = allocateNextTagForExisting(comp.tag, usedTags);
      const nextNorm = normalizeTag(nextTag);
      usedTags.add(nextNorm);
      existingCoilTags.add(nextNorm);
      renameMap.set(norm, nextTag);
      renamedCoilTags[comp.tag] = nextTag;
    } else {
      usedTags.add(norm);
      existingCoilTags.add(norm);
    }
  }

  const newIds: string[] = [];

  const components: ComponentInstance[] = payload.components.map((comp) => {
    const id = createId('cmp');
    newIds.push(id);
    const norm = normalizeTag(comp.tag);
    const spec = getComponentSpec(comp.type);
    const shouldRename =
      norm !== '' &&
      renameMap.has(norm) &&
      (spec?.role.kind === 'coil' || spec?.role.kind === 'slave_contact');
    const tag = shouldRename ? (renameMap.get(norm) ?? comp.tag) : comp.tag;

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
    renamedCoilTags,
  };
}
