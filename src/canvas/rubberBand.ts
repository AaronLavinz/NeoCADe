import { getComponentSpec } from '../model/componentSpecs';
import { getComponentWorldPins, pointKey, snapToGrid } from '../model/grid';
import {
  GRID_STEP,
  type GridPoint,
  type SheetDocument,
  type WireSegment,
} from '../model/types';
import {
  mergeCollinearWires,
  normalizeWireLine,
  routeOrthogonalL,
  type WireBendMode,
} from './wiring';

interface SplitSegment {
  readonly id: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly style: WireSegment['style'];
  readonly customColor?: string;
}

function makeWireSegment(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: WireSegment['style'],
  customColor: string | undefined
): WireSegment | null {
  const norm = normalizeWireLine({ x1, y1, x2, y2 });
  if (!norm) {
    return null;
  }
  return customColor !== undefined
    ? {
        id,
        x1: norm.x1,
        y1: norm.y1,
        x2: norm.x2,
        y2: norm.y2,
        style,
        customColor,
      }
    : {
        id,
        x1: norm.x1,
        y1: norm.y1,
        x2: norm.x2,
        y2: norm.y2,
        style,
      };
}

function isHorizontal(seg: { readonly y1: number; readonly y2: number }): boolean {
  return seg.y1 === seg.y2;
}

/**
 * Split a wire segment at any registered split points lying strictly in its interior.
 * Preserves the original wire's ID on the first sub-segment and allocates fresh IDs for the rest.
 */
function splitWireAtPoints(
  wire: WireSegment,
  pointsByY: ReadonlyMap<number, readonly number[]>,
  pointsByX: ReadonlyMap<number, readonly number[]>,
  createId: () => string
): SplitSegment[] {
  const norm = normalizeWireLine(wire);
  if (!norm) {
    return [];
  }

  const baseProps =
    wire.customColor !== undefined
      ? { style: wire.style, customColor: wire.customColor }
      : { style: wire.style };

  if (norm.y1 === norm.y2) {
    const candidates = pointsByY.get(norm.y1);
    if (!candidates || candidates.length === 0) {
      return [{ id: wire.id, ...norm, ...baseProps }];
    }
    const cuts = candidates
      .filter((x) => x > norm.x1 && x < norm.x2)
      .sort((a, b) => a - b);
    if (cuts.length === 0) {
      return [{ id: wire.id, ...norm, ...baseProps }];
    }

    const result: SplitSegment[] = [];
    let prevX = norm.x1;
    for (let i = 0; i <= cuts.length; i++) {
      const nextX = i < cuts.length ? cuts[i]! : norm.x2;
      if (nextX === prevX) {
        continue;
      }
      result.push({
        id: result.length === 0 ? wire.id : createId(),
        x1: prevX,
        y1: norm.y1,
        x2: nextX,
        y2: norm.y1,
        ...baseProps,
      });
      prevX = nextX;
    }
    return result;
  }

  // Vertical wire
  const candidates = pointsByX.get(norm.x1);
  if (!candidates || candidates.length === 0) {
    return [{ id: wire.id, ...norm, ...baseProps }];
  }
  const cuts = candidates
    .filter((y) => y > norm.y1 && y < norm.y2)
    .sort((a, b) => a - b);
  if (cuts.length === 0) {
    return [{ id: wire.id, ...norm, ...baseProps }];
  }

  const result: SplitSegment[] = [];
  let prevY = norm.y1;
  for (let i = 0; i <= cuts.length; i++) {
    const nextY = i < cuts.length ? cuts[i]! : norm.y2;
    if (nextY === prevY) {
      continue;
    }
    result.push({
      id: result.length === 0 ? wire.id : createId(),
      x1: norm.x1,
      y1: prevY,
      x2: norm.x1,
      y2: nextY,
      ...baseProps,
    });
    prevY = nextY;
  }
  return result;
}

function isPointOnSegment(pt: GridPoint, seg: WireSegment): boolean {
  if (seg.y1 === seg.y2) {
    const minX = Math.min(seg.x1, seg.x2);
    const maxX = Math.max(seg.x1, seg.x2);
    return pt.y === seg.y1 && pt.x >= minX && pt.x <= maxX;
  }
  if (seg.x1 === seg.x2) {
    const minY = Math.min(seg.y1, seg.y2);
    const maxY = Math.max(seg.y1, seg.y2);
    return pt.x === seg.x1 && pt.y >= minY && pt.y <= maxY;
  }
  return false;
}

