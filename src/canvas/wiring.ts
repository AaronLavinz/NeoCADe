import {
  GRID_STEP,
  THREE_PHASE_PITCH,
  type ComponentInstance,
  type GridPoint,
  type JunctionNode,
  type SheetDocument,
  type WireSegment,
  type WireStyle,
} from '../model/types';
import { getComponentSpec } from '../model/componentSpecs';
import { getComponentWorldPins, pointKey, snapToGrid } from '../model/grid';

export type WireBendMode = 'hv' | 'vh';

export interface WireLine {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * Normalize a wire segment so horizontal segments satisfy x1 < x2
 * and vertical segments satisfy y1 < y2.
 */
export function normalizeWireLine(line: WireLine): WireLine | null {
  const x1 = snapToGrid(line.x1, GRID_STEP);
  const y1 = snapToGrid(line.y1, GRID_STEP);
  const x2 = snapToGrid(line.x2, GRID_STEP);
  const y2 = snapToGrid(line.y2, GRID_STEP);

  if (x1 === x2 && y1 === y2) {
    return null;
  }
  if (x1 !== x2 && y1 !== y2) {
    return null;
  }
  if (y1 === y2) {
    return x1 < x2 ? { x1, y1, x2, y2 } : { x1: x2, y1, x2: x1, y2 };
  }
  return y1 < y2 ? { x1, y1, x2, y2 } : { x1, y1: y2, x2, y2: y1 };
}

/**
 * Route an orthogonal L-shaped path (1 or 2 segments) between two grid points.
 * - `hv`: horizontal first, then vertical
 * - `vh`: vertical first, then horizontal
 */
export function routeOrthogonalL(
  start: GridPoint,
  end: GridPoint,
  bendMode: WireBendMode
): WireLine[] {
  const x1 = snapToGrid(start.x, GRID_STEP);
  const y1 = snapToGrid(start.y, GRID_STEP);
  const x2 = snapToGrid(end.x, GRID_STEP);
  const y2 = snapToGrid(end.y, GRID_STEP);

  if (x1 === x2 && y1 === y2) {
    return [];
  }
  if (x1 === x2 || y1 === y2) {
    return [{ x1, y1, x2, y2 }];
  }

  if (bendMode === 'hv') {
    return [
      { x1, y1, x2, y2: y1 },
      { x1: x2, y1, x2, y2 },
    ];
  }

  return [
    { x1, y1, x2: x1, y2 },
    { x1, y1: y2, x2, y2 },
  ];
}

/**
 * Route a 3-phase parallel bus (3 conductors spaced by THREE_PHASE_PITCH = 20 units).
 * Guarantees all coordinates stay on the integer grid and L-bends never cross each other.
 */
export function routeBus3F(
  start: GridPoint,
  end: GridPoint,
  bendMode: WireBendMode
): WireLine[] {
  const x1 = snapToGrid(start.x, GRID_STEP);
  const y1 = snapToGrid(start.y, GRID_STEP);
  const x2 = snapToGrid(end.x, GRID_STEP);
  const y2 = snapToGrid(end.y, GRID_STEP);

  if (x1 === x2 && y1 === y2) {
    return [];
  }

  const lines: WireLine[] = [];
  const offsets = [0, THREE_PHASE_PITCH, THREE_PHASE_PITCH * 2] as const;

  // Purely vertical run: 3 parallel vertical lines spaced horizontally
  if (x1 === x2) {
    for (const off of offsets) {
      lines.push({ x1: x1 + off, y1, x2: x1 + off, y2 });
    }
    return lines;
  }

  // Purely horizontal run: 3 parallel horizontal lines spaced vertically
  if (y1 === y2) {
    for (const off of offsets) {
      lines.push({ x1, y1: y1 + off, x2, y2: y1 + off });
    }
    return lines;
  }

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (bendMode === 'vh') {
    // Start vertical from horizontal 3-pole pins (x1 + off, y1), turn horizontal toward x2
    // Order the horizontal tracks so inner/outer tracks never cross at the bend
    const reverseHorizontalOrder = (dx > 0 && dy > 0) || (dx < 0 && dy < 0);
    for (let i = 0; i < offsets.length; i++) {
      const xOff = offsets[i]!;
      const yIdx = reverseHorizontalOrder ? 2 - i : i;
      const yOff = offsets[yIdx]!;
      const elbowX = x1 + xOff;
      const elbowY = y2 + yOff;
      if (y1 !== elbowY) {
        lines.push({ x1: elbowX, y1, x2: elbowX, y2: elbowY });
      }
      if (elbowX !== x2) {
        lines.push({ x1: elbowX, y1: elbowY, x2, y2: elbowY });
      }
    }
    return lines;
  }

  // bendMode === 'hv': start horizontal from vertical 3-pole pins (x1, y1 + off), turn vertical toward y2
  const reverseVerticalOrder = (dx > 0 && dy > 0) || (dx < 0 && dy < 0);
  for (let i = 0; i < offsets.length; i++) {
    const yOff = offsets[i]!;
    const xIdx = reverseVerticalOrder ? 2 - i : i;
    const xOff = offsets[xIdx]!;
    const elbowX = x2 + xOff;
    const elbowY = y1 + yOff;
    if (x1 !== elbowX) {
      lines.push({ x1, y1: elbowY, x2: elbowX, y2: elbowY });
    }
    if (elbowY !== y2) {
      lines.push({ x1: elbowX, y1: elbowY, x2: elbowX, y2 });
    }
  }
  return lines;
}

/**
 * Merge overlapping or contiguous collinear wire segments that share the same
 * orientation, coordinate line, style, and customColor.
 */
export function mergeCollinearWires(
  wires: readonly WireSegment[]
): WireSegment[] {
  interface IntervalItem {
    readonly id: string;
    readonly start: number;
    readonly end: number;
    readonly style: WireStyle;
    readonly customColor?: string;
  }

  const horizontalGroups = new Map<string, { y: number; items: IntervalItem[] }>();
  const verticalGroups = new Map<string, { x: number; items: IntervalItem[] }>();

  for (const wire of wires) {
    const norm = normalizeWireLine(wire);
    if (!norm) {
      continue;
    }
    const styleKey = `${wire.style}|${wire.customColor ?? ''}`;
    const item: IntervalItem =
      wire.customColor !== undefined
        ? {
            id: wire.id,
            start: norm.y1 === norm.y2 ? norm.x1 : norm.y1,
            end: norm.y1 === norm.y2 ? norm.x2 : norm.y2,
            style: wire.style,
            customColor: wire.customColor,
          }
        : {
            id: wire.id,
            start: norm.y1 === norm.y2 ? norm.x1 : norm.y1,
            end: norm.y1 === norm.y2 ? norm.x2 : norm.y2,
            style: wire.style,
          };

    if (norm.y1 === norm.y2) {
      const key = `H:${norm.y1}:${styleKey}`;
      const group = horizontalGroups.get(key);
      if (group) {
        group.items.push(item);
      } else {
        horizontalGroups.set(key, { y: norm.y1, items: [item] });
      }
    } else {
      const key = `V:${norm.x1}:${styleKey}`;
      const group = verticalGroups.get(key);
      if (group) {
        group.items.push(item);
      } else {
        verticalGroups.set(key, { x: norm.x1, items: [item] });
      }
    }
  }

  const result: WireSegment[] = [];

  const mergeIntervals = (items: IntervalItem[]): IntervalItem[] => {
    const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
    const merged: IntervalItem[] = [];
    for (const cur of sorted) {
      const prev = merged[merged.length - 1];
      if (prev && cur.start <= prev.end) {
        merged[merged.length - 1] =
          prev.customColor !== undefined
            ? {
                id: prev.id,
                start: prev.start,
                end: Math.max(prev.end, cur.end),
                style: prev.style,
                customColor: prev.customColor,
              }
            : {
                id: prev.id,
                start: prev.start,
                end: Math.max(prev.end, cur.end),
                style: prev.style,
              };
      } else {
        merged.push(cur);
      }
    }
    return merged;
  };

  for (const { y, items } of horizontalGroups.values()) {
    for (const m of mergeIntervals(items)) {
      if (m.customColor !== undefined) {
        result.push({
          id: m.id,
          x1: m.start,
          y1: y,
          x2: m.end,
          y2: y,
          style: m.style,
          customColor: m.customColor,
        });
      } else {
        result.push({
          id: m.id,
          x1: m.start,
          y1: y,
          x2: m.end,
          y2: y,
          style: m.style,
        });
      }
    }
  }

  for (const { x, items } of verticalGroups.values()) {
    for (const m of mergeIntervals(items)) {
      if (m.customColor !== undefined) {
        result.push({
          id: m.id,
          x1: x,
          y1: m.start,
          x2: x,
          y2: m.end,
          style: m.style,
          customColor: m.customColor,
        });
      } else {
        result.push({
          id: m.id,
          x1: x,
          y1: m.start,
          x2: x,
          y2: m.end,
          style: m.style,
        });
      }
    }
  }

  return result;
}

function isStrictInteriorPointOfWire(pt: GridPoint, wire: WireLine): boolean {
  if (wire.y1 === wire.y2) {
    const minX = Math.min(wire.x1, wire.x2);
    const maxX = Math.max(wire.x1, wire.x2);
    return pt.y === wire.y1 && pt.x > minX && pt.x < maxX;
  }
  if (wire.x1 === wire.x2) {
    const minY = Math.min(wire.y1, wire.y2);
    const maxY = Math.max(wire.y1, wire.y2);
    return pt.x === wire.x1 && pt.y > minY && pt.y < maxY;
  }
  return false;
}

function isHorizontal(wire: WireLine): boolean {
  return wire.y1 === wire.y2;
}

/**
 * Detect automatic T-junction points when new wires are added to existing wires.
 * Per IEC 60617:
 * - If an endpoint of wire A lands strictly inside a perpendicular wire B -> create JunctionNode.
 * - If two perpendicular wires cross strictly in the interior of both -> NO JunctionNode.
 */
export function detectAutoTJunctions(
  existingWires: readonly WireSegment[],
  newWires: readonly WireLine[],
  existingJunctions: readonly JunctionNode[],
  createId: () => string
): JunctionNode[] {
  const existingKeys = new Set(existingJunctions.map((j) => pointKey(j.x, j.y)));
  const added: JunctionNode[] = [];

  const maybeAdd = (pt: GridPoint) => {
    const key = pointKey(pt.x, pt.y);
    if (existingKeys.has(key)) {
      return;
    }
    existingKeys.add(key);
    added.push({ id: createId(), x: pt.x, y: pt.y });
  };

  for (const nw of newWires) {
    const nwHoriz = isHorizontal(nw);
    const nwEndpoints: readonly GridPoint[] = [
      { x: nw.x1, y: nw.y1 },
      { x: nw.x2, y: nw.y2 },
    ];

    for (const ew of existingWires) {
      const ewHoriz = isHorizontal(ew);
      if (nwHoriz === ewHoriz) {
        continue;
      }

      // Case 1: endpoint of new wire hits interior of existing perpendicular wire
      for (const ep of nwEndpoints) {
        if (isStrictInteriorPointOfWire(ep, ew)) {
          maybeAdd(ep);
        }
      }

      // Case 2: endpoint of existing wire lies strictly inside new perpendicular wire
      const ewEndpoints: readonly GridPoint[] = [
        { x: ew.x1, y: ew.y1 },
        { x: ew.x2, y: ew.y2 },
      ];
      for (const ep of ewEndpoints) {
        if (isStrictInteriorPointOfWire(ep, nw)) {
          maybeAdd(ep);
        }
      }
    }
  }

  return [...existingJunctions, ...added];
}

/**
 * Toggle a JunctionNode at an exact grid coordinate.
 */
export function toggleJunctionAt(
  junctions: readonly JunctionNode[],
  point: GridPoint,
  createId: () => string
): JunctionNode[] {
  const gx = snapToGrid(point.x, GRID_STEP);
  const gy = snapToGrid(point.y, GRID_STEP);
  const exists = junctions.some((j) => j.x === gx && j.y === gy);
  if (exists) {
    return junctions.filter((j) => !(j.x === gx && j.y === gy));
  }
  return [...junctions, { id: createId(), x: gx, y: gy }];
}

export interface LooseWireEndpoint {
  readonly wireId: string;
  readonly x: number;
  readonly y: number;
  readonly style: WireStyle;
  readonly customColor?: string;
}

export interface WireTrimPlan {
  readonly wireId: string;
  readonly start: GridPoint;
  readonly anchor: GridPoint;
  readonly stopLimit: GridPoint;
  readonly newEnd: GridPoint;
  readonly removedEntireSegment: boolean;
  readonly remainingWire: WireLine | null;
}

function collectPinCoordinateKeys(
  components: readonly ComponentInstance[]
): Set<string> {
  const keys = new Set<string>();
  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const pins = getComponentWorldPins(comp, spec.pins);
    for (const pin of pins) {
      keys.add(pointKey(pin.x, pin.y));
    }
  }
  return keys;
}

