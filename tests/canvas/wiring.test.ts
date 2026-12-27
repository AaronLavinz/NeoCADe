import { describe, expect, it } from 'vitest';
import {
  detectAutoTJunctions,
  findBacktrackTrimPlan,
  getSelectedWiresEndpoints,
  getSelectedWiresLooseEndpoints,
  mergeCollinearWires,
  pruneOrphanedJunctions,
  routeBus3F,
  routeOrthogonalL,
  selectConnectedWireChain,
  toggleJunctionAt,
} from '../../src/canvas/wiring';
import { isOnGrid } from '../../src/model/grid';
import {
  GRID_STEP,
  THREE_PHASE_PITCH,
  type ComponentInstance,
  type JunctionNode,
  type WireSegment,
} from '../../src/model/types';
import { useDocumentStore } from '../../src/store/documentStore';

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

  it('detects only truly loose endpoints on selected wires', () => {
    const comp: ComponentInstance = {
      id: 'c1',
      type: 'pilot_lamp',
      tag: 'H1',
      position: { x: 100, y: 100 },
      rotation: 0,
      mirrorX: false,
      props: {},
    };
    const wires: WireSegment[] = [
      // Connects pilot_lamp pin (100, 80) or (100, 120) — let's use exact free wire + L-corner
      { id: 'w1', x1: 100, y1: 100, x2: 160, y2: 100, style: 'PHASE' },
      { id: 'w2', x1: 160, y1: 100, x2: 160, y2: 180, style: 'PHASE' },
      { id: 'w3', x1: 160, y1: 140, x2: 220, y2: 140, style: 'NEUTRAL' },
    ];
    const junctions: JunctionNode[] = [{ id: 'j1', x: 160, y: 140 }];

    // Only w1 selected: (160,100) touches w2 so NOT loose; (100,100) is loose
    const looseW1 = getSelectedWiresLooseEndpoints(
      { components: [], wires, junctions },
      ['w1']
    );
    expect(looseW1).toEqual([
      { wireId: 'w1', x: 100, y: 100, style: 'PHASE' },
    ]);

    // w3 selected: (160,140) has junction j1, (220,140) is loose
    const looseW3 = getSelectedWiresLooseEndpoints(
      { components: [comp], wires, junctions },
      ['w3']
    );
    expect(looseW3).toEqual([
      { wireId: 'w3', x: 220, y: 140, style: 'NEUTRAL' },
    ]);
  });

  it('plans backtrack trimming and clamps at junctions or anchor', () => {
    const wires: WireSegment[] = [
      { id: 'h1', x1: 100, y1: 100, x2: 260, y2: 100, style: 'PHASE' },
      { id: 'v1', x1: 160, y1: 100, x2: 160, y2: 180, style: 'PHASE' },
    ];
    const junctions: JunctionNode[] = [{ id: 'j1', x: 160, y: 100 }];
    const sheet = { components: [], wires, junctions };

    // Partial backtrack on h1 from right loose end (260,100) to (200,100)
    const partial = findBacktrackTrimPlan(sheet, { x: 260, y: 100 }, { x: 200, y: 100 });
    expect(partial).not.toBeNull();
    expect(partial?.removedEntireSegment).toBe(false);
    expect(partial?.remainingWire).toEqual({ x1: 100, y1: 100, x2: 200, y2: 100 });

    // Overshoot past T-junction (160,100) clamps to (160,100)
    const clamped = findBacktrackTrimPlan(sheet, { x: 260, y: 100 }, { x: 120, y: 100 });
    expect(clamped?.newEnd).toEqual({ x: 160, y: 100 });
    expect(clamped?.removedEntireSegment).toBe(false);

    // Full removal of vertical branch v1 back to T-junction (160,100)
    const full = findBacktrackTrimPlan(sheet, { x: 160, y: 180 }, { x: 160, y: 80 });
    expect(full?.newEnd).toEqual({ x: 160, y: 100 });
    expect(full?.removedEntireSegment).toBe(true);

    // Extending forward returns null (not a trim)
    expect(findBacktrackTrimPlan(sheet, { x: 260, y: 100 }, { x: 300, y: 100 })).toBeNull();

    // Moving perpendicularly returns null
    expect(findBacktrackTrimPlan(sheet, { x: 260, y: 100 }, { x: 260, y: 140 })).toBeNull();
  });

  it('prunes orphaned junctions when fewer than 3 wire directions remain', () => {
    const remaining: WireSegment[] = [
      { id: 'h1', x1: 100, y1: 100, x2: 260, y2: 100, style: 'PHASE' },
    ];
    const junctions: JunctionNode[] = [{ id: 'j1', x: 160, y: 100 }];
    expect(pruneOrphanedJunctions(remaining, junctions)).toEqual([]);

    // 3 directions remaining keeps junction
    const tShape: WireSegment[] = [
      ...remaining,
      { id: 'v1', x1: 160, y1: 100, x2: 160, y2: 180, style: 'PHASE' },
    ];
    expect(pruneOrphanedJunctions(tShape, junctions)).toHaveLength(1);
  });

  it('trimWireFromEndpoint removes orphaned junction in documentStore and supports undo', () => {
    const store = useDocumentStore.getState();
    store.newDocument();
    store.addWires([{ x1: 100, y1: 100, x2: 260, y2: 100 }], 'PHASE');
    store.addWires([{ x1: 160, y1: 100, x2: 160, y2: 180 }], 'PHASE');

    const before = useDocumentStore.getState().getActiveSheet();
    expect(before.junctions).toHaveLength(1);

    const plan = findBacktrackTrimPlan(before, { x: 160, y: 180 }, { x: 160, y: 100 });
    expect(plan).not.toBeNull();
    useDocumentStore.getState().trimWireFromEndpoint(plan!);

    const after = useDocumentStore.getState().getActiveSheet();
    expect(after.wires).toHaveLength(1);
    expect(after.junctions).toHaveLength(0);

    // Undo restores both wire and junction
    useDocumentStore.getState().undo();
    const undone = useDocumentStore.getState().getActiveSheet();
    expect(undone.wires).toHaveLength(2);
    expect(undone.junctions).toHaveLength(1);
  });

  it('selects full connected wire net including junctions and branches across T-junctions', () => {
    const wires: WireSegment[] = [
      { id: 'a1', x1: 100, y1: 100, x2: 160, y2: 100, style: 'PHASE' },
      { id: 'a2', x1: 160, y1: 100, x2: 160, y2: 160, style: 'NEUTRAL' },
      { id: 'a3', x1: 160, y1: 160, x2: 240, y2: 160, style: 'PHASE' },
      // T-junction at (240, 160) splits into two branches
      { id: 'b1', x1: 240, y1: 160, x2: 240, y2: 220, style: 'PHASE' },
      { id: 'b2', x1: 240, y1: 160, x2: 300, y2: 160, style: 'PHASE' },
      // Second junction on b2 interior at (280, 160) with a branch going down
      { id: 'c1', x1: 280, y1: 160, x2: 280, y2: 220, style: 'PHASE' },
      // Unrelated perpendicular crossing over a1 at (130, 100) without a junction
      { id: 'cross', x1: 130, y1: 60, x2: 130, y2: 140, style: 'NEUTRAL' },
    ];
    const junctions: JunctionNode[] = [
      { id: 'j1', x: 240, y: 160 },
      { id: 'j2', x: 280, y: 160 },
      // Unrelated junction elsewhere
      { id: 'j_other', x: 400, y: 400 },
    ];
    const sheet = { components: [], wires, junctions };

    const expected = ['a1', 'a2', 'a3', 'b1', 'b2', 'c1', 'j1', 'j2'];
    expect(selectConnectedWireChain(sheet, 'a2').sort()).toEqual(expected);
    // Starting from a junction directly selects the same full net
    expect(selectConnectedWireChain(sheet, 'j1').sort()).toEqual(expected);
    // The crossing wire without a junction stays isolated
    expect(selectConnectedWireChain(sheet, 'cross')).toEqual(['cross']);
  });

  it('connects 4-way wire crossings only when an explicit JunctionNode is present', () => {
    const wires: WireSegment[] = [
      { id: 'h', x1: 100, y1: 100, x2: 200, y2: 100, style: 'PHASE' },
      { id: 'v', x1: 150, y1: 50, x2: 150, y2: 150, style: 'PHASE' },
    ];

    // Without junction: isolated
    expect(
      selectConnectedWireChain({ components: [], wires, junctions: [] }, 'h')
    ).toEqual(['h']);

    // With junction at the crossing: both wires and the junction are selected
    const junctions: JunctionNode[] = [{ id: 'j_cross', x: 150, y: 100 }];
    expect(
      selectConnectedWireChain({ components: [], wires, junctions }, 'h').sort()
    ).toEqual(['h', 'j_cross', 'v']);
  });

  it('returns both endpoints for selected wires even when connected to pins, junctions, or other wires', () => {
    const comp: ComponentInstance = {
      id: 'c1',
      type: 'pilot_lamp',
      tag: 'H1',
      position: { x: 100, y: 100 },
      rotation: 0,
      mirrorX: false,
      props: {},
    };
    const wires: WireSegment[] = [
      // w1 starts on pilot_lamp pin (100, 80) and ends at L-corner (160, 80)
      { id: 'w1', x1: 100, y1: 80, x2: 160, y2: 80, style: 'PHASE' },
      // w2 meets w1 at (160, 80) and has junction at (160, 140)
      { id: 'w2', x1: 160, y1: 80, x2: 160, y2: 140, style: 'PHASE' },
    ];
    const junctions: JunctionNode[] = [{ id: 'j1', x: 160, y: 140 }];

    // Single wire w1 returns both connected endpoints
    expect(
      getSelectedWiresEndpoints({ wires }, ['w1'])
    ).toEqual([
      { wireId: 'w1', x: 100, y: 80, style: 'PHASE' },
      { wireId: 'w1', x: 160, y: 80, style: 'PHASE' },
    ]);

    // Both w1 and w2 selected: shared vertex (160, 80) is deduplicated
    expect(
      getSelectedWiresEndpoints({ wires }, ['w1', 'w2'])
    ).toEqual([
      { wireId: 'w1', x: 100, y: 80, style: 'PHASE' },
      { wireId: 'w1', x: 160, y: 80, style: 'PHASE' },
      { wireId: 'w2', x: 160, y: 140, style: 'PHASE' },
    ]);

    // With explicit wireId, backtrack trim works even from connected corner/junction/pin
    const sheet = { components: [comp], wires, junctions };
    // Without wireId, connected L-corner returns null
    expect(findBacktrackTrimPlan(sheet, { x: 160, y: 80 }, { x: 120, y: 80 })).toBeNull();
    // With wireId, shortening w1 from the L-corner succeeds
    const fromCorner = findBacktrackTrimPlan(sheet, { x: 160, y: 80 }, { x: 120, y: 80 }, 'w1');
    expect(fromCorner?.wireId).toBe('w1');
    expect(fromCorner?.remainingWire).toEqual({ x1: 100, y1: 80, x2: 120, y2: 80 });
    // With wireId, shortening w2 from the junction succeeds
    const fromJunction = findBacktrackTrimPlan(sheet, { x: 160, y: 140 }, { x: 160, y: 110 }, 'w2');
    expect(fromJunction?.wireId).toBe('w2');
    expect(fromJunction?.remainingWire).toEqual({ x1: 160, y1: 80, x2: 160, y2: 110 });
  });
});
