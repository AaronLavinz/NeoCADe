import { describe, expect, it } from 'vitest';
import {
  detectAutoTJunctions,
  mergeCollinearWires,
  routeBus3F,
  routeOrthogonalL,
  toggleJunctionAt,
} from '../../src/canvas/wiring';
import { isOnGrid } from '../../src/model/grid';
import { GRID_STEP, THREE_PHASE_PITCH, type JunctionNode, type WireSegment } from '../../src/model/types';

let seq = 1;
const nextId = () => `id-${seq++}`;

describe('Orthogonal wire routing and IEC 60617 junctions', () => {
  it('routes orthogonal L-paths in hv and vh modes', () => {
    const hv = routeOrthogonalL({ x: 100, y: 100 }, { x: 200, y: 160 }, 'hv');
    expect(hv).toEqual([
      { x1: 100, y1: 100, x2: 200, y2: 100 },
      { x1: 200, y1: 100, x2: 200, y2: 160 },
    ]);

    const vh = routeOrthogonalL({ x: 100, y: 100 }, { x: 200, y: 160 }, 'vh');
    expect(vh).toEqual([
      { x1: 100, y1: 100, x2: 100, y2: 160 },
      { x1: 100, y1: 160, x2: 200, y2: 160 },
    ]);

    const straight = routeOrthogonalL({ x: 100, y: 100 }, { x: 100, y: 200 }, 'hv');
    expect(straight).toEqual([{ x1: 100, y1: 100, x2: 100, y2: 200 }]);

    expect(routeOrthogonalL({ x: 100, y: 100 }, { x: 100, y: 100 }, 'hv')).toEqual([]);
  });

  it('routes 3-phase parallel buses spaced by THREE_PHASE_PITCH on the integer grid', () => {
    const vertical = routeBus3F({ x: 100, y: 60 }, { x: 100, y: 200 }, 'vh');
    expect(vertical).toHaveLength(3);
    expect(vertical.map((l) => l.x1)).toEqual([
      100,
      100 + THREE_PHASE_PITCH,
      100 + THREE_PHASE_PITCH * 2,
    ]);

    const horizontal = routeBus3F({ x: 100, y: 60 }, { x: 260, y: 60 }, 'hv');
    expect(horizontal).toHaveLength(3);
    expect(horizontal.map((l) => l.y1)).toEqual([
      60,
      60 + THREE_PHASE_PITCH,
      60 + THREE_PHASE_PITCH * 2,
    ]);

    // L-bend 3F bus stays strictly orthogonal and on-grid
    const bend = routeBus3F({ x: 100, y: 60 }, { x: 260, y: 180 }, 'vh');
    expect(bend).toHaveLength(6);
    for (const seg of bend) {
      expect(seg.x1 === seg.x2 || seg.y1 === seg.y2).toBe(true);
      expect(isOnGrid(seg.x1, GRID_STEP)).toBe(true);
      expect(isOnGrid(seg.y1, GRID_STEP)).toBe(true);
      expect(isOnGrid(seg.x2, GRID_STEP)).toBe(true);
      expect(isOnGrid(seg.y2, GRID_STEP)).toBe(true);
    }
  });

  it('merges contiguous and overlapping collinear wires of the same style only', () => {
    const wires: WireSegment[] = [
      { id: 'w1', x1: 100, y1: 100, x2: 160, y2: 100, style: 'PHASE' },
      { id: 'w2', x1: 160, y1: 100, x2: 240, y2: 100, style: 'PHASE' },
      { id: 'w3', x1: 120, y1: 100, x2: 200, y2: 100, style: 'PHASE' },
      // Different style on same line should NOT merge
      { id: 'w4', x1: 240, y1: 100, x2: 300, y2: 100, style: 'NEUTRAL' },
    ];

    const merged = mergeCollinearWires(wires);
    expect(merged).toHaveLength(2);
    const phase = merged.find((w) => w.style === 'PHASE');
    const neutral = merged.find((w) => w.style === 'NEUTRAL');
    expect(phase).toMatchObject({ x1: 100, y1: 100, x2: 240, y2: 100 });
    expect(neutral).toMatchObject({ x1: 240, y1: 100, x2: 300, y2: 100 });
  });

  it('creates automatic JunctionNode on T-junctions and NEVER on perpendicular crossings', () => {
    const existing: WireSegment[] = [
      { id: 'h1', x1: 100, y1: 100, x2: 300, y2: 100, style: 'PHASE' },
    ];

    // Perpendicular crossing (+): passes straight through (200, 100) without ending there
    const crossingJunctions = detectAutoTJunctions(
      existing,
      [{ x1: 200, y1: 50, x2: 200, y2: 150 }],
      [],
      nextId
    );
    expect(crossingJunctions).toHaveLength(0);

    // T-junction: starts at (200, 100) on interior of h1
    const tJunctions = detectAutoTJunctions(
      existing,
      [{ x1: 200, y1: 100, x2: 200, y2: 180 }],
      [],
      nextId
    );
    expect(tJunctions).toHaveLength(1);
    expect(tJunctions[0]).toMatchObject({ x: 200, y: 100 });

    // Adding another wire ending at the same point does not duplicate the junction
    const deduped = detectAutoTJunctions(
      existing,
      [{ x1: 200, y1: 40, x2: 200, y2: 100 }],
      tJunctions,
      nextId
    );
    expect(deduped).toHaveLength(1);
  });

  it('toggles explicit JunctionNode on and off at grid points', () => {
    const initial: JunctionNode[] = [];
    const added = toggleJunctionAt(initial, { x: 150, y: 120 }, nextId);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ x: 150, y: 120 });

    const removed = toggleJunctionAt(added, { x: 150, y: 120 }, nextId);
    expect(removed).toHaveLength(0);
  });
});