function isPointOnWireSegment(pt: GridPoint, wire: WireLine): boolean {
  if (wire.y1 === wire.y2) {
    const minX = Math.min(wire.x1, wire.x2);
    const maxX = Math.max(wire.x1, wire.x2);
    return pt.y === wire.y1 && pt.x >= minX && pt.x <= maxX;
  }
  if (wire.x1 === wire.x2) {
    const minY = Math.min(wire.y1, wire.y2);
    const maxY = Math.max(wire.y1, wire.y2);
    return pt.x === wire.x1 && pt.y >= minY && pt.y <= maxY;
  }
  return false;
}

/**
 * Count how many distinct cardinal directions leave `pt` along any wire segment.
 * - Loose endpoint: 1
 * - Straight interior or L-corner: 2
 * - T-junction: 3
 * - 4-way cross: 4
 */
export function countWireDirectionsAtPoint(
  pt: GridPoint,
  wires: readonly WireLine[]
): number {
  let left = false;
  let right = false;
  let up = false;
  let down = false;

  for (const w of wires) {
    if (w.y1 === w.y2 && pt.y === w.y1) {
      const minX = Math.min(w.x1, w.x2);
      const maxX = Math.max(w.x1, w.x2);
      if (pt.x > minX && pt.x <= maxX) {
        left = true;
      }
      if (pt.x >= minX && pt.x < maxX) {
        right = true;
      }
    } else if (w.x1 === w.x2 && pt.x === w.x1) {
      const minY = Math.min(w.y1, w.y2);
      const maxY = Math.max(w.y1, w.y2);
      if (pt.y > minY && pt.y <= maxY) {
        up = true;
      }
      if (pt.y >= minY && pt.y < maxY) {
        down = true;
      }
    }
  }

  return (left ? 1 : 0) + (right ? 1 : 0) + (up ? 1 : 0) + (down ? 1 : 0);
}