function isStrictInteriorPoint(pt: GridPoint, seg: WireSegment): boolean {
  if (seg.y1 === seg.y2) {
    const minX = Math.min(seg.x1, seg.x2);
    const maxX = Math.max(seg.x1, seg.x2);
    return pt.y === seg.y1 && pt.x > minX && pt.x < maxX;
  }
  if (seg.x1 === seg.x2) {
    const minY = Math.min(seg.y1, seg.y2);
    const maxY = Math.max(seg.y1, seg.y2);
    return pt.x === seg.x1 && pt.y > minY && pt.y < maxY;
  }
  return false;
}

export interface ElasticMoveOptions {
  /**
   * When true, merges collinear overlapping/contiguous wire segments after rubber-banding.
   * Typically false during live drag previews (recomputed from the initial drag snapshot)
   * and true on commit / discrete keyboard nudging.
   */
  readonly cleanup?: boolean;
}

/**
 * Pure orthogonal rubber-banding engine (KiCad / EPLAN style) for IEC 60617 integer-grid sheets.
 *
 * Moves the selected elements (components, junctions, wires, annotations) by `(dx, dy)`
 * while keeping connected wires attached strictly orthogonally:
 * - Axial motion stretches or shrinks attached wire segments.
 * - Perpendicular motion slides the attached segment if its far end is a free L-corner
 *   (degree-2 orthogonal corner with no stationary pin or junction), stretching the adjacent
 *   perpendicular segment instead of creating unnecessary staircase bends.
 * - If the far end is anchored (another component pin, a T-junction, or a dead end), an
 *   orthogonal L-bend is inserted preserving the original exit direction from the anchor.
 * - Selected wire segments that touch stationary pins or junctions keep them connected via
 *   orthogonal stubs, and unselected interior junctions on selected wires ride along with them.
 * - Zero-length collapsed segments are always removed; collinear segments are merged when
 *   `options.cleanup` is true.
 */
