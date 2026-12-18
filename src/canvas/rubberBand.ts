import { getComponentSpec } from '../model/componentSpecs';
import {
  getComponentWorldPins,
  pointKey,
  snapToGrid,
  transformPinOffset,
} from '../model/grid';
import {
  GRID_STEP,
  type ComponentInstance,
  type GridPoint,
  type Rotation,
  type SheetDocument,
  type WireSegment,
} from '../model/types';
import {
  mergeCollinearWires,
  normalizeWireLine,
  routeOrthogonalL,
  type WireBendMode,
  type WireLine,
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

interface PinOutwardInfo {
  readonly dx: -1 | 0 | 1;
  readonly dy: -1 | 0 | 1;
  readonly componentId: string;
}

interface ComponentBodyBox {
  readonly componentId: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly clearLeftX: number;
  readonly clearRightX: number;
  readonly clearTopY: number;
  readonly clearBottomY: number;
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

/**
 * Build post-move pin outward exit vectors, all post-move pin coordinates, and interior
 * component body obstacle boxes.
 * Interior boxes exclude the pin boundary lines themselves so wires entering cleanly from
 * outside are never blocked, while wires cutting *through* a component body are detected.
 */
function buildPostMoveObstacles(
  movedComponents: readonly ComponentInstance[]
): {
  readonly pinOutwardMap: ReadonlyMap<string, PinOutwardInfo>;
  readonly allPins: readonly GridPoint[];
  readonly bodyByComponentId: ReadonlyMap<string, ComponentBodyBox>;
  readonly bodies: readonly ComponentBodyBox[];
} {
  const pinOutwardMap = new Map<string, PinOutwardInfo>();
  const allPins: GridPoint[] = [];
  const seenPinKeys = new Set<string>();
  const bodyByComponentId = new Map<string, ComponentBodyBox>();
  const bodies: ComponentBodyBox[] = [];

  for (const comp of movedComponents) {
    const spec = getComponentSpec(comp.type);
    if (!spec || spec.pins.length === 0) {
      continue;
    }

    const worldPins = getComponentWorldPins(comp, spec.pins);

    let minX = worldPins[0]!.x;
    let maxX = worldPins[0]!.x;
    let minY = worldPins[0]!.y;
    let maxY = worldPins[0]!.y;
    for (const wp of worldPins) {
      if (wp.x < minX) minX = wp.x;
      if (wp.x > maxX) maxX = wp.x;
      if (wp.y < minY) minY = wp.y;
      if (wp.y > maxY) maxY = wp.y;
      const pk = pointKey(wp.x, wp.y);
      if (!seenPinKeys.has(pk)) {
        seenPinKeys.add(pk);
        allPins.push({ x: wp.x, y: wp.y });
      }
    }

    let localMinX = spec.pins[0]!.dx;
    let localMaxX = spec.pins[0]!.dx;
    let localMinY = spec.pins[0]!.dy;
    let localMaxY = spec.pins[0]!.dy;
    for (const lp of spec.pins) {
      if (lp.dx < localMinX) localMinX = lp.dx;
      if (lp.dx > localMaxX) localMaxX = lp.dx;
      if (lp.dy < localMinY) localMinY = lp.dy;
      if (lp.dy > localMaxY) localMaxY = lp.dy;
    }

    for (let i = 0; i < worldPins.length; i++) {
      const wp = worldPins[i]!;
      const lp = spec.pins[i]!;
      const key = pointKey(wp.x, wp.y);
      if (lp.dx === 0 && lp.dy === 0) {
        continue;
      }
      let ldx: -1 | 0 | 1 = 0;
      let ldy: -1 | 0 | 1 = 0;
      // Compute outward exit vector in local (unrotated) space, then rotate/mirror into world space
      // so multi-terminal components (contactors, relays, motors) exit cleanly at 0°, 90°, 180°, 270°.
      if (spec.role.kind === 'motor' && lp.dy === localMinY && lp.dy < 0) {
        ldy = -1;
      } else if (spec.role.kind === 'motor' && lp.dy === localMaxY && lp.dy > 0) {
        ldy = 1;
      } else if (localMaxY > localMinY && (lp.dy === localMinY || lp.dy === localMaxY)) {
        ldy = lp.dy === localMinY ? -1 : 1;
      } else if (
        localMaxX > localMinX &&
        localMaxY === localMinY &&
        (lp.dx === localMinX || lp.dx === localMaxX)
      ) {
        ldx = lp.dx === localMinX ? -1 : 1;
      } else if (Math.abs(lp.dy) >= Math.abs(lp.dx)) {
        ldy = lp.dy < 0 ? -1 : 1;
      } else {
        ldx = lp.dx < 0 ? -1 : 1;
      }
      const worldOut = transformPinOffset(ldx, ldy, comp.rotation, comp.mirrorX);
      pinOutwardMap.set(key, {
        dx: Math.sign(worldOut.x) as -1 | 0 | 1,
        dy: Math.sign(worldOut.y) as -1 | 0 | 1,
        componentId: comp.id,
      });
    }

    if (spec.role.kind === 'source') {
      continue;
    }

    const isLocallyVertical = localMaxY > localMinY;
    const isRotated90or270 = comp.rotation === 90 || comp.rotation === 270;
    const isWorldVertical = isLocallyVertical ? !isRotated90or270 : isRotated90or270;

    let box: ComponentBodyBox;
    if (spec.role.kind === 'motor') {
      const cx = comp.position.x;
      const cy = comp.position.y;
      box = isRotated90or270
        ? {
            componentId: comp.id,
            minX: Math.min(minX + 1, cx - 18),
            maxX: Math.max(maxX - 1, cx + 18),
            minY: Math.min(minY - 10, cy - 18),
            maxY: Math.max(maxY + 10, cy + 18),
            clearLeftX: snapToGrid(Math.min(minX, cx - 20) - GRID_STEP, GRID_STEP),
            clearRightX: snapToGrid(Math.max(maxX, cx + 20) + GRID_STEP, GRID_STEP),
            clearTopY: snapToGrid(Math.min(minY, cy - 20) - 20, GRID_STEP),
            clearBottomY: snapToGrid(Math.max(maxY, cy + 20) + 20, GRID_STEP),
          }
        : {
            componentId: comp.id,
            minX: Math.min(minX - 10, cx - 18),
            maxX: Math.max(maxX + 10, cx + 18),
            minY: Math.min(minY + 1, cy - 18),
            maxY: Math.max(maxY - 1, cy + 18),
            clearLeftX: snapToGrid(Math.min(minX, cx - 20) - 20, GRID_STEP),
            clearRightX: snapToGrid(Math.max(maxX, cx + 20) + 20, GRID_STEP),
            clearTopY: snapToGrid(Math.min(minY, cy - 20) - GRID_STEP, GRID_STEP),
            clearBottomY: snapToGrid(Math.max(maxY, cy + 20) + GRID_STEP, GRID_STEP),
          };
    } else if (isWorldVertical) {
      box = {
        componentId: comp.id,
        minX: minX - 10,
        maxX: maxX + 10,
        minY: minY + 1,
        maxY: maxY - 1,
        clearLeftX: snapToGrid(minX - 20, GRID_STEP),
        clearRightX: snapToGrid(maxX + 20, GRID_STEP),
        clearTopY: snapToGrid(minY - GRID_STEP, GRID_STEP),
        clearBottomY: snapToGrid(maxY + GRID_STEP, GRID_STEP),
      };
    } else {
      box = {
        componentId: comp.id,
        minX: minX + 1,
        maxX: maxX - 1,
        minY: minY - 10,
        maxY: maxY + 10,
        clearLeftX: snapToGrid(minX - GRID_STEP, GRID_STEP),
        clearRightX: snapToGrid(maxX + GRID_STEP, GRID_STEP),
        clearTopY: snapToGrid(minY - 20, GRID_STEP),
        clearBottomY: snapToGrid(maxY + 20, GRID_STEP),
      };
    }

    bodies.push(box);
    bodyByComponentId.set(comp.id, box);
  }

  return { pinOutwardMap, allPins, bodyByComponentId, bodies };
}

function segmentIntersectsBody(line: WireLine, body: ComponentBodyBox): boolean {
  if (line.y1 === line.y2) {
    const y = line.y1;
    const minX = Math.min(line.x1, line.x2);
    const maxX = Math.max(line.x1, line.x2);
    return y >= body.minY && y <= body.maxY && maxX > body.minX && minX < body.maxX;
  }
  if (line.x1 === line.x2) {
    const x = line.x1;
    const minY = Math.min(line.y1, line.y2);
    const maxY = Math.max(line.y1, line.y2);
    return x >= body.minX && x <= body.maxX && maxY > body.minY && minY < body.maxY;
  }
  return false;
}

function segmentsCollinearOverlap(a: WireLine, b: WireLine): boolean {
  if (a.y1 === a.y2 && b.y1 === b.y2 && a.y1 === b.y1) {
    const aMin = Math.min(a.x1, a.x2);
    const aMax = Math.max(a.x1, a.x2);
    const bMin = Math.min(b.x1, b.x2);
    const bMax = Math.max(b.x1, b.x2);
    return Math.min(aMax, bMax) > Math.max(aMin, bMin);
  }
  if (a.x1 === a.x2 && b.x1 === b.x2 && a.x1 === b.x1) {
    const aMin = Math.min(a.y1, a.y2);
    const aMax = Math.max(a.y1, a.y2);
    const bMin = Math.min(b.y1, b.y2);
    const bMax = Math.max(b.y1, b.y2);
    return Math.min(aMax, bMax) > Math.max(aMin, bMin);
  }
  return false;
}

function polylineFromPoints(points: readonly GridPoint[]): WireLine[] {
  const lines: WireLine[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    if (a.x === b.x && a.y === b.y) {
      continue;
    }
    if (a.x !== b.x && a.y !== b.y) {
      return [];
    }
    // Merge consecutive collinear hops in the same direction
    const prev = lines[lines.length - 1];
    if (
      prev &&
      ((prev.y1 === prev.y2 && a.y === b.y && prev.y2 === a.y) ||
        (prev.x1 === prev.x2 && a.x === b.x && prev.x2 === a.x))
    ) {
      lines[lines.length - 1] = { x1: prev.x1, y1: prev.y1, x2: b.x, y2: b.y };
    } else {
      lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
  }
  return lines.filter((l) => !(l.x1 === l.x2 && l.y1 === l.y2));
}

function isInwardPinExit(
  from: GridPoint,
  to: GridPoint,
  outward: PinOutwardInfo | undefined
): boolean {
  if (!outward) {
    return false;
  }
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  return dx * outward.dx + dy * outward.dy < 0;
}

function isPointOnLine(pt: GridPoint, line: WireLine): boolean {
  if (line.y1 === line.y2) {
    const minX = Math.min(line.x1, line.x2);
    const maxX = Math.max(line.x1, line.x2);
    return pt.y === line.y1 && pt.x >= minX && pt.x <= maxX;
  }
  if (line.x1 === line.x2) {
    const minY = Math.min(line.y1, line.y2);
    const maxY = Math.max(line.y1, line.y2);
    return pt.x === line.x1 && pt.y >= minY && pt.y <= maxY;
  }
  return false;
}

function countRouteViolations(
  lines: readonly WireLine[],
  start: GridPoint,
  end: GridPoint,
  startOutward: PinOutwardInfo | undefined,
  endOutward: PinOutwardInfo | undefined,
  allPins: readonly GridPoint[],
  bodies: readonly ComponentBodyBox[],
  wireStyle: WireSegment['style'],
  otherWires: readonly WireSegment[]
): {
  readonly bodyHits: number;
  readonly inwardHits: number;
  readonly pinHits: number;
  readonly sameStyleOverlaps: number;
  readonly diffStyleOverlaps: number;
  readonly cornerOnWireHits: number;
  readonly hitBodyIds: Set<string>;
} {
  let bodyHits = 0;
  let inwardHits = 0;
  let pinHits = 0;
  let sameStyleOverlaps = 0;
  let diffStyleOverlaps = 0;
  let cornerOnWireHits = 0;
  const hitBodyIds = new Set<string>();

  if (lines.length > 0) {
    const first = lines[0]!;
    const firstNext: GridPoint =
      first.x1 === start.x && first.y1 === start.y
        ? { x: first.x2, y: first.y2 }
        : { x: first.x1, y: first.y1 };
    if (isInwardPinExit(start, firstNext, startOutward)) {
      inwardHits += 1;
    }

    const last = lines[lines.length - 1]!;
    const lastPrev: GridPoint =
      last.x2 === end.x && last.y2 === end.y
        ? { x: last.x1, y: last.y1 }
        : { x: last.x2, y: last.y2 };
    if (isInwardPinExit(end, lastPrev, endOutward)) {
      inwardHits += 1;
    }
  }

  const startKey = pointKey(start.x, start.y);
  const endKey = pointKey(end.x, end.y);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    for (const body of bodies) {
      if (segmentIntersectsBody(line, body)) {
        bodyHits += 1;
        hitBodyIds.add(body.componentId);
      }
    }
    for (const pin of allPins) {
      const pk = pointKey(pin.x, pin.y);
      if (pk === startKey || pk === endKey) {
        continue;
      }
      if (isPointOnLine(pin, line)) {
        pinHits += 1;
      }
    }
    for (const ow of otherWires) {
      if (segmentsCollinearOverlap(line, ow)) {
        if (ow.style !== wireStyle) {
          diffStyleOverlaps += 1;
        } else {
          sameStyleOverlaps += 1;
        }
      }
      // Check if an endpoint/corner of an existing wire lands on our candidate segment
      // (would create an unwanted auto-T short circuit in topology.ts!)
      const ok1 = pointKey(ow.x1, ow.y1);
      if (ok1 !== startKey && ok1 !== endKey && isPointOnLine({ x: ow.x1, y: ow.y1 }, line)) {
        cornerOnWireHits += 1;
      }
      const ok2 = pointKey(ow.x2, ow.y2);
      if (ok2 !== startKey && ok2 !== endKey && isPointOnLine({ x: ow.x2, y: ow.y2 }, line)) {
        cornerOnWireHits += 1;
      }
    }
    // Check internal corners (bends) landing on an existing wire (would create an unwanted auto-T short!)
    if (i < lines.length - 1) {
      const corner: GridPoint = { x: line.x2, y: line.y2 };
      const ck = pointKey(corner.x, corner.y);
      if (ck !== startKey && ck !== endKey) {
        for (const ow of otherWires) {
          if (isPointOnSegment(corner, ow)) {
            cornerOnWireHits += 1;
            break;
          }
        }
      }
    }
  }

  return {
    bodyHits,
    inwardHits,
    pinHits,
    sameStyleOverlaps,
    diffStyleOverlaps,
    cornerOnWireHits,
    hitBodyIds,
  };
}

/**
 * Route an orthogonal wire between `start` and `end`, respecting component pin outward
 * exit directions, avoiding component bodies, avoiding foreign pins, and avoiding collinear
 * or T-corner collisions with existing wires (supporting multi-lane parallel detours for
 * multi-terminal components like 3-phase contactors, relays, and motors).
 */
function routeCleanOrthogonal(
  start: GridPoint,
  end: GridPoint,
  preferredBend: WireBendMode,
  wireStyle: WireSegment['style'],
  pinOutwardMap: ReadonlyMap<string, PinOutwardInfo>,
  allPins: readonly GridPoint[],
  bodyByComponentId: ReadonlyMap<string, ComponentBodyBox>,
  bodies: readonly ComponentBodyBox[],
  otherWires: readonly WireSegment[]
): WireLine[] {
  const startOut = pinOutwardMap.get(pointKey(start.x, start.y));
  const endOut = pinOutwardMap.get(pointKey(end.x, end.y));

  // Fast path: check preferred direct / L-bend route first
  const defaultRoute = routeOrthogonalL(start, end, preferredBend);
  if (defaultRoute.length === 0) {
    return [];
  }

  const defaultCheck = countRouteViolations(
    defaultRoute,
    start,
    end,
    startOut,
    endOut,
    allPins,
    bodies,
    wireStyle,
    otherWires
  );
  if (
    defaultCheck.bodyHits === 0 &&
    defaultCheck.inwardHits === 0 &&
    defaultCheck.pinHits === 0 &&
    defaultCheck.sameStyleOverlaps === 0 &&
    defaultCheck.diffStyleOverlaps === 0 &&
    defaultCheck.cornerOnWireHits === 0
  ) {
    return defaultRoute;
  }

  // Build candidate orthogonal routes around obstructing components & pin exit stubs
  const candidates: WireLine[][] = [
    defaultRoute,
    routeOrthogonalL(start, end, preferredBend === 'hv' ? 'vh' : 'hv'),
  ];

  const addCandidate = (pts: readonly GridPoint[]) => {
    const poly = polylineFromPoints(pts);
    if (poly.length > 0) {
      candidates.push(poly);
    }
  };

  // Multi-depth outward stubs (10..40) so 3-phase / 4-wire bundles nest without colliding
  const stubDepths = [1, 2, 3, 4] as const;
  const startStubs: GridPoint[] = startOut
    ? stubDepths.map((k) => ({
        x: start.x + startOut.dx * GRID_STEP * k,
        y: start.y + startOut.dy * GRID_STEP * k,
      }))
    : [start];
  const endStubs: GridPoint[] = endOut
    ? stubDepths.map((k) => ({
        x: end.x + endOut.dx * GRID_STEP * k,
        y: end.y + endOut.dy * GRID_STEP * k,
      }))
    : [end];

  // Outward-stub L-routes
  for (const s1 of startStubs) {
    addCandidate([start, s1, { x: end.x, y: s1.y }, end]);
    addCandidate([start, s1, { x: s1.x, y: end.y }, end]);
    for (const s2 of endStubs) {
      addCandidate([start, s1, { x: s2.x, y: s1.y }, s2, end]);
      addCandidate([start, s1, { x: s1.x, y: s2.y }, s2, end]);
    }
  }
  for (const s2 of endStubs) {
    addCandidate([start, { x: s2.x, y: start.y }, s2, end]);
    addCandidate([start, { x: start.x, y: s2.y }, s2, end]);
  }

  // Gather multi-lane lateral clearance tracks from start/end components and any intersected components
  const relevantCompIds = new Set<string>(defaultCheck.hitBodyIds);
  if (startOut) relevantCompIds.add(startOut.componentId);
  if (endOut) relevantCompIds.add(endOut.componentId);

  const clearanceXs = new Set<number>();
  const clearanceYs = new Set<number>();
  for (const cid of relevantCompIds) {
    const b = bodyByComponentId.get(cid);
    if (!b) {
      continue;
    }
    for (let lane = 0; lane < 4; lane++) {
      const off = lane * GRID_STEP;
      clearanceXs.add(b.clearLeftX - off);
      clearanceXs.add(b.clearRightX + off);
      clearanceYs.add(b.clearTopY - off);
      clearanceYs.add(b.clearBottomY + off);
    }
  }

  for (const cx of clearanceXs) {
    for (const s1 of startStubs) {
      addCandidate([start, s1, { x: cx, y: s1.y }, { x: cx, y: end.y }, end]);
      for (const s2 of endStubs) {
        addCandidate([start, s1, { x: cx, y: s1.y }, { x: cx, y: s2.y }, s2, end]);
      }
    }
    for (const s2 of endStubs) {
      addCandidate([start, { x: cx, y: start.y }, { x: cx, y: s2.y }, s2, end]);
    }
    addCandidate([start, { x: cx, y: start.y }, { x: cx, y: end.y }, end]);
  }

  for (const cy of clearanceYs) {
    for (const s1 of startStubs) {
      addCandidate([start, s1, { x: s1.x, y: cy }, { x: end.x, y: cy }, end]);
      for (const s2 of endStubs) {
        addCandidate([start, s1, { x: s1.x, y: cy }, { x: s2.x, y: cy }, s2, end]);
      }
    }
    for (const s2 of endStubs) {
      addCandidate([start, { x: start.x, y: cy }, { x: s2.x, y: cy }, s2, end]);
    }
    addCandidate([start, { x: start.x, y: cy }, { x: end.x, y: cy }, end]);
  }

  let bestRoute = defaultRoute;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    let length = 0;
    for (const l of cand) {
      length += Math.abs(l.x2 - l.x1) + Math.abs(l.y2 - l.y1);
    }
    const bends = Math.max(0, cand.length - 1);
    const baseCost = bends * 40 + length;
    // Exact branch-and-bound: if even with 0 violations this candidate cannot beat bestScore, skip it
    if (baseCost >= bestScore) {
      continue;
    }
    const check = countRouteViolations(
      cand,
      start,
      end,
      startOut,
      endOut,
      allPins,
      bodies,
      wireStyle,
      otherWires
    );
    const score =
      check.pinHits * 25000 +
      check.cornerOnWireHits * 15000 +
      check.bodyHits * 12000 +
      check.inwardHits * 12000 +
      check.diffStyleOverlaps * 10000 +
      check.sameStyleOverlaps * 8000 +
      baseCost;
    if (score < bestScore) {
      bestScore = score;
      bestRoute = cand;
    }
  }

  return bestRoute;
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
 *   or a clean 3-way T-junction on a collinear bus, avoiding unnecessary 90° doglegs.
 * - Respects component pin outward exit directions and detours cleanly around component
 *   bodies so stretched wires never cut through symbols or overlap opposite-potential lines.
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

  // Compute post-move component positions up front so we know pin outward directions & body obstacles
  const movedComponents: ComponentInstance[] = baseSheet.components.map((c) =>
    idSet.has(c.id)
      ? {
          ...c,
          position: {
            x: c.position.x + sdx,
            y: c.position.y + sdy,
          },
        }
      : c
  );
  const { pinOutwardMap, allPins, bodyByComponentId, bodies } =
    buildPostMoveObstacles(movedComponents);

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

  // 4. Build adjacency list of unselected split segments to identify free L-corners and 3-way T-junctions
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

      let fdx = directlyMovingKeys.has(vertEdge.otherKey) ? sdx : 0;
      let fdy = directlyMovingKeys.has(horizEdge.otherKey) ? sdy : 0;

      // Smart corner stop: if sliding this free L-corner directly underneath/above a moved pin
      // would force the stem to enter the pin from the WRONG side (back through the component body),
      // stop the corner at the component's clearance side facing the bus so the detour rises cleanly!
      if (fdx !== 0 && fdy === 0 && !directlyMovingKeys.has(horizEdge.otherKey)) {
        const cornerPt = parsePointKey(vKey);
        const movingPinBase = parsePointKey(vertEdge.otherKey);
        const movedPin: GridPoint = {
          x: movingPinBase.x + sdx,
          y: movingPinBase.y + sdy,
        };
        const pinOut = pinOutwardMap.get(pointKey(movedPin.x, movedPin.y));
        const body = pinOut ? bodyByComponentId.get(pinOut.componentId) : undefined;
        if (
          pinOut &&
          body &&
          isInwardPinExit(movedPin, { x: cornerPt.x + fdx, y: cornerPt.y }, pinOut)
        ) {
          const busOther = parsePointKey(horizEdge.otherKey);
          const clearX =
            busOther.x <= movedPin.x ? body.clearLeftX : body.clearRightX;
          fdx = clearX - cornerPt.x;
        }
      } else if (fdy !== 0 && fdx === 0 && !directlyMovingKeys.has(vertEdge.otherKey)) {
        const cornerPt = parsePointKey(vKey);
        const movingPinBase = parsePointKey(horizEdge.otherKey);
        const movedPin: GridPoint = {
          x: movingPinBase.x + sdx,
          y: movingPinBase.y + sdy,
        };
        const pinOut = pinOutwardMap.get(pointKey(movedPin.x, movedPin.y));
        const body = pinOut ? bodyByComponentId.get(pinOut.componentId) : undefined;
        if (
          pinOut &&
          body &&
          isInwardPinExit(movedPin, { x: cornerPt.x, y: cornerPt.y + fdy }, pinOut)
        ) {
          const busOther = parsePointKey(vertEdge.otherKey);
          const clearY =
            busOther.y <= movedPin.y ? body.clearTopY : body.clearBottomY;
          fdy = clearY - cornerPt.y;
        }
      }

      if (fdx !== 0 || fdy !== 0) {
        vertexDelta.set(vKey, { dx: fdx, dy: fdy });
      }
      continue;
    }

    // Case B: Clean 3-way T-junction (2 collinear bus segments + 1 perpendicular moving stem)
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

  //    (b) Unselected split segments: emit rigid/unmodified segments first so obstacle-aware
  //        routing can also avoid overlapping them with opposite-style wires.
  const modifiedSplitSegments: {
    readonly seg: SplitSegment;
    readonly nx1: number;
    readonly ny1: number;
    readonly nx2: number;
    readonly ny2: number;
    readonly p1Fixed: boolean;
  }[] = [];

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

    // Both endpoints moved identically (rigid or completely stationary) -> keep as-is
    if (d1.dx === d2.dx && d1.dy === d2.dy) {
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

    modifiedSplitSegments.push({
      seg,
      nx1,
      ny1,
      nx2,
      ny2,
      p1Fixed: d1.dx === 0 && d1.dy === 0,
    });
  }

  for (const item of modifiedSplitSegments) {
    const { seg, nx1, ny1, nx2, ny2, p1Fixed } = item;
    const start: GridPoint = p1Fixed ? { x: nx1, y: ny1 } : { x: nx2, y: ny2 };
    const end: GridPoint = p1Fixed ? { x: nx2, y: ny2 } : { x: nx1, y: ny1 };
    const preferredBend: WireBendMode = isHorizontal(seg) ? 'hv' : 'vh';

    const routed = routeCleanOrthogonal(
      start,
      end,
      preferredBend,
      seg.style,
      pinOutwardMap,
      allPins,
      bodyByComponentId,
      bodies,
      nextWires
    );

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

  // 7. Apply rigid translation to selected/riding/slid junctions and selected annotations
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
    components: movedComponents,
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

/**
 * Pure orthogonal rubber-banding rotation (Ctrl+R / Ctrl+Shift+R) for IEC 60617 integer-grid sheets.
 *
 * Rotates the selected components by `delta` (multiples of 90°) around their origins while keeping
 * all connected wires attached strictly orthogonally:
 * - Each rotated pin carries its individual displacement `(newPos - oldPos)` into the wire graph.
 * - Free L-corners and 3-way T-junctions slide cleanly when possible without causing inward body entries.
 * - Re-routed segments respect post-rotation pin outward exit vectors and detour cleanly around
 *   component bodies, foreign pins, and existing wires.
 */
export function applyElasticRotate(
  baseSheet: SheetDocument,
  selectedIds: readonly string[],
  delta: number,
  createId: () => string,
  options?: ElasticMoveOptions
): SheetDocument {
  const normDelta = (((delta % 360) + 360) % 360) as Rotation;
  if (selectedIds.length === 0 || normDelta === 0) {
    return baseSheet;
  }

  const idSet = new Set(selectedIds);
  let hasSelectedComponent = false;
  const rotatedById = new Map<string, ComponentInstance>();
  const rotatedComponents: ComponentInstance[] = baseSheet.components.map((c) => {
    if (!idSet.has(c.id)) {
      return c;
    }
    hasSelectedComponent = true;
    const nextRotation = ((((c.rotation + normDelta) % 360) + 360) % 360) as Rotation;
    const nextComp: ComponentInstance = {
      ...c,
      rotation: nextRotation,
    };
    rotatedById.set(c.id, nextComp);
    return nextComp;
  });

  if (!hasSelectedComponent) {
    return baseSheet;
  }

  const { pinOutwardMap, allPins, bodyByComponentId, bodies } =
    buildPostMoveObstacles(rotatedComponents);

  // 1. Classify pins (moving with individual displacements vs stationary) and register split points
  const pinDelta = new Map<string, { readonly dx: number; readonly dy: number }>();
  const directlyMovingKeys = new Set<string>();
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
    const oldPins = getComponentWorldPins(comp, spec.pins);
    const rotatedComp = rotatedById.get(comp.id);
    if (rotatedComp) {
      const newPins = getComponentWorldPins(rotatedComp, spec.pins);
      for (let i = 0; i < oldPins.length; i++) {
        const oldPin = oldPins[i]!;
        const newPin = newPins[i]!;
        const key = pointKey(oldPin.x, oldPin.y);
        registerSplitPoint(oldPin.x, oldPin.y);
        const dx = newPin.x - oldPin.x;
        const dy = newPin.y - oldPin.y;
        if (dx !== 0 || dy !== 0) {
          directlyMovingKeys.add(key);
          pinDelta.set(key, { dx, dy });
        } else {
          stationaryPinKeys.add(key);
        }
      }
    } else {
      for (const wp of oldPins) {
        const key = pointKey(wp.x, wp.y);
        registerSplitPoint(wp.x, wp.y);
        stationaryPinKeys.add(key);
      }
    }
  }

  const stationaryJunctionKeys = new Set<string>();
  for (const j of baseSheet.junctions) {
    registerSplitPoint(j.x, j.y);
    stationaryJunctionKeys.add(pointKey(j.x, j.y));
  }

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

  // 2. Split all wires at interior pins, junctions, and wire endpoints
  const splitWires: SplitSegment[] = [];
  for (const w of baseSheet.wires) {
    splitWires.push(...splitWireAtPoints(w, pointsByY, pointsByX, createId));
  }

  // 3. Build adjacency list to identify free L-corners and 3-way T-junctions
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

  for (const seg of splitWires) {
    const k1 = pointKey(seg.x1, seg.y1);
    const k2 = pointKey(seg.x2, seg.y2);
    const horiz = isHorizontal(seg);
    addAdjacency(k1, { seg, otherKey: k2, horizontal: horiz });
    addAdjacency(k2, { seg, otherKey: k1, horizontal: horiz });
  }

  // 4. Compute vertex displacements for all vertices in the wire graph
  const vertexDelta = new Map<string, { readonly dx: number; readonly dy: number }>(
    pinDelta
  );
  const slidJunctionTarget = new Map<string, GridPoint>();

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

      const vertDelta = pinDelta.get(vertEdge.otherKey);
      const horizDelta = pinDelta.get(horizEdge.otherKey);

      let fdx = vertDelta ? vertDelta.dx : 0;
      let fdy = horizDelta ? horizDelta.dy : 0;

      // Smart corner stop: prevent sliding a free L-corner into an inward pin entry
      if (fdx !== 0 && fdy === 0 && !horizDelta && vertDelta) {
        const cornerPt = parsePointKey(vKey);
        const movingPinBase = parsePointKey(vertEdge.otherKey);
        const movedPin: GridPoint = {
          x: movingPinBase.x + vertDelta.dx,
          y: movingPinBase.y + vertDelta.dy,
        };
        const pinOut = pinOutwardMap.get(pointKey(movedPin.x, movedPin.y));
        const body = pinOut ? bodyByComponentId.get(pinOut.componentId) : undefined;
        if (
          pinOut &&
          body &&
          isInwardPinExit(movedPin, { x: cornerPt.x + fdx, y: cornerPt.y }, pinOut)
        ) {
          const busOther = parsePointKey(horizEdge.otherKey);
          const clearX =
            busOther.x <= movedPin.x ? body.clearLeftX : body.clearRightX;
          fdx = clearX - cornerPt.x;
        }
      } else if (fdy !== 0 && fdx === 0 && !vertDelta && horizDelta) {
        const cornerPt = parsePointKey(vKey);
        const movingPinBase = parsePointKey(horizEdge.otherKey);
        const movedPin: GridPoint = {
          x: movingPinBase.x + horizDelta.dx,
          y: movingPinBase.y + horizDelta.dy,
        };
        const pinOut = pinOutwardMap.get(pointKey(movedPin.x, movedPin.y));
        const body = pinOut ? bodyByComponentId.get(pinOut.componentId) : undefined;
        if (
          pinOut &&
          body &&
          isInwardPinExit(movedPin, { x: cornerPt.x, y: cornerPt.y + fdy }, pinOut)
        ) {
          const busOther = parsePointKey(vertEdge.otherKey);
          const clearY =
            busOther.y <= movedPin.y ? body.clearTopY : body.clearBottomY;
          fdy = clearY - cornerPt.y;
        }
      }

      if (fdx !== 0 || fdy !== 0) {
        vertexDelta.set(vKey, { dx: fdx, dy: fdy });
      }
      continue;
    }

    // Case B: Clean 3-way T-junction (2 collinear bus segments + 1 perpendicular moving stem)
    if (edges.length === 3) {
      const horizEdges = edges.filter((e) => e.horizontal);
      const vertEdges = edges.filter((e) => !e.horizontal);

      if (horizEdges.length === 2 && vertEdges.length === 1) {
        const stem = vertEdges[0]!;
        const busA = horizEdges[0]!;
        const busB = horizEdges[1]!;
        const stemDelta = pinDelta.get(stem.otherKey);
        if (
          stemDelta &&
          stemDelta.dx !== 0 &&
          !directlyMovingKeys.has(busA.otherKey) &&
          !directlyMovingKeys.has(busB.otherKey)
        ) {
          vertexDelta.set(vKey, { dx: stemDelta.dx, dy: 0 });
          if (stationaryJunctionKeys.has(vKey)) {
            const pt = parsePointKey(vKey);
            const ptA = parsePointKey(busA.otherKey);
            const ptB = parsePointKey(busB.otherKey);
            const minX = Math.min(ptA.x, ptB.x);
            const maxX = Math.max(ptA.x, ptB.x);
            const nx = pt.x + stemDelta.dx;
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
      } else if (vertEdges.length === 2 && horizEdges.length === 1) {
        const stem = horizEdges[0]!;
        const busA = vertEdges[0]!;
        const busB = vertEdges[1]!;
        const stemDelta = pinDelta.get(stem.otherKey);
        if (
          stemDelta &&
          stemDelta.dy !== 0 &&
          !directlyMovingKeys.has(busA.otherKey) &&
          !directlyMovingKeys.has(busB.otherKey)
        ) {
          vertexDelta.set(vKey, { dx: 0, dy: stemDelta.dy });
          if (stationaryJunctionKeys.has(vKey)) {
            const pt = parsePointKey(vKey);
            const ptA = parsePointKey(busA.otherKey);
            const ptB = parsePointKey(busB.otherKey);
            const minY = Math.min(ptA.y, ptB.y);
            const maxY = Math.max(ptA.y, ptB.y);
            const ny = pt.y + stemDelta.dy;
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

  // 5. Reconstruct wires: emit rigid/stationary segments first so obstacle-aware routing avoids them
  const nextWires: WireSegment[] = [];
  const modifiedSplitSegments: {
    readonly seg: SplitSegment;
    readonly nx1: number;
    readonly ny1: number;
    readonly nx2: number;
    readonly ny2: number;
    readonly p1Fixed: boolean;
  }[] = [];

  for (const seg of splitWires) {
    const k1 = pointKey(seg.x1, seg.y1);
    const k2 = pointKey(seg.x2, seg.y2);
    const d1 = vertexDelta.get(k1) ?? { dx: 0, dy: 0 };
    const d2 = vertexDelta.get(k2) ?? { dx: 0, dy: 0 };

    const nx1 = seg.x1 + d1.dx;
    const ny1 = seg.y1 + d1.dy;
    const nx2 = seg.x2 + d2.dx;
    const ny2 = seg.y2 + d2.dy;

    if (nx1 === nx2 && ny1 === ny2) {
      continue;
    }

    if (d1.dx === d2.dx && d1.dy === d2.dy) {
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

    modifiedSplitSegments.push({
      seg,
      nx1,
      ny1,
      nx2,
      ny2,
      p1Fixed: d1.dx === 0 && d1.dy === 0,
    });
  }

  for (const item of modifiedSplitSegments) {
    const { seg, nx1, ny1, nx2, ny2, p1Fixed } = item;
    const start: GridPoint = p1Fixed ? { x: nx1, y: ny1 } : { x: nx2, y: ny2 };
    const end: GridPoint = p1Fixed ? { x: nx2, y: ny2 } : { x: nx1, y: ny1 };
    const preferredBend: WireBendMode = isHorizontal(seg) ? 'hv' : 'vh';

    const routed = routeCleanOrthogonal(
      start,
      end,
      preferredBend,
      seg.style,
      pinOutwardMap,
      allPins,
      bodyByComponentId,
      bodies,
      nextWires
    );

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

  // 6. Update slid junctions
  const seenJunctionKeys = new Set<string>();
  const nextJunctions = baseSheet.junctions.flatMap((j) => {
    const slid = slidJunctionTarget.get(pointKey(j.x, j.y));
    const nextJ = slid ? { ...j, x: slid.x, y: slid.y } : j;
    const key = pointKey(nextJ.x, nextJ.y);
    if (seenJunctionKeys.has(key)) {
      return [];
    }
    seenJunctionKeys.add(key);
    return [nextJ];
  });

  return {
    ...baseSheet,
    components: rotatedComponents,
    wires: finalWires,
    junctions: nextJunctions,
  };
}