/**
 * Remove any JunctionNode that no longer has at least 3 distinct wire directions
 * meeting at its coordinate (so no orphaned dot remains after shortening/deleting a branch).
 */
export function pruneOrphanedJunctions(
  wires: readonly WireSegment[],
  junctions: readonly JunctionNode[]
): JunctionNode[] {
  return junctions.filter((j) => countWireDirectionsAtPoint(j, wires) >= 3);
}

/**
 * Return the loose (unconnected) endpoint(s) of a single wire segment.
 * An endpoint is loose iff it does not touch another wire segment, a JunctionNode,
 * or a component pin.
 */
export function getWireLooseEndpoints(
  wire: WireSegment,
  sheet: Pick<SheetDocument, 'components' | 'wires' | 'junctions'>,
  pinKeys?: ReadonlySet<string>,
  junctionKeys?: ReadonlySet<string>
): LooseWireEndpoint[] {
  const pins = pinKeys ?? collectPinCoordinateKeys(sheet.components);
  const junctions =
    junctionKeys ?? new Set(sheet.junctions.map((j) => pointKey(j.x, j.y)));

  const endpoints: readonly GridPoint[] = [
    { x: wire.x1, y: wire.y1 },
    { x: wire.x2, y: wire.y2 },
  ];

  const loose: LooseWireEndpoint[] = [];
  for (const ep of endpoints) {
    const key = pointKey(ep.x, ep.y);
    if (pins.has(key) || junctions.has(key)) {
      continue;
    }
    const touchesOtherWire = sheet.wires.some(
      (other) => other.id !== wire.id && isPointOnWireSegment(ep, other)
    );
    if (!touchesOtherWire) {
      loose.push(
        wire.customColor !== undefined
          ? {
              wireId: wire.id,
              x: ep.x,
              y: ep.y,
              style: wire.style,
              customColor: wire.customColor,
            }
          : {
              wireId: wire.id,
              x: ep.x,
              y: ep.y,
              style: wire.style,
            }
      );
    }
  }
  return loose;
}

