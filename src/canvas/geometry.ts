import { getComponentSpec } from '../model/componentSpecs';
import { getComponentWorldPins, snapToGrid } from '../model/grid';
import {
  GRID_STEP,
  type ComponentInstance,
  type ComponentSpec,
  type GraphicAnnotation,
  type GridPoint,
  type JunctionNode,
  type SheetDocument,
  type WireSegment,
  type WorldPin,
} from '../model/types';

export interface WorldRect {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export type MarqueeMode = 'contain' | 'intersect';

export type HitTarget =
  | { readonly kind: 'component'; readonly id: string }
  | { readonly kind: 'junction'; readonly id: string }
  | { readonly kind: 'wire'; readonly id: string }
  | { readonly kind: 'annotation'; readonly id: string };

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): WorldRect {
  return {
    minX: Math.min(x1, x2),
    minY: Math.min(y1, y2),
    maxX: Math.max(x1, x2),
    maxY: Math.max(y1, y2),
  };
}

export function rectContainsRect(outer: WorldRect, inner: WorldRect): boolean {
  return (
    inner.minX >= outer.minX &&
    inner.maxX <= outer.maxX &&
    inner.minY >= outer.minY &&
    inner.maxY <= outer.maxY
  );
}

export function rectsIntersect(a: WorldRect, b: WorldRect): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY
  );
}

export function getDefaultLabelOffset(spec: ComponentSpec): {
  readonly dx: number;
  readonly dy: number;
} {
  if (spec.role.kind === 'motor') {
    return { dx: -24, dy: 3 };
  }
  if (spec.type === 'motor_breaker_3p' || spec.type === 'motor_breaker_4p') {
    return { dx: -41, dy: 3 };
  }
  if (
    spec.type === 'motor_breaker_1p' ||
    spec.type === 'motor_breaker_1p_n' ||
    spec.type === 'motor_breaker_2p'
  ) {
    return { dx: -22, dy: 3 };
  }
  if (spec.type === 'mcb_3p' || spec.type === 'mcb_4p') {
    return { dx: -39, dy: 3 };
  }
  if (spec.type === 'mcb_1p' || spec.type === 'mcb_1p_n' || spec.type === 'mcb_2p') {
    return { dx: -20, dy: 3 };
  }
  if (spec.type === 'thermal_relay_3p' || spec.type === 'switch_rotary_3p') {
    return { dx: -33, dy: 3 };
  }
  if (spec.type === 'pushbutton_no_nc') {
    return { dx: -27, dy: 3 };
  }
  if (spec.type === 'emergency_stop_nc') {
    return { dx: -23, dy: 3 };
  }
  if (spec.type === 'coil_ton' || spec.type === 'coil_tof') {
    return { dx: -19, dy: 3 };
  }

  let minPinX = 0;
  for (const pin of spec.pins) {
    if (pin.dx < minPinX) {
      minPinX = pin.dx;
    }
  }

  if (minPinX <= -20) {
    return { dx: minPinX - 12, dy: 3 };
  }
  if (minPinX < 0) {
    return { dx: minPinX - 16, dy: 3 };
  }
  if (spec.role.kind === 'manual_switch' || spec.role.kind === 'slave_contact') {
    return { dx: -19, dy: 3 };
  }
  return { dx: -16, dy: 3 };
}

export function getComponentBounds(component: ComponentInstance): WorldRect {
  const spec = getComponentSpec(component.type);
  if (!spec || spec.pins.length === 0) {
    return {
      minX: component.position.x - 14,
      minY: component.position.y - 14,
      maxX: component.position.x + 14,
      maxY: component.position.y + 14,
    };
  }

  const worldPins = getComponentWorldPins(component, spec.pins);
  let minX = component.position.x;
  let maxX = component.position.x;
  let minY = component.position.y;
  let maxY = component.position.y;

  for (const pin of worldPins) {
    minX = Math.min(minX, pin.x);
    maxX = Math.max(maxX, pin.x);
    minY = Math.min(minY, pin.y);
    maxY = Math.max(maxY, pin.y);
  }

  const padX = spec.role.kind === 'motor' ? 18 : 12;
  const padY = spec.role.kind === 'source' ? 12 : 8;
  return {
    minX: minX - padX,
    minY: minY - padY,
    maxX: maxX + padX,
    maxY: maxY + padY,
  };
}

export function getWireBounds(wire: WireSegment): WorldRect {
  return {
    minX: Math.min(wire.x1, wire.x2),
    minY: Math.min(wire.y1, wire.y2),
    maxX: Math.max(wire.x1, wire.x2),
    maxY: Math.max(wire.y1, wire.y2),
  };
}

