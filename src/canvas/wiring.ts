import {
  GRID_STEP,
  THREE_PHASE_PITCH,
  type GridPoint,
  type JunctionNode,
  type WireSegment,
  type WireStyle,
} from '../model/types';
import { pointKey, snapToGrid } from '../model/grid';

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