/**
 * Compute all loose endpoints across a given set of selected wire IDs.
 */
export function getSelectedWiresLooseEndpoints(
  sheet: Pick<SheetDocument, 'components' | 'wires' | 'junctions'>,
  selectedIds: readonly string[]
): LooseWireEndpoint[] {
  if (selectedIds.length === 0) {
    return [];
  }
  const selectedSet = new Set(selectedIds);
  const pinKeys = collectPinCoordinateKeys(sheet.components);
  const junctionKeys = new Set(sheet.junctions.map((j) => pointKey(j.x, j.y)));

  const result: LooseWireEndpoint[] = [];
  for (const wire of sheet.wires) {
    if (!selectedSet.has(wire.id)) {
      continue;
    }
    result.push(...getWireLooseEndpoints(wire, sheet, pinKeys, junctionKeys));
  }
  return result;
}

/**
 * Compute all endpoints (both loose and connected to pins/junctions/other wires)
 * across a given set of selected wire IDs. Deduplicated by coordinate so shared
 * vertices of multiple selected wires render a single handle.
 */
export function getSelectedWiresEndpoints(
  sheet: Pick<SheetDocument, 'wires'>,
  selectedIds: readonly string[]
): LooseWireEndpoint[] {
  if (selectedIds.length === 0) {
    return [];
  }
  const selectedSet = new Set(selectedIds);
  const seenPoints = new Set<string>();
  const result: LooseWireEndpoint[] = [];

  for (const wire of sheet.wires) {
    if (!selectedSet.has(wire.id)) {
      continue;
    }
    const endpoints: readonly GridPoint[] = [
      { x: wire.x1, y: wire.y1 },
      { x: wire.x2, y: wire.y2 },
    ];
    for (const ep of endpoints) {
      const key = pointKey(ep.x, ep.y);
      if (seenPoints.has(key)) {
        continue;
      }
      seenPoints.add(key);
      result.push(
        wire.customColor !== undefined
          ? {
              wireId: wire.id,
              x: ep.x,
              y: ep.y,
              style: wire.style,
              customColor: wire.customColor,
            }
          : {
              wireId: wire.id,
              x: ep.x,
              y: ep.y,
              style: wire.style,
            }
      );
    }
  }
  return result;
}