export function getJunctionBounds(junction: JunctionNode): WorldRect {
  const r = 3;
  return {
    minX: junction.x - r,
    minY: junction.y - r,
    maxX: junction.x + r,
    maxY: junction.y + r,
  };
}

export function getAnnotationBounds(annotation: GraphicAnnotation): WorldRect {
  if (annotation.kind === 'text') {
    const lines = annotation.text.split('\n');
    const maxLen = Math.max(1, ...lines.map((line) => line.length));
    const estWidth = Math.max(24, maxLen * annotation.fontSize * 0.6);
    const estHeight = Math.max(annotation.fontSize, lines.length * annotation.fontSize * 1.25);
    return {
      minX: annotation.x,
      minY: annotation.y - annotation.fontSize,
      maxX: annotation.x + estWidth,
      maxY: annotation.y - annotation.fontSize + estHeight + 4,
    };
  }
  return {
    minX: Math.min(annotation.x1, annotation.x2),
    minY: Math.min(annotation.y1, annotation.y2),
    maxX: Math.max(annotation.x1, annotation.x2),
    maxY: Math.max(annotation.y1, annotation.y2),
  };
}

function hitTestAnnotation(
  ann: GraphicAnnotation,
  worldPoint: GridPoint,
  tolerance: number = 5
): boolean {
  if (ann.kind === 'text') {
    const b = getAnnotationBounds(ann);
    return (
      worldPoint.x >= b.minX &&
      worldPoint.x <= b.maxX &&
      worldPoint.y >= b.minY &&
      worldPoint.y <= b.maxY
    );
  }

  if (ann.shape === 'line') {
    return (
      pointToSegmentDistance(worldPoint.x, worldPoint.y, ann.x1, ann.y1, ann.x2, ann.y2) <=
      tolerance
    );
  }

  const b = getAnnotationBounds(ann);
  if (ann.fillColor !== null) {
    if (ann.shape === 'rect') {
      return (
        worldPoint.x >= b.minX &&
        worldPoint.x <= b.maxX &&
        worldPoint.y >= b.minY &&
        worldPoint.y <= b.maxY
      );
    }
    const rx = (b.maxX - b.minX) / 2;
    const ry = (b.maxY - b.minY) / 2;
    if (rx <= 0 || ry <= 0) {
      return false;
    }
    const cx = b.minX + rx;
    const cy = b.minY + ry;
    const nx = (worldPoint.x - cx) / rx;
    const ny = (worldPoint.y - cy) / ry;
    return nx * nx + ny * ny <= 1.05;
  }

  // Unfilled rect or ellipse: hit-test perimeter only so interior clicks remain free
  if (ann.shape === 'rect') {
    const inOuter =
      worldPoint.x >= b.minX - tolerance &&
      worldPoint.x <= b.maxX + tolerance &&
      worldPoint.y >= b.minY - tolerance &&
      worldPoint.y <= b.maxY + tolerance;
    if (!inOuter) {
      return false;
    }
    const inInner =
      worldPoint.x > b.minX + tolerance &&
      worldPoint.x < b.maxX - tolerance &&
      worldPoint.y > b.minY + tolerance &&
      worldPoint.y < b.maxY - tolerance;
    return !inInner;
  }

  const rx = Math.max(tolerance, (b.maxX - b.minX) / 2);
  const ry = Math.max(tolerance, (b.maxY - b.minY) / 2);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const dx = worldPoint.x - cx;
  const dy = worldPoint.y - cy;
  const outer = (dx * dx) / ((rx + tolerance) ** 2) + (dy * dy) / ((ry + tolerance) ** 2);
  if (outer > 1) {
    return false;
  }
  const innerRx = rx - tolerance;
  const innerRy = ry - tolerance;
  if (innerRx <= 0 || innerRy <= 0) {
    return true;
  }
  const inner = (dx * dx) / (innerRx ** 2) + (dy * dy) / (innerRy ** 2);
  return inner >= 1;
}

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Hit-test the active sheet at a world-space coordinate.
 * Priority: junctions > components > wires > annotations.
 */