export function applyElasticMove(
  baseSheet: SheetDocument,
  selectedIds: readonly string[],
  dx: number,
  dy: number,
  createId: () => string,
  options?: ElasticMoveOptions
): SheetDocument {
  const sdx = snapToGrid(dx, GRID_STEP);
  const sdy = snapToGrid(dy, GRID_STEP);
  if (selectedIds.length === 0 || (sdx === 0 && sdy === 0)) {
    return baseSheet;
  }

  const idSet = new Set(selectedIds);

  // 1. Classify pins (moving vs stationary) and selected wires
  const movingPinKeys = new Set<string>();
  const stationaryPinKeys = new Set<string>();
  const allSplitPointKeys = new Set<string>();
  const allSplitPoints: GridPoint[] = [];

  const registerSplitPoint = (x: number, y: number): void => {
    const key = pointKey(x, y);
    if (!allSplitPointKeys.has(key)) {
      allSplitPointKeys.add(key);
      allSplitPoints.push({ x, y });
    }
  };

  for (const comp of baseSheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const worldPins = getComponentWorldPins(comp, spec.pins);
    const isSelected = idSet.has(comp.id);
    for (const wp of worldPins) {
      const key = pointKey(wp.x, wp.y);
      registerSplitPoint(wp.x, wp.y);
      if (isSelected) {
        movingPinKeys.add(key);
      } else {
        stationaryPinKeys.add(key);
      }
    }
  }

  const selectedWires = baseSheet.wires.filter((w) => idSet.has(w.id));
  const unselectedWires = baseSheet.wires.filter((w) => !idSet.has(w.id));

  // Unselected junctions strictly inside a selected wire (and not on a stationary pin) ride along with the wire
  const ridingJunctionIds = new Set<string>();
  for (const j of baseSheet.junctions) {
    const jKey = pointKey(j.x, j.y);
    registerSplitPoint(j.x, j.y);
    if (idSet.has(j.id) || stationaryPinKeys.has(jKey)) {
      continue;
    }
    if (selectedWires.some((w) => isStrictInteriorPoint(j, w))) {
      ridingJunctionIds.add(j.id);
    }
  }

  const movingJunctionKeys = new Set<string>();
  const stationaryJunctionKeys = new Set<string>();
  for (const j of baseSheet.junctions) {
    const key = pointKey(j.x, j.y);
    if (idSet.has(j.id) || ridingJunctionIds.has(j.id)) {
      movingJunctionKeys.add(key);
    } else {
      stationaryJunctionKeys.add(key);
    }
  }

  // Register all wire endpoints as split points (mirrors topology.ts T-junction splitting)
  for (const w of baseSheet.wires) {
    registerSplitPoint(w.x1, w.y1);
    registerSplitPoint(w.x2, w.y2);
  }

  // Build spatial index for fast interior splitting
  const pointsByY = new Map<number, number[]>();
  const pointsByX = new Map<number, number[]>();
  for (const pt of allSplitPoints) {
    let xs = pointsByY.get(pt.y);
    if (!xs) {
      xs = [];
      pointsByY.set(pt.y, xs);
    }
    xs.push(pt.x);

    let ys = pointsByX.get(pt.x);
    if (!ys) {
      ys = [];
      pointsByX.set(pt.x, ys);
    }
    ys.push(pt.y);
  }

  // 2. Collect all directly moving vertex keys (selected pins, selected/riding junctions, selected wire endpoints)
  const directlyMovingKeys = new Set<string>([
    ...movingPinKeys,
    ...movingJunctionKeys,
  ]);
  for (const w of selectedWires) {
    // Only mark endpoints of selected wires as moving if they aren't anchored to a stationary pin/junction;
    // stationary anchors on selected wires are kept connected via orthogonal stubs below.
    const k1 = pointKey(w.x1, w.y1);
    const k2 = pointKey(w.x2, w.y2);
    if (!stationaryPinKeys.has(k1) && !stationaryJunctionKeys.has(k1)) {
      directlyMovingKeys.add(k1);
    }
    if (!stationaryPinKeys.has(k2) && !stationaryJunctionKeys.has(k2)) {
      directlyMovingKeys.add(k2);
    }
  }

  // 3. Split unselected wires at all interior pins, junctions, and wire endpoints
  const splitUnselected: SplitSegment[] = [];
  for (const w of unselectedWires) {
    splitUnselected.push(...splitWireAtPoints(w, pointsByY, pointsByX, createId));
  }

  // 4. Build adjacency list of unselected split segments to identify free L-corners
  interface IncidentEdge {
    readonly seg: SplitSegment;
    readonly otherKey: string;
    readonly horizontal: boolean;
  }

  const adjacency = new Map<string, IncidentEdge[]>();
  const addAdjacency = (key: string, edge: IncidentEdge): void => {
    let list = adjacency.get(key);
    if (!list) {
      list = [];
      adjacency.set(key, list);
    }
    list.push(edge);
  };

  for (const seg of splitUnselected) {
    const k1 = pointKey(seg.x1, seg.y1);
    const k2 = pointKey(seg.x2, seg.y2);
    const horiz = isHorizontal(seg);
    addAdjacency(k1, { seg, otherKey: k2, horizontal: horiz });
    addAdjacency(k2, { seg, otherKey: k1, horizontal: horiz });
  }

  // 5. Compute vertex displacements for all vertices in the unselected wire graph
  const vertexDelta = new Map<string, { readonly dx: number; readonly dy: number }>();
  // Track explicit JunctionNodes that relocate due to 3-way T-junction sliding along a bus
  const slidJunctionTarget = new Map<string, GridPoint>();

  for (const key of directlyMovingKeys) {
    vertexDelta.set(key, { dx: sdx, dy: sdy });
  }

  const parsePointKey = (key: string): GridPoint => {
    const comma = key.indexOf(',');
    return {
      x: Number(key.slice(0, comma)),
      y: Number(key.slice(comma + 1)),
    };
  };

  const hasPerpendicularEdgeAt = (key: string, busIsHorizontal: boolean): boolean => {
    const list = adjacency.get(key);
    if (!list) {
      return false;
    }
    return list.some((e) => e.horizontal !== busIsHorizontal);
  };

  for (const [vKey, edges] of adjacency.entries()) {
    if (directlyMovingKeys.has(vKey) || stationaryPinKeys.has(vKey)) {
      continue;
    }

    // Case A: Free L-corner (degree 2, perpendicular, no explicit stationary junction)
    if (edges.length === 2 && !stationaryJunctionKeys.has(vKey)) {
      const e0 = edges[0]!;
      const e1 = edges[1]!;
      if (e0.horizontal === e1.horizontal) {
        continue;
      }

      const horizEdge = e0.horizontal ? e0 : e1;
      const vertEdge = e0.horizontal ? e1 : e0;

      // Slide horizontally if the vertical wire's other end is directly moving;
      // slide vertically if the horizontal wire's other end is directly moving.
      const fdx = directlyMovingKeys.has(vertEdge.otherKey) ? sdx : 0;
      const fdy = directlyMovingKeys.has(horizEdge.otherKey) ? sdy : 0;

      if (fdx !== 0 || fdy !== 0) {
        vertexDelta.set(vKey, { dx: fdx, dy: fdy });
      }
      continue;
    }

    // Case B: Clean 3-way T-junction (2 collinear bus segments + 1 perpendicular moving stem)
    // Slide the T-junction along the collinear bus axis so the stem stays straight without a 90° dogleg.
    if (edges.length === 3) {
      const horizEdges = edges.filter((e) => e.horizontal);
      const vertEdges = edges.filter((e) => !e.horizontal);

      if (horizEdges.length === 2 && vertEdges.length === 1 && sdx !== 0) {
        const stem = vertEdges[0]!;
        const busA = horizEdges[0]!;
        const busB = horizEdges[1]!;
        if (
          directlyMovingKeys.has(stem.otherKey) &&
          !directlyMovingKeys.has(busA.otherKey) &&
          !directlyMovingKeys.has(busB.otherKey)
        ) {
          vertexDelta.set(vKey, { dx: sdx, dy: 0 });
          if (stationaryJunctionKeys.has(vKey)) {
            const pt = parsePointKey(vKey);
            const ptA = parsePointKey(busA.otherKey);
            const ptB = parsePointKey(busB.otherKey);
            const minX = Math.min(ptA.x, ptB.x);
            const maxX = Math.max(ptA.x, ptB.x);
            const nx = pt.x + sdx;
            if (nx > minX && nx < maxX) {
              slidJunctionTarget.set(vKey, { x: nx, y: pt.y });
            } else if (nx >= maxX && hasPerpendicularEdgeAt(pointKey(maxX, pt.y), true)) {
              slidJunctionTarget.set(vKey, { x: maxX, y: pt.y });
            } else if (nx <= minX && hasPerpendicularEdgeAt(pointKey(minX, pt.y), true)) {
              slidJunctionTarget.set(vKey, { x: minX, y: pt.y });
            } else {
              slidJunctionTarget.set(vKey, { x: nx, y: pt.y });
            }
          }
        }
      } else if (vertEdges.length === 2 && horizEdges.length === 1 && sdy !== 0) {
        const stem = horizEdges[0]!;
        const busA = vertEdges[0]!;
        const busB = vertEdges[1]!;
        if (
          directlyMovingKeys.has(stem.otherKey) &&
          !directlyMovingKeys.has(busA.otherKey) &&
          !directlyMovingKeys.has(busB.otherKey)
        ) {
          vertexDelta.set(vKey, { dx: 0, dy: sdy });
          if (stationaryJunctionKeys.has(vKey)) {
            const pt = parsePointKey(vKey);
            const ptA = parsePointKey(busA.otherKey);
            const ptB = parsePointKey(busB.otherKey);
            const minY = Math.min(ptA.y, ptB.y);
            const maxY = Math.max(ptA.y, ptB.y);
            const ny = pt.y + sdy;
            if (ny > minY && ny < maxY) {
              slidJunctionTarget.set(vKey, { x: pt.x, y: ny });
            } else if (ny >= maxY && hasPerpendicularEdgeAt(pointKey(pt.x, maxY), false)) {
              slidJunctionTarget.set(vKey, { x: pt.x, y: maxY });
            } else if (ny <= minY && hasPerpendicularEdgeAt(pointKey(pt.x, minY), false)) {
              slidJunctionTarget.set(vKey, { x: pt.x, y: minY });
            } else {
              slidJunctionTarget.set(vKey, { x: pt.x, y: ny });
            }
          }
        }
      }
    }
  }

  // 6. Reconstruct wires:
  //    (a) Selected wires move rigidly + orthogonal stubs to any stationary pin/junction they touched
  const nextWires: WireSegment[] = [];

  for (const w of selectedWires) {
    const moved = makeWireSegment(
      w.id,
      w.x1 + sdx,
      w.y1 + sdy,
      w.x2 + sdx,
      w.y2 + sdy,
      w.style,
      w.customColor
    );
    if (moved) {
      nextWires.push(moved);
    }

    // Keep stationary pins and unselected junctions touching this selected wire attached via orthogonal stubs
    const stubBend: WireBendMode = isHorizontal(w) ? 'vh' : 'hv';
    const handledAnchors = new Set<string>();

    const emitStubIfTouched = (pt: GridPoint) => {
      const key = pointKey(pt.x, pt.y);
      if (handledAnchors.has(key)) {
        return;
      }
      if (!isPointOnSegment(pt, w)) {
        return;
      }
      handledAnchors.add(key);
      const stubLines = routeOrthogonalL(
        pt,
        { x: pt.x + sdx, y: pt.y + sdy },
        stubBend
      );
      for (const line of stubLines) {
        const seg = makeWireSegment(
          createId(),
          line.x1,
          line.y1,
          line.x2,
          line.y2,
          w.style,
          w.customColor
        );
        if (seg) {
          nextWires.push(seg);
        }
      }
    };

    for (const comp of baseSheet.components) {
      if (idSet.has(comp.id)) {
        continue;
      }
      const spec = getComponentSpec(comp.type);
      if (!spec) {
        continue;
      }
      for (const wp of getComponentWorldPins(comp, spec.pins)) {
        emitStubIfTouched(wp);
      }
    }

    for (const j of baseSheet.junctions) {
      if (idSet.has(j.id) || ridingJunctionIds.has(j.id)) {
        continue;
      }
      emitStubIfTouched(j);
    }
  }

  //    (b) Unselected split segments stretch, slide, or L-bend cleanly
  for (const seg of splitUnselected) {
    const k1 = pointKey(seg.x1, seg.y1);
    const k2 = pointKey(seg.x2, seg.y2);
    const d1 = vertexDelta.get(k1) ?? { dx: 0, dy: 0 };
    const d2 = vertexDelta.get(k2) ?? { dx: 0, dy: 0 };

    const nx1 = seg.x1 + d1.dx;
    const ny1 = seg.y1 + d1.dy;
    const nx2 = seg.x2 + d2.dx;
    const ny2 = seg.y2 + d2.dy;

    // Collapsed to zero length -> drop
    if (nx1 === nx2 && ny1 === ny2) {
      continue;
    }

    // Still orthogonal (stretched, shrunk, slid, or rigid)
    if (nx1 === nx2 || ny1 === ny2) {
      const updated = makeWireSegment(
        seg.id,
        nx1,
        ny1,
        nx2,
        ny2,
        seg.style,
        seg.customColor
      );
      if (updated) {
        nextWires.push(updated);
      }
      continue;
    }

    // Anchored perpendicular move -> insert an orthogonal L-bend exiting the anchor along the original axis
    const p1Fixed = d1.dx === 0 && d1.dy === 0;
    const anchor: GridPoint = p1Fixed ? { x: nx1, y: ny1 } : { x: nx2, y: ny2 };
    const target: GridPoint = p1Fixed ? { x: nx2, y: ny2 } : { x: nx1, y: ny1 };
    const bendMode: WireBendMode = isHorizontal(seg) ? 'hv' : 'vh';

    const routed = routeOrthogonalL(anchor, target, bendMode);
    for (let i = 0; i < routed.length; i++) {
      const line = routed[i]!;
      const piece = makeWireSegment(
        i === 0 ? seg.id : createId(),
        line.x1,
        line.y1,
        line.x2,
        line.y2,
        seg.style,
        seg.customColor
      );
      if (piece) {
        nextWires.push(piece);
      }
    }
  }

  const finalWires = options?.cleanup ? mergeCollinearWires(nextWires) : nextWires;

  // 7. Apply rigid translation to selected components, selected/riding/slid junctions, and selected annotations
  const seenJunctionKeys = new Set<string>();
  const nextJunctions = baseSheet.junctions.flatMap((j) => {
    let nextJ = j;
    if (idSet.has(j.id) || ridingJunctionIds.has(j.id)) {
      nextJ = { ...j, x: j.x + sdx, y: j.y + sdy };
    } else {
      const slid = slidJunctionTarget.get(pointKey(j.x, j.y));
      if (slid) {
        nextJ = { ...j, x: slid.x, y: slid.y };
      }
    }
    const key = pointKey(nextJ.x, nextJ.y);
    if (seenJunctionKeys.has(key)) {
      return [];
    }
    seenJunctionKeys.add(key);
    return [nextJ];
  });

  return {
    ...baseSheet,
    components: baseSheet.components.map((c) =>
      idSet.has(c.id)
        ? {
            ...c,
            position: {
              x: c.position.x + sdx,
              y: c.position.y + sdy,
            },
          }
        : c
    ),
    wires: finalWires,
    junctions: nextJunctions,
    annotations: baseSheet.annotations.map((a) => {
      if (!idSet.has(a.id)) {
        return a;
      }
      if (a.kind === 'text') {
        return { ...a, x: a.x + sdx, y: a.y + sdy };
      }
      return {
        ...a,
        x1: a.x1 + sdx,
        y1: a.y1 + sdy,
        x2: a.x2 + sdx,
        y2: a.y2 + sdy,
      };
    }),
  };
}