/**
 * If `start` is an endpoint of a wire and `target` retreats backward along
 * that wire's axis toward its other endpoint, return a trim plan clamped to the
 * nearest junction, pin, T-tap, or corner (`anchor`). Returns `null` otherwise.
 *
 * When `wireId` is provided, that exact wire is targeted even if `start` is
 * connected to a pin, junction, or another wire.
 */
export function findBacktrackTrimPlan(
  sheet: Pick<SheetDocument, 'components' | 'wires' | 'junctions'>,
  start: GridPoint,
  target: GridPoint,
  wireId?: string
): WireTrimPlan | null {
  const sx = snapToGrid(start.x, GRID_STEP);
  const sy = snapToGrid(start.y, GRID_STEP);
  const tx = snapToGrid(target.x, GRID_STEP);
  const ty = snapToGrid(target.y, GRID_STEP);

  if (sx === tx && sy === ty) {
    return null;
  }

  const startPt: GridPoint = { x: sx, y: sy };
  let wire: WireSegment | undefined;

  if (wireId !== undefined) {
    wire = sheet.wires.find((w) => w.id === wireId);
    if (!wire) {
      return null;
    }
  } else {
    const startKey = pointKey(sx, sy);
    const pinKeys = collectPinCoordinateKeys(sheet.components);
    const junctionKeys = new Set(sheet.junctions.map((j) => pointKey(j.x, j.y)));

    if (pinKeys.has(startKey) || junctionKeys.has(startKey)) {
      return null;
    }

    // Find wires that contain `startPt`
    const touchingWires = sheet.wires.filter((w) => isPointOnWireSegment(startPt, w));
    if (touchingWires.length !== 1) {
      return null;
    }

    wire = touchingWires[0]!;
  }

  const isAtStart1 = wire.x1 === sx && wire.y1 === sy;
  const isAtStart2 = wire.x2 === sx && wire.y2 === sy;
  if (!isAtStart1 && !isAtStart2) {
    return null;
  }

  const anchor: GridPoint = isAtStart1
    ? { x: wire.x2, y: wire.y2 }
    : { x: wire.x1, y: wire.y1 };

  const horiz = wire.y1 === wire.y2;
  if (horiz) {
    if (ty !== sy) {
      return null;
    }
    const dir = anchor.x < sx ? -1 : 1;
    if ((tx - sx) * dir <= 0) {
      return null;
    }

    // Closest obstacle strictly between `sx` and `anchor.x` (inclusive of `anchor.x`)
    let stopX = anchor.x;
    const isBetween = (x: number) =>
      dir === -1 ? x < sx && x >= stopX : x > sx && x <= stopX;

    for (const j of sheet.junctions) {
      if (j.y === sy && isBetween(j.x)) {
        stopX = j.x;
      }
    }
    for (const comp of sheet.components) {
      const spec = getComponentSpec(comp.type);
      if (!spec) {
        continue;
      }
      for (const pin of getComponentWorldPins(comp, spec.pins)) {
        if (pin.y === sy && isBetween(pin.x)) {
          stopX = pin.x;
        }
      }
    }
    for (const other of sheet.wires) {
      if (other.id === wire.id) {
        continue;
      }
      const endpoints: readonly GridPoint[] = [
        { x: other.x1, y: other.y1 },
        { x: other.x2, y: other.y2 },
      ];
      for (const ep of endpoints) {
        if (ep.y === sy && isBetween(ep.x)) {
          stopX = ep.x;
        }
      }
    }

    const clampedX = dir === -1 ? Math.max(tx, stopX) : Math.min(tx, stopX);
    if (clampedX === sx) {
      return null;
    }

    const newEnd: GridPoint = { x: clampedX, y: sy };
    const removedEntireSegment = clampedX === anchor.x;
    const remainingWire = removedEntireSegment
      ? null
      : normalizeWireLine({ x1: anchor.x, y1: sy, x2: clampedX, y2: sy });

    return {
      wireId: wire.id,
      start: startPt,
      anchor,
      stopLimit: { x: stopX, y: sy },
      newEnd,
      removedEntireSegment,
      remainingWire,
    };
  }

  // Vertical segment
  if (tx !== sx) {
    return null;
  }
  const dir = anchor.y < sy ? -1 : 1;
  if ((ty - sy) * dir <= 0) {
    return null;
  }

  let stopY = anchor.y;
  const isBetween = (y: number) =>
    dir === -1 ? y < sy && y >= stopY : y > sy && y <= stopY;

  for (const j of sheet.junctions) {
    if (j.x === sx && isBetween(j.y)) {
      stopY = j.y;
    }
  }
  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    for (const pin of getComponentWorldPins(comp, spec.pins)) {
      if (pin.x === sx && isBetween(pin.y)) {
        stopY = pin.y;
      }
    }
  }
  for (const other of sheet.wires) {
    if (other.id === wire.id) {
      continue;
    }
    const endpoints: readonly GridPoint[] = [
      { x: other.x1, y: other.y1 },
      { x: other.x2, y: other.y2 },
    ];
    for (const ep of endpoints) {
      if (ep.x === sx && isBetween(ep.y)) {
        stopY = ep.y;
      }
    }
  }

  const clampedY = dir === -1 ? Math.max(ty, stopY) : Math.min(ty, stopY);
  if (clampedY === sy) {
    return null;
  }

  const newEnd: GridPoint = { x: sx, y: clampedY };
  const removedEntireSegment = clampedY === anchor.y;
  const remainingWire = removedEntireSegment
    ? null
    : normalizeWireLine({ x1: sx, y1: anchor.y, x2: sx, y2: clampedY });

  return {
    wireId: wire.id,
    start: startPt,
    anchor,
    stopLimit: { x: sx, y: stopY },
    newEnd,
    removedEntireSegment,
    remainingWire,
  };
}

