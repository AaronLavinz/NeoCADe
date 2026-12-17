import {
  getComponentSpec,
  getComponentWorldPins,
  pointKey,
  type GridPoint,
  type SheetDocument,
  type WireSegment,
} from '../model';

export interface TopologyVertex {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

export interface WireSubSegment {
  readonly wireId: string;
  readonly u: number;
  readonly v: number;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface CircuitTopology {
  readonly vertices: readonly TopologyVertex[];
  readonly vertexByPoint: ReadonlyMap<string, number>;
  readonly subSegments: readonly WireSubSegment[];
  readonly autoTJunctions: readonly GridPoint[];
  readonly pinToVertex: ReadonlyMap<string, number>;
}

export function pinKey(componentId: string, pinId: string): string {
  return `${componentId}:${pinId}`;
}

/**
 * Phase A — Topological extraction over the integer grid:
 * 1. Indexes all wire endpoints, component pins, and explicit JunctionNodes.
 * 2. Automatically detects T-junctions when a wire endpoint or component pin
 *    lies strictly in the interior of another wire segment, splitting that segment.
 * 3. Splits wires at explicit JunctionNodes lying strictly in their interior.
 * 4. Strictly isolates perpendicular crossings (`+`) that have no endpoint,
 *    no component pin, and no explicit JunctionNode at the intersection.
 */
export function extractTopology(sheet: SheetDocument): CircuitTopology {
  const vertices: TopologyVertex[] = [];
  const vertexByPoint = new Map<string, number>();

  const getOrCreateVertex = (x: number, y: number): number => {
    const key = pointKey(x, y);
    const existing = vertexByPoint.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const id = vertices.length;
    vertices.push({ id, x, y });
    vertexByPoint.set(key, id);
    return id;
  };

  // Track candidate split points (wire endpoints, component pins, explicit junctions)
  const splitPointSet = new Set<string>();
  const splitPoints: GridPoint[] = [];
  const explicitJunctionKeys = new Set<string>();

  const registerSplitPoint = (x: number, y: number): void => {
    const key = pointKey(x, y);
    if (!splitPointSet.has(key)) {
      splitPointSet.add(key);
      splitPoints.push({ x, y });
    }
  };

  // 1. Register explicit junctions
  for (const j of sheet.junctions) {
    explicitJunctionKeys.add(pointKey(j.x, j.y));
    registerSplitPoint(j.x, j.y);
    getOrCreateVertex(j.x, j.y);
  }

  // 2. Register component pins
  const pinToVertex = new Map<string, number>();
  for (const comp of sheet.components) {
    const spec = getComponentSpec(comp.type);
    if (!spec) {
      continue;
    }
    const worldPins = getComponentWorldPins(comp, spec.pins);
    for (const wp of worldPins) {
      registerSplitPoint(wp.x, wp.y);
      const vid = getOrCreateVertex(wp.x, wp.y);
      pinToVertex.set(pinKey(comp.id, wp.pinId), vid);
    }
  }

  // 3. Register wire endpoints
  for (const w of sheet.wires) {
    registerSplitPoint(w.x1, w.y1);
    registerSplitPoint(w.x2, w.y2);
    getOrCreateVertex(w.x1, w.y1);
    getOrCreateVertex(w.x2, w.y2);
  }

  // Index split points by row (y) and column (x) for O(W * k) fast splitting
  const pointsByY = new Map<number, number[]>();
  const pointsByX = new Map<number, number[]>();
  for (const pt of splitPoints) {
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

  for (const xs of pointsByY.values()) {
    xs.sort((a, b) => a - b);
  }
  for (const ys of pointsByX.values()) {
    ys.sort((a, b) => a - b);
  }

  const subSegments: WireSubSegment[] = [];
  const autoTJunctionKeys = new Set<string>();
  const autoTJunctions: GridPoint[] = [];

  for (const wire of sheet.wires) {
    if (wire.y1 === wire.y2) {
      // Horizontal wire
      const y = wire.y1;
      const minX = Math.min(wire.x1, wire.x2);
      const maxX = Math.max(wire.x1, wire.x2);
      const candidates = pointsByY.get(y) ?? [];
      const stops: number[] = [minX];

      for (const px of candidates) {
        if (px > minX && px < maxX) {
          stops.push(px);
          const key = pointKey(px, y);
          if (!explicitJunctionKeys.has(key) && !autoTJunctionKeys.has(key)) {
            autoTJunctionKeys.add(key);
            autoTJunctions.push({ x: px, y });
          }
        }
      }
      stops.push(maxX);

      for (let i = 0; i < stops.length - 1; i++) {
        const sx1 = stops[i]!;
        const sx2 = stops[i + 1]!;
        if (sx1 === sx2) {
          continue;
        }
        const u = getOrCreateVertex(sx1, y);
        const v = getOrCreateVertex(sx2, y);
        subSegments.push({
          wireId: wire.id,
          u,
          v,
          x1: sx1,
          y1: y,
          x2: sx2,
          y2: y,
        });
      }
    } else if (wire.x1 === wire.x2) {
      // Vertical wire
      const x = wire.x1;
      const minY = Math.min(wire.y1, wire.y2);
      const maxY = Math.max(wire.y1, wire.y2);
      const candidates = pointsByX.get(x) ?? [];
      const stops: number[] = [minY];

      for (const py of candidates) {
        if (py > minY && py < maxY) {
          stops.push(py);
          const key = pointKey(x, py);
          if (!explicitJunctionKeys.has(key) && !autoTJunctionKeys.has(key)) {
            autoTJunctionKeys.add(key);
            autoTJunctions.push({ x, y: py });
          }
        }
      }
      stops.push(maxY);

      for (let i = 0; i < stops.length - 1; i++) {
        const sy1 = stops[i]!;
        const sy2 = stops[i + 1]!;
        if (sy1 === sy2) {
          continue;
        }
        const u = getOrCreateVertex(x, sy1);
        const v = getOrCreateVertex(x, sy2);
        subSegments.push({
          wireId: wire.id,
          u,
          v,
          x1: x,
          y1: sy1,
          x2: x,
          y2: sy2,
        });
      }
    }
  }

  return {
    vertices,
    vertexByPoint,
    subSegments,
    autoTJunctions,
    pinToVertex,
  };
}

/**
 * Merges overlapping or contiguous collinear wire segments that share the same
 * visual style and customColor into clean minimal orthogonal segments.
 */
export function mergeCollinearWires(
  wires: readonly WireSegment[]
): WireSegment[] {
  const hGroups = new Map<string, WireSegment[]>();
  const vGroups = new Map<string, WireSegment[]>();

  for (const w of wires) {
    const styleKey = `${w.style}|${w.customColor ?? ''}`;
    if (w.y1 === w.y2) {
      const key = `H|${w.y1}|${styleKey}`;
      const list = hGroups.get(key) ?? [];
      list.push(w);
      hGroups.set(key, list);
    } else if (w.x1 === w.x2) {
      const key = `V|${w.x1}|${styleKey}`;
      const list = vGroups.get(key) ?? [];
      list.push(w);
      vGroups.set(key, list);
    }
  }

  const merged: WireSegment[] = [];

  for (const group of hGroups.values()) {
    const sorted = [...group].sort(
      (a, b) => Math.min(a.x1, a.x2) - Math.min(b.x1, b.x2)
    );
    let current: WireSegment | undefined;
    for (const seg of sorted) {
      const minX = Math.min(seg.x1, seg.x2);
      const maxX = Math.max(seg.x1, seg.x2);
      if (!current) {
        current = {
          ...seg,
          x1: minX,
          x2: maxX,
        };
      } else if (minX <= current.x2) {
        current = {
          ...current,
          x2: Math.max(current.x2, maxX),
        };
      } else {
        merged.push(current);
        current = {
          ...seg,
          x1: minX,
          x2: maxX,
        };
      }
    }
    if (current) {
      merged.push(current);
    }
  }

  for (const group of vGroups.values()) {
    const sorted = [...group].sort(
      (a, b) => Math.min(a.y1, a.y2) - Math.min(b.y1, b.y2)
    );
    let current: WireSegment | undefined;
    for (const seg of sorted) {
      const minY = Math.min(seg.y1, seg.y2);
      const maxY = Math.max(seg.y1, seg.y2);
      if (!current) {
        current = {
          ...seg,
          y1: minY,
          y2: maxY,
        };
      } else if (minY <= current.y2) {
        current = {
          ...current,
          y2: Math.max(current.y2, maxY),
        };
      } else {
        merged.push(current);
        current = {
          ...seg,
          y1: minY,
          y2: maxY,
        };
      }
    }
    if (current) {
      merged.push(current);
    }
  }

  return merged;
}