export function hitTestSheet(
  sheet: SheetDocument,
  worldPoint: GridPoint,
  wireTolerance: number = 5
): HitTarget | null {
  // 1. Junctions (small, top-most)
  for (let i = sheet.junctions.length - 1; i >= 0; i--) {
    const j = sheet.junctions[i]!;
    if (Math.hypot(worldPoint.x - j.x, worldPoint.y - j.y) <= 6) {
      return { kind: 'junction', id: j.id };
    }
  }

  // 2. Components (top-most first)
  for (let i = sheet.components.length - 1; i >= 0; i--) {
    const comp = sheet.components[i]!;
    const b = getComponentBounds(comp);
    if (
      worldPoint.x >= b.minX &&
      worldPoint.x <= b.maxX &&
      worldPoint.y >= b.minY &&
      worldPoint.y <= b.maxY
    ) {
      return { kind: 'component', id: comp.id };
    }
  }

  // 3. Wires
  for (let i = sheet.wires.length - 1; i >= 0; i--) {
    const w = sheet.wires[i]!;
    if (
      pointToSegmentDistance(worldPoint.x, worldPoint.y, w.x1, w.y1, w.x2, w.y2) <=
      wireTolerance
    ) {
      return { kind: 'wire', id: w.id };
    }
  }

  // 4. Annotations
  for (let i = sheet.annotations.length - 1; i >= 0; i--) {
    const ann = sheet.annotations[i]!;
    if (hitTestAnnotation(ann, worldPoint, wireTolerance)) {
      return { kind: 'annotation', id: ann.id };
    }
  }

  return null;
}

/**
 * Select all element IDs inside or intersecting a marquee rectangle.
 * - `'contain'` (left-to-right drag): element bounding box must be fully inside `rect`.
 * - `'intersect'` (right-to-left drag): element bounding box intersects `rect`.
 */
export function selectByMarquee(
  sheet: SheetDocument,
  rect: WorldRect,
  mode: MarqueeMode
): string[] {
  const matches = (bounds: WorldRect): boolean =>
    mode === 'contain' ? rectContainsRect(rect, bounds) : rectsIntersect(rect, bounds);

  const ids: string[] = [];

  for (const comp of sheet.components) {
    if (matches(getComponentBounds(comp))) {
      ids.push(comp.id);
    }
  }
  for (const wire of sheet.wires) {
    if (matches(getWireBounds(wire))) {
      ids.push(wire.id);
    }
  }
  for (const j of sheet.junctions) {
    if (matches(getJunctionBounds(j))) {
      ids.push(j.id);
    }
  }
  for (const ann of sheet.annotations) {
    if (matches(getAnnotationBounds(ann))) {
      ids.push(ann.id);
    }
  }

  return ids;
}

export interface WireSnapTarget {
  readonly wireId: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Find the nearest on-grid point along an existing orthogonal wire segment within
 * `maxDistance` world units (default: 0.6 * GRID_STEP = 6).
 */
export function findNearestWirePoint(
  wires: readonly WireSegment[],
  worldPoint: GridPoint,
  maxDistance: number = GRID_STEP * 0.6,
  excludeWireId?: string
): WireSnapTarget | null {
  let best: WireSnapTarget | null = null;
  let bestDist = maxDistance;

  for (const wire of wires) {
    if (excludeWireId !== undefined && wire.id === excludeWireId) {
      continue;
    }

    const dist = pointToSegmentDistance(
      worldPoint.x,
      worldPoint.y,
      wire.x1,
      wire.y1,
      wire.x2,
      wire.y2
    );
    if (dist > bestDist) {
      continue;
    }

    let snapX: number;
    let snapY: number;
    if (wire.y1 === wire.y2) {
      const minX = Math.min(wire.x1, wire.x2);
      const maxX = Math.max(wire.x1, wire.x2);
      const rawX = Math.max(minX, Math.min(maxX, worldPoint.x));
      snapX = Math.max(minX, Math.min(maxX, snapToGrid(rawX, GRID_STEP)));
      snapY = wire.y1;
    } else if (wire.x1 === wire.x2) {
      const minY = Math.min(wire.y1, wire.y2);
      const maxY = Math.max(wire.y1, wire.y2);
      const rawY = Math.max(minY, Math.min(maxY, worldPoint.y));
      snapX = wire.x1;
      snapY = Math.max(minY, Math.min(maxY, snapToGrid(rawY, GRID_STEP)));
    } else {
      continue;
    }

    bestDist = dist;
    best = { wireId: wire.id, x: snapX, y: snapY };
  }

  return best;
}

/**
 * Find the nearest component pin within `maxDistance` world units (default: 0.6 * GRID_STEP = 6).
 */
export function findNearestPin(
  components: readonly ComponentInstance[],
  worldPoint: GridPoint,
  maxDistance: number = GRID_STEP * 0.6
): WorldPin | null {
  let best: WorldPin | null = null;
  let bestDist = maxDistance;

  for (const comp of components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const pins = getComponentWorldPins(comp, spec.pins);
    for (const pin of pins) {
      const dist = Math.hypot(worldPoint.x - pin.x, worldPoint.y - pin.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = pin;
      }
    }
  }

  return best;
}