/**
 * Select the full connected net of wire segments and junction nodes reachable from
 * `startId` (a wire ID or junction ID).
 *
 * Connectivity mirrors electrical topology (`extractTopology`):
 * - Wires connect through shared endpoints (L-bends, collinear joins, multi-way nodes),
 *   T-junctions (one wire's endpoint touching the interior of another wire), explicit
 *   `JunctionNode`s (including 4-way crosses with a dot), and shared component pins.
 * - Perpendicular crossings (`+`) without an explicit `JunctionNode`, wire endpoint, or
 *   component pin at the intersection do NOT connect.
 * - All `JunctionNode`s lying on any selected wire are included in the returned IDs.
 */
export function selectConnectedWireChain(
  sheet: Pick<SheetDocument, 'components' | 'wires' | 'junctions'>,
  startId: string
): string[] {
  const wireById = new Map<string, WireSegment>();
  for (const w of sheet.wires) {
    wireById.set(w.id, w);
  }

  const junctionById = new Map<string, JunctionNode>();
  const pointToJunctions = new Map<string, string[]>();
  for (const j of sheet.junctions) {
    junctionById.set(j.id, j);
    const key = pointKey(j.x, j.y);
    const list = pointToJunctions.get(key);
    if (list) {
      list.push(j.id);
    } else {
      pointToJunctions.set(key, [j.id]);
    }
  }

  const startWire = wireById.get(startId);
  const startJunction = startWire ? undefined : junctionById.get(startId);
  if (!startWire && !startJunction) {
    return [];
  }

  // Collect all valid connection points: wire endpoints, explicit junctions, and component pins.
  // Pure perpendicular crossings without any of these are excluded, preserving IEC 60617 isolation.
  const connectionPointKeys = new Set<string>();
  const pointsByY = new Map<number, GridPoint[]>();
  const pointsByX = new Map<number, GridPoint[]>();

  const registerPoint = (x: number, y: number): void => {
    const key = pointKey(x, y);
    if (connectionPointKeys.has(key)) {
      return;
    }
    connectionPointKeys.add(key);
    const pt: GridPoint = { x, y };

    const row = pointsByY.get(y);
    if (row) {
      row.push(pt);
    } else {
      pointsByY.set(y, [pt]);
    }

    const col = pointsByX.get(x);
    if (col) {
      col.push(pt);
    } else {
      pointsByX.set(x, [pt]);
    }
  };

  for (const w of sheet.wires) {
    registerPoint(w.x1, w.y1);
    registerPoint(w.x2, w.y2);
  }
  for (const j of sheet.junctions) {
    registerPoint(j.x, j.y);
  }
  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const pins = getComponentWorldPins(comp, spec.pins);
    for (const pin of pins) {
      registerPoint(pin.x, pin.y);
    }
  }

  // Build bipartite incidence between wires and connection points.
  const wireToPoints = new Map<string, string[]>();
  const pointToWires = new Map<string, string[]>();

  const linkWirePoint = (wireId: string, key: string): void => {
    const wPts = wireToPoints.get(wireId);
    if (wPts) {
      wPts.push(key);
    } else {
      wireToPoints.set(wireId, [key]);
    }
    const pWires = pointToWires.get(key);
    if (pWires) {
      pWires.push(wireId);
    } else {
      pointToWires.set(key, [wireId]);
    }
  };

  for (const w of sheet.wires) {
    if (w.y1 === w.y2) {
      const minX = Math.min(w.x1, w.x2);
      const maxX = Math.max(w.x1, w.x2);
      const candidates = pointsByY.get(w.y1);
      if (!candidates) {
        continue;
      }
      for (const pt of candidates) {
        if (pt.x >= minX && pt.x <= maxX) {
          linkWirePoint(w.id, pointKey(pt.x, pt.y));
        }
      }
    } else if (w.x1 === w.x2) {
      const minY = Math.min(w.y1, w.y2);
      const maxY = Math.max(w.y1, w.y2);
      const candidates = pointsByX.get(w.x1);
      if (!candidates) {
        continue;
      }
      for (const pt of candidates) {
        if (pt.y >= minY && pt.y <= maxY) {
          linkWirePoint(w.id, pointKey(pt.x, pt.y));
        }
      }
    }
  }

  // BFS over connected wires and junctions.
  const selectedIds = new Set<string>();
  const visitedWires = new Set<string>();
  const visitedPoints = new Set<string>();
  const wireQueue: string[] = [];

  const visitPoint = (key: string): void => {
    if (visitedPoints.has(key)) {
      return;
    }
    visitedPoints.add(key);

    const jIds = pointToJunctions.get(key);
    if (jIds) {
      for (const jId of jIds) {
        selectedIds.add(jId);
      }
    }

    const neighbors = pointToWires.get(key);
    if (neighbors) {
      for (const nextWireId of neighbors) {
        if (!visitedWires.has(nextWireId)) {
          visitedWires.add(nextWireId);
          selectedIds.add(nextWireId);
          wireQueue.push(nextWireId);
        }
      }
    }
  };

  if (startWire) {
    visitedWires.add(startWire.id);
    selectedIds.add(startWire.id);
    wireQueue.push(startWire.id);
  } else if (startJunction) {
    selectedIds.add(startJunction.id);
    visitPoint(pointKey(startJunction.x, startJunction.y));
  }

  while (wireQueue.length > 0) {
    const currentWireId = wireQueue.shift()!;
    const pts = wireToPoints.get(currentWireId);
    if (!pts) {
      continue;
    }
    for (const ptKey of pts) {
      visitPoint(ptKey);
    }
  }

  return Array.from(selectedIds);
}
