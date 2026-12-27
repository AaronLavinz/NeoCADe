import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyElasticMove, applyElasticRotate } from '../../src/canvas/rubberBand';
import { useDocumentStore } from '../../src/store/documentStore';
import { NeoCadeDocumentSchema, WireSegmentSchema } from '../../src/model/schema';
import { getComponentSpec } from '../../src/model/componentSpecs';
import { getComponentWorldPins } from '../../src/model/grid';
import { extractTopology } from '../../src/engine/topology';
import { createInitialRuntimeState, stepSimulation } from '../../src/engine';
import type { SheetDocument, WireSegment } from '../../src/model/types';

let seq = 1;
function nextId(): string {
  seq += 1;
  return `rb-${seq}`;
}

function assertAllWiresValid(sheet: SheetDocument): void {
  for (const w of sheet.wires) {
    const parsed = WireSegmentSchema.safeParse(w);
    expect(parsed.success, `Invalid wire ${JSON.stringify(w)}`).toBe(true);
  }
}

function hasWire(
  wires: readonly WireSegment[],
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return wires.some(
    (w) =>
      Math.min(w.x1, w.x2) === minX &&
      Math.max(w.x1, w.x2) === maxX &&
      Math.min(w.y1, w.y2) === minY &&
      Math.max(w.y1, w.y2) === maxY
  );
}

describe('Orthogonal rubber-banding (Ctrl+Drag / Ctrl+Arrow elastic move)', () => {
  beforeEach(() => {
    seq = 1;
    useDocumentStore.getState().newDocument();
  });

  it('stretches and shrinks a connected wire axially when moving along its axis', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 120 })!;
    // supply_l1 pin is at (100, 50); coil A1 is at (100, 100)
    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: a1Pin.y }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();

    // Move coil down by +40
    const stretched = applyElasticMove(base, [coil.id], 0, 40, nextId, { cleanup: true });
    assertAllWiresValid(stretched);
    expect(stretched.wires).toHaveLength(1);
    expect(hasWire(stretched.wires, l1Pin.x, l1Pin.y, a1Pin.x, a1Pin.y + 40)).toBe(true);

    // Move coil up by -20 (shrinks wire)
    const shrunk = applyElasticMove(base, [coil.id], 0, -20, nextId, { cleanup: true });
    assertAllWiresValid(shrunk);
    expect(shrunk.wires).toHaveLength(1);
    expect(hasWire(shrunk.wires, l1Pin.x, l1Pin.y, a1Pin.x, a1Pin.y - 20)).toBe(true);
  });

  it('slides a wire ending at a free L-corner (KiCad/EPLAN style) without adding extra bends', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 60, y: 40 })!;
    const coil = doc.addComponent('coil_contactor', { x: 140, y: 140 })!;
    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    // Route L-shaped wire: (60, 50) -> (140, 50) [free L-corner] -> (140, 120)
    doc.addWires(
      [
        { x1: l1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: l1Pin.y },
        { x1: a1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: a1Pin.y },
      ],
      'PHASE'
    );
    const base = useDocumentStore.getState().getActiveSheet();
    expect(base.wires).toHaveLength(2);

    // Drag coil diagonally (+30, +20): vertical segment slides right to x=170, horizontal stretches to 170
    const moved = applyElasticMove(base, [coil.id], 30, 20, nextId, { cleanup: true });
    assertAllWiresValid(moved);
    expect(moved.wires).toHaveLength(2);
    expect(hasWire(moved.wires, l1Pin.x, l1Pin.y, a1Pin.x + 30, l1Pin.y)).toBe(true);
    expect(hasWire(moved.wires, a1Pin.x + 30, l1Pin.y, a1Pin.x + 30, a1Pin.y + 20)).toBe(true);
  });

  it('inserts an orthogonal L-bend when the far end is anchored to another component pin', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 120 })!;
    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: a1Pin.y }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();

    // Drag coil right by +40: l1Pin stays fixed, wire exits vertically first then turns horizontal
    const moved = applyElasticMove(base, [coil.id], 40, 0, nextId, { cleanup: true });
    assertAllWiresValid(moved);
    expect(moved.wires).toHaveLength(2);
    expect(hasWire(moved.wires, l1Pin.x, l1Pin.y, l1Pin.x, a1Pin.y)).toBe(true);
    expect(hasWire(moved.wires, l1Pin.x, a1Pin.y, a1Pin.x + 40, a1Pin.y)).toBe(true);
  });

  it('keeps internal wires rigid when multi-selecting components while stretching external wires', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const pb = doc.addComponent('pushbutton_no', { x: 100, y: 100 })!;
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 180 })!;

    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const pbPins = getComponentWorldPins(pb, getComponentSpec('pushbutton_no')!.pins);
    const pbTop = pbPins.find((p) => p.pinId === '3')!;
    const pbBot = pbPins.find((p) => p.pinId === '4')!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    doc.addWires(
      [
        { x1: l1Pin.x, y1: l1Pin.y, x2: pbTop.x, y2: pbTop.y },
        { x1: pbBot.x, y1: pbBot.y, x2: a1Pin.x, y2: a1Pin.y },
      ],
      'PHASE'
    );
    const base = useDocumentStore.getState().getActiveSheet();

    // Multi-select pb + coil and move right by +30, down by +20
    const moved = applyElasticMove(base, [pb.id, coil.id], 30, 20, nextId, { cleanup: true });
    assertAllWiresValid(moved);

    // Internal wire between pbBot and a1Pin moved rigidly by (+30, +20)
    expect(
      hasWire(moved.wires, pbBot.x + 30, pbBot.y + 20, a1Pin.x + 30, a1Pin.y + 20)
    ).toBe(true);
    // External wire from stationary l1Pin to moved pbTop formed an orthogonal L-bend
    expect(hasWire(moved.wires, l1Pin.x, l1Pin.y, l1Pin.x, pbTop.y + 20)).toBe(true);
    expect(hasWire(moved.wires, l1Pin.x, pbTop.y + 20, pbTop.x + 30, pbTop.y + 20)).toBe(true);
  });

  it('keeps all branches attached when dragging a JunctionNode', () => {
    const doc = useDocumentStore.getState();
    // Horizontal bus (60, 100) -> (200, 100), then T-branch down at (120, 100) -> (120, 160)
    doc.addWires([{ x1: 60, y1: 100, x2: 200, y2: 100 }], 'PHASE');
    doc.addWires([{ x1: 120, y1: 100, x2: 120, y2: 160 }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();
    expect(base.junctions).toHaveLength(1);
    const j = base.junctions[0]!;
    expect({ x: j.x, y: j.y }).toEqual({ x: 120, y: 100 });

    // Drag junction horizontally by +20 -> horizontal bus stays straight, vertical branch bends cleanly
    const movedH = applyElasticMove(base, [j.id], 20, 0, nextId, { cleanup: true });
    assertAllWiresValid(movedH);
    expect(movedH.junctions[0]).toMatchObject({ x: 140, y: 100 });
    expect(hasWire(movedH.wires, 60, 100, 200, 100)).toBe(true);
    // Vertical branch from (120, 160) stays connected to new junction (140, 100)
    const topo = extractTopology(movedH);
    expect(topo.vertexByPoint.has('140,100')).toBe(true);
    expect(topo.vertexByPoint.has('120,160')).toBe(true);
  });

  it('slides a dragged WireSegment while stretching perpendicular connected wires and carrying interior junctions', () => {
    const doc = useDocumentStore.getState();
    // U-shaped bus: left vertical (80, 40)->(80, 100), horizontal (80, 100)->(200, 100), right vertical (200, 100)->(200, 40)
    doc.addWires(
      [
        { x1: 80, y1: 40, x2: 80, y2: 100 },
        { x1: 80, y1: 100, x2: 200, y2: 100 },
        { x1: 200, y1: 40, x2: 200, y2: 100 },
      ],
      'PHASE'
    );
    // Add interior T-branch at (140, 100)->(140, 160) so auto T-junction is created
    doc.addWires([{ x1: 140, y1: 100, x2: 140, y2: 160 }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();
    const horizWire = base.wires.find((w) => w.y1 === 100 && w.y2 === 100)!;
    expect(horizWire).toBeDefined();
    expect(base.junctions).toHaveLength(1);

    // Drag the horizontal wire down by +20
    const moved = applyElasticMove(base, [horizWire.id], 0, 20, nextId, { cleanup: true });
    assertAllWiresValid(moved);

    // Horizontal wire moved to y=120
    expect(hasWire(moved.wires, 80, 120, 200, 120)).toBe(true);
    // Left and right vertical wires stretched down to y=120
    expect(hasWire(moved.wires, 80, 40, 80, 120)).toBe(true);
    expect(hasWire(moved.wires, 200, 40, 200, 120)).toBe(true);
    // Interior junction rode along to (140, 120) and vertical T-branch shrunk to (140, 120)->(140, 160)
    expect(moved.junctions[0]).toMatchObject({ x: 140, y: 120 });
    expect(hasWire(moved.wires, 140, 120, 140, 160)).toBe(true);
  });

  it('keeps stationary component pins connected via orthogonal stubs when dragging a wire directly', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    // Horizontal wire leaving l1Pin -> (180, l1Pin.y)
    doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: 180, y2: l1Pin.y }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();
    const wire = base.wires[0]!;

    // Drag the wire down by +20 while supply_l1 stays stationary
    const moved = applyElasticMove(base, [wire.id], 0, 20, nextId, { cleanup: true });
    assertAllWiresValid(moved);
    expect(hasWire(moved.wires, l1Pin.x, l1Pin.y + 20, 180, l1Pin.y + 20)).toBe(true);
    expect(hasWire(moved.wires, l1Pin.x, l1Pin.y, l1Pin.x, l1Pin.y + 20)).toBe(true);
  });

  it('respects IEC 60617 crossings (does not connect or drag perpendicular non-junction wires)', () => {
    const doc = useDocumentStore.getState();
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 140 })!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    // Vertical wire from (100, 40) to a1Pin (100, 120)
    // Crossing horizontal wire (40, 80) -> (160, 80) with NO JunctionNode
    doc.addWires([{ x1: 100, y1: 40, x2: 100, y2: a1Pin.y }], 'PHASE');
    doc.addWires([{ x1: 40, y1: 80, x2: 160, y2: 80 }], 'NEUTRAL');
    const base = useDocumentStore.getState().getActiveSheet();
    expect(base.junctions).toHaveLength(0);

    const moved = applyElasticMove(base, [coil.id], 30, 0, nextId, { cleanup: true });
    assertAllWiresValid(moved);
    // Crossing neutral wire is completely untouched and no junction was created
    expect(moved.junctions).toHaveLength(0);
    expect(hasWire(moved.wires, 40, 80, 160, 80)).toBe(true);
  });

  it('removes zero-length collapsed segments and integrates cleanly with transactional Undo/Redo', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 120 })!;
    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
      .find((p) => p.pinId === 'A1')!;

    doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: a1Pin.y }], 'PHASE');
    const beforeSheet = useDocumentStore.getState().getActiveSheet();
    const pastBefore = useDocumentStore.getState().past.length;

    // Simulate multi-frame elastic drag: move right +40, then back to 0, then right +30 and down +20
    useDocumentStore.getState().beginTransaction();
    useDocumentStore.getState().moveElementsElastic([coil.id], 40, 0, { draft: true, cleanup: false });
    // Returning to (0, 0) restores exact original wire geometry without leftover bends
    useDocumentStore.getState().moveElementsElastic([coil.id], 0, 0, { draft: true, cleanup: false });
    expect(useDocumentStore.getState().getActiveSheet().wires).toEqual(beforeSheet.wires);

    // Final position (+30, +20) and commit with cleanup
    useDocumentStore.getState().moveElementsElastic([coil.id], 30, 20, { draft: true, cleanup: true });
    useDocumentStore.getState().commitTransaction();

    // Exactly 1 Undo step recorded
    expect(useDocumentStore.getState().past.length).toBe(pastBefore + 1);
    const committed = useDocumentStore.getState().getActiveSheet();
    assertAllWiresValid(committed);

    // Single Undo reverts both component and wires cleanly
    useDocumentStore.getState().undo();
    const reverted = useDocumentStore.getState().getActiveSheet();
    expect(reverted.components).toEqual(beforeSheet.components);
    expect(reverted.wires).toEqual(beforeSheet.wires);

    // Discrete Ctrl+Arrow nudge collapses a 50-unit wire to length 0 without producing invalid wires
    useDocumentStore.getState().moveElementsElastic([coil.id], 0, -(a1Pin.y - l1Pin.y));
    const collapsed = useDocumentStore.getState().getActiveSheet();
    assertAllWiresValid(collapsed);
    expect(collapsed.wires).toHaveLength(0);
  });

  it('preserves full electrical continuity in the simulation engine after elastic drag', () => {
    const doc = useDocumentStore.getState();
    const l1 = doc.addComponent('supply_l1', { x: 100, y: 40 })!;
    const coil = doc.addComponent('coil_contactor', { x: 100, y: 120 })!;
    const neutral = doc.addComponent('supply_n', { x: 100, y: 200 })!;

    const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
    const coilPins = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins);
    const a1 = coilPins.find((p) => p.pinId === 'A1')!;
    const a2 = coilPins.find((p) => p.pinId === 'A2')!;
    const nPin = getComponentWorldPins(neutral, getComponentSpec('supply_n')!.pins)[0]!;

    doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1.x, y2: a1.y }], 'PHASE');
    doc.addWires([{ x1: a2.x, y1: a2.y, x2: nPin.x, y2: nPin.y }], 'NEUTRAL');

    // Drag coil diagonally (+60, +20) with Ctrl
    useDocumentStore.getState().moveElementsElastic([coil.id], 60, 20);
    const sheet = useDocumentStore.getState().getActiveSheet();
    assertAllWiresValid(sheet);

    const sim0 = createInitialRuntimeState(sheet);
    const sim1 = stepSimulation(sheet, sim0);
    expect(sim1.status).toBe('RUNNING');
    expect(sim1.components.get(coil.id)?.energized).toBe(true);
  });

  it('slides a 3-way T-junction along a horizontal bus without creating a 90° bend (-H1 green lamp scenario)', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
    const baseSheet = doc.sheets[0]!;

    // -H1 is at (360, 380), X1=(360, 360), X2=(360, 400), meeting neutral bus y=420 (240..420)
    // Move -H1 left by -30 -> X1=(330, 360), X2=(330, 400)
    const movedLeft = applyElasticMove(baseSheet, ['h1'], -30, 0, nextId, { cleanup: true });
    assertAllWiresValid(movedLeft);

    // Blue wire from -H1 X2 goes STRAIGHT DOWN (330, 400) -> (330, 420) with NO 90° horizontal dogleg
    expect(hasWire(movedLeft.wires, 330, 400, 330, 420)).toBe(true);
    // Horizontal neutral bus remains clean (240, 420) -> (420, 420)
    expect(hasWire(movedLeft.wires, 240, 420, 420, 420)).toBe(true);
    // No horizontal neutral stub at y=400
    expect(movedLeft.wires.some((w) => w.y1 === 400 && w.y2 === 400)).toBe(false);

    // Circuit still simulates identically (-H1 energizes when -Q1/-Q2 closed and -S1 pressed)
    let state = createInitialRuntimeState(movedLeft);
    let res = stepSimulation(movedLeft, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    state = res.state;
    res = stepSimulation(movedLeft, state, { pressedTags: ['-S1'] });
    expect(res.components.get('h1')?.energized).toBe(true);
    expect(res.components.get('km1-coil')?.energized).toBe(true);
  });

  it('extends a collinear bus cleanly in a straight line when a T-junction slides past the bus endpoint', () => {
    const doc = useDocumentStore.getState();
    const h1 = doc.addComponent('pilot_lamp', { x: 200, y: 100 })!;
    // Horizontal bus (100, 140) -> (260, 140) with a right vertical branch at (260, 100)->(260, 140)
    doc.addWires(
      [
        { x1: 100, y1: 140, x2: 260, y2: 140 },
        { x1: 260, y1: 100, x2: 260, y2: 140 },
      ],
      'NEUTRAL'
    );
    // T-branch from h1 X2 (200, 120) down to (200, 140) -> creates explicit JunctionNode at (200, 140)
    doc.addWires([{ x1: 200, y1: 120, x2: 200, y2: 140 }], 'NEUTRAL');
    const base = useDocumentStore.getState().getActiveSheet();
    expect(base.junctions).toHaveLength(1);
    expect(base.junctions[0]).toMatchObject({ x: 200, y: 140 });

    // Slide h1 right by +100 (to x=300, past the old right end x=260)
    const extended = applyElasticMove(base, [h1.id], 100, 0, nextId, { cleanup: true });
    assertAllWiresValid(extended);

    // Stem drops straight down at x=300 without any 90° dogleg
    expect(hasWire(extended.wires, 300, 120, 300, 140)).toBe(true);
    // Horizontal bus extended cleanly to (100, 140) -> (300, 140)
    expect(hasWire(extended.wires, 100, 140, 300, 140)).toBe(true);
    // Explicit junction relocated onto the new interior T-junction at (260, 140)
    expect(extended.junctions).toHaveLength(1);
    expect(extended.junctions[0]).toMatchObject({ x: 260, y: 140 });
  });

  it('slides a 3-way T-junction vertically along a vertical bus when moving a component vertically', () => {
    const doc = useDocumentStore.getState();
    const pb = doc.addComponent('pushbutton_no', { x: 160, y: 120 })!;
    const pbTop = getComponentWorldPins(pb, getComponentSpec('pushbutton_no')!.pins)
      .find((p) => p.pinId === '3')!;

    // Vertical bus at x=100 from y=40 to y=200
    doc.addWires([{ x1: 100, y1: 40, x2: 100, y2: 200 }], 'PHASE');
    // Horizontal stem from vertical bus (100, pbTop.y) to pbTop (160, pbTop.y) -> creates JunctionNode at (100, pbTop.y)
    doc.addWires([{ x1: 100, y1: pbTop.y, x2: pbTop.x, y2: pbTop.y }], 'PHASE');
    const base = useDocumentStore.getState().getActiveSheet();
    expect(base.junctions).toHaveLength(1);

    // Drag pb down by +30 -> horizontal stem slides straight down without 90° bend
    const moved = applyElasticMove(base, [pb.id], 0, 30, nextId, { cleanup: true });
    assertAllWiresValid(moved);
    expect(hasWire(moved.wires, 100, pbTop.y + 30, pbTop.x, pbTop.y + 30)).toBe(true);
    expect(hasWire(moved.wires, 100, 40, 100, 200)).toBe(true);
    expect(moved.junctions[0]).toMatchObject({ x: 100, y: pbTop.y + 30 });
  });

  it('detours around -F1 body instead of cutting through it when dragging -H2 above -F1', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
    const baseSheet = doc.sheets[0]!;

    // -F1 NO contact is at (420, 180) with pins 97=(420, 160) and 98=(420, 200).
    // -H2 is at (420, 380) with X1=(420, 360). Drag -H2 UP and RIGHT by (+240, -260) -> (660, 120), X1=(660, 100)
    const moved = applyElasticMove(baseSheet, ['h2'], 240, -260, nextId, { cleanup: true });
    assertAllWiresValid(moved);

    // No wire may cut vertically through -F1's body (x=420, y strictly between 160 and 200)
    const cutsThroughF1 = moved.wires.some(
      (w) =>
        w.x1 === 420 &&
        w.x2 === 420 &&
        Math.min(w.y1, w.y2) < 200 &&
        Math.max(w.y1, w.y2) > 160
    );
    expect(cutsThroughF1).toBe(false);

    // -F1 must NOT be short-circuited: with -Q1/-Q2 closed and thermal NOT tripped, -H2 stays OFF
    let state = createInitialRuntimeState(moved);
    let res = stepSimulation(moved, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('h2')?.energized).toBe(false);

    // When -F1 thermal trips, -H2 turns ON cleanly through the detoured wire!
    state = res.state;
    res = stepSimulation(moved, state, {
      actions: [{ type: 'TRIP_THERMAL', tag: '-F1' }],
    });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('h2')?.energized).toBe(true);
  });

  it('detours PHASE wire over the top of -H1 instead of overlapping NEUTRAL when dragging -H1 above the bus', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
    const baseSheet = doc.sheets[0]!;

    // -H1 is at (360, 380). Drag -H1 RIGHT and UP by (+200, -120) -> (560, 260), X1=(560, 240), X2=(560, 280)
    // Brown bus is at y=340, Blue neutral bus is at y=420.
    const moved = applyElasticMove(baseSheet, ['h1'], 200, -120, nextId, { cleanup: true });
    assertAllWiresValid(moved);

    // No PHASE wire may cut through -H1's body (x=560, y between 240 and 280) or overlap NEUTRAL at x=560 below 280
    const phaseThroughH1 = moved.wires.some(
      (w) =>
        w.style === 'PHASE' &&
        w.x1 === 560 &&
        w.x2 === 560 &&
        Math.max(w.y1, w.y2) > 240
    );
    expect(phaseThroughH1).toBe(false);

    // PHASE wire leaves X1=(560, 240) cleanly above the bulb to x=540 and routes around its left side to y=340
    expect(hasWire(moved.wires, 540, 240, 560, 240)).toBe(true);
    expect(hasWire(moved.wires, 540, 240, 540, 340)).toBe(true);
    // NEUTRAL wire goes straight down from X2=(560, 280) to the blue bus (560, 420)
    expect(hasWire(moved.wires, 560, 280, 560, 420)).toBe(true);

    // Simulation MUST NOT short-circuit L1 <-> N, and -H1 energizes cleanly when -S1 is pressed!
    let state = createInitialRuntimeState(moved);
    let res = stepSimulation(moved, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res.status).toBe('RUNNING');
    state = res.state;
    res = stepSimulation(moved, state, { pressedTags: ['-S1'] });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('h1')?.energized).toBe(true);
  });

  it('routes all 4 terminals of 3-phase motor -M1 (U1, V1, W1, PE) in separate non-shorting lanes when dragged', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
    const baseSheet = doc.sheets[0]!;

    // Drag 3-phase motor -M1 right and up by (+80, -40) so all 4 wires (L1, L2, L3, PE) must bend in parallel
    const movedRight = applyElasticMove(baseSheet, ['m1'], 80, -40, nextId, { cleanup: true });
    assertAllWiresValid(movedRight);

    let state = createInitialRuntimeState(movedRight);
    let res = stepSimulation(movedRight, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res.status).toBe('RUNNING');
    state = res.state;
    res = stepSimulation(movedRight, state, { pressedTags: ['-S1'] });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Also drag -M1 UP and RIGHT into clear space (+360, -140): all 4 wires must detour around -F1 with zero shorts
    const movedAboveF1 = applyElasticMove(baseSheet, ['m1'], 360, -140, nextId, { cleanup: true });
    assertAllWiresValid(movedAboveF1);
    let state2 = createInitialRuntimeState(movedAboveF1);
    let res2 = stepSimulation(movedAboveF1, state2, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res2.status).toBe('RUNNING');
    state2 = res2.state;
    res2 = stepSimulation(movedAboveF1, state2, { pressedTags: ['-S1'] });
    expect(res2.status).toBe('RUNNING');
    expect(res2.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
  });

  it('routes all 6 terminals of 3-phase contactor -KM1 without phase-to-phase short circuits', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const doc = NeoCadeDocumentSchema.parse(JSON.parse(raw));
    const baseSheet = doc.sheets[0]!;

    // Drag 3-phase power contactor -KM1 horizontally by +80 (clear of wp-pe at x=140)
    const moved = applyElasticMove(baseSheet, ['km1-pwr'], 80, 0, nextId, { cleanup: true });
    assertAllWiresValid(moved);

    let state = createInitialRuntimeState(moved);
    let res = stepSimulation(moved, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res.status).toBe('RUNNING');
    state = res.state;
    res = stepSimulation(moved, state, { pressedTags: ['-S1'] });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });
  });

  it('commits a multi-step Ctrl+Arrow session as 1 atomic Undo step without mid-flight wire fusion', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
      'utf8'
    );
    const loaded = useDocumentStore.getState().loadDocument(JSON.parse(raw));
    expect(loaded).toBe(true);

    const beforeSheet = useDocumentStore.getState().getActiveSheet();
    const pastBefore = useDocumentStore.getState().past.length;

    // Simulate holding Ctrl and pressing ArrowRight 8 times (+80) passing across wp-pe (x=140) on step 6 (+60)
    useDocumentStore.getState().beginTransaction();
    for (let step = 1; step <= 8; step++) {
      useDocumentStore
        .getState()
        .moveElementsElastic(['km1-pwr'], step * 10, 0, { draft: true, cleanup: false });
    }
    // Releasing Ctrl runs cleanup and commits EXACTLY 1 Undo step
    useDocumentStore
      .getState()
      .moveElementsElastic(['km1-pwr'], 80, 0, { draft: true, cleanup: true });
    useDocumentStore.getState().commitTransaction();

    expect(useDocumentStore.getState().past.length).toBe(pastBefore + 1);

    // Passing across wp-pe mid-flight did NOT fuse or short-circuit anything!
    const afterSheet = useDocumentStore.getState().getActiveSheet();
    assertAllWiresValid(afterSheet);
    let state = createInitialRuntimeState(afterSheet);
    let res = stepSimulation(afterSheet, state, {
      actions: [
        { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
        { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
      ],
    });
    expect(res.status).toBe('RUNNING');
    state = res.state;
    res = stepSimulation(afterSheet, state, { pressedTags: ['-S1'] });
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('m1')?.motor).toEqual({
      state: 'RUNNING_CW',
      mode: 'DIRECT',
    });

    // Single Ctrl+Z reverts the entire 8-step arrow move back to exact original sheet
    useDocumentStore.getState().undo();
    expect(useDocumentStore.getState().getActiveSheet()).toEqual(beforeSheet);
  });

  describe('Elastic rotation (Ctrl+R / Ctrl+Shift+R)', () => {
    it('rotates a 2-pin coil by +90°, -90°, and 180° while keeping L1 and N connected without shorts', () => {
      const doc = useDocumentStore.getState();
      const l1 = doc.addComponent('supply_l1', { x: 140, y: 40 })!;
      const coil = doc.addComponent('coil_contactor', { x: 140, y: 140 })!;
      const n = doc.addComponent('supply_n', { x: 140, y: 240 })!;

      const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
      const coilPins = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins);
      const a1 = coilPins.find((p) => p.pinId === 'A1')!;
      const a2 = coilPins.find((p) => p.pinId === 'A2')!;
      const nPin = getComponentWorldPins(n, getComponentSpec('supply_n')!.pins)[0]!;

      doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1.x, y2: a1.y }], 'PHASE');
      doc.addWires([{ x1: a2.x, y1: a2.y, x2: nPin.x, y2: nPin.y }], 'NEUTRAL');
      const base = useDocumentStore.getState().getActiveSheet();

      for (const delta of [90, -90, 180] as const) {
        const rotated = applyElasticRotate(base, [coil.id], delta, nextId, { cleanup: true });
        assertAllWiresValid(rotated);

        const rotCoil = rotated.components.find((c) => c.id === coil.id)!;
        const expectedRot = ((delta % 360) + 360) % 360;
        expect(rotCoil.rotation).toBe(expectedRot);

        // Live electrical simulation must energize the coil cleanly with zero short circuits
        const initState = createInitialRuntimeState(rotated);
        const sim = stepSimulation(rotated, initState);
        expect(sim.status).toBe('RUNNING');
        expect(sim.components.get(coil.id)?.energized).toBe(true);
      }
    });

    it('slides a free L-corner cleanly when rotating a connected component', () => {
      const doc = useDocumentStore.getState();
      const l1 = doc.addComponent('supply_l1', { x: 60, y: 40 })!;
      const coil = doc.addComponent('coil_contactor', { x: 140, y: 140 })!;
      const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
      const a1Pin = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins)
        .find((p) => p.pinId === 'A1')!;

      // L-shaped wire: (60, 50) -> (140, 50) [free L-corner] -> (140, 120) [A1]
      doc.addWires(
        [
          { x1: l1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: l1Pin.y },
          { x1: a1Pin.x, y1: l1Pin.y, x2: a1Pin.x, y2: a1Pin.y },
        ],
        'PHASE'
      );
      const base = useDocumentStore.getState().getActiveSheet();

      // Rotate +90°: A1 moves from (140, 120) to (160, 140); free L-corner slides to (160, 50)
      const rotated = applyElasticRotate(base, [coil.id], 90, nextId, { cleanup: true });
      assertAllWiresValid(rotated);
      expect(rotated.wires).toHaveLength(2);
      expect(hasWire(rotated.wires, l1Pin.x, l1Pin.y, 160, l1Pin.y)).toBe(true);
      expect(hasWire(rotated.wires, 160, l1Pin.y, 160, 140)).toBe(true);
    });

    it('rotates a 3-pole contactor +90° in direct-start fixture without shorting phases or losing motor run', () => {
      const raw = readFileSync(
        resolve(process.cwd(), 'tests/circuits/fixtures/01-direct-start.neocade.json'),
        'utf8'
      );
      const loaded = useDocumentStore.getState().loadDocument(JSON.parse(raw));
      expect(loaded).toBe(true);

      const base = useDocumentStore.getState().getActiveSheet();
      const rotated = applyElasticRotate(base, ['km1-pwr'], 90, nextId, { cleanup: true });
      assertAllWiresValid(rotated);

      expect(rotated.components.find((c) => c.id === 'km1-pwr')?.rotation).toBe(90);

      let state = createInitialRuntimeState(rotated);
      let res = stepSimulation(rotated, state, {
        actions: [
          { type: 'SET_BREAKER_CLOSED', tag: '-Q1', closed: true },
          { type: 'SET_BREAKER_CLOSED', tag: '-Q2', closed: true },
        ],
      });
      expect(res.status).toBe('RUNNING');
      state = res.state;
      res = stepSimulation(rotated, state, { pressedTags: ['-S1'] });
      expect(res.status).toBe('RUNNING');
      expect(res.components.get('m1')?.motor).toEqual({
        state: 'RUNNING_CW',
        mode: 'DIRECT',
      });
    });

    it('commits a multi-tap Ctrl+R session as 1 atomic Undo step', () => {
      const doc = useDocumentStore.getState();
      const l1 = doc.addComponent('supply_l1', { x: 140, y: 40 })!;
      const coil = doc.addComponent('coil_contactor', { x: 140, y: 140 })!;
      const n = doc.addComponent('supply_n', { x: 140, y: 240 })!;
      const l1Pin = getComponentWorldPins(l1, getComponentSpec('supply_l1')!.pins)[0]!;
      const coilPins = getComponentWorldPins(coil, getComponentSpec('coil_contactor')!.pins);
      const a1 = coilPins.find((p) => p.pinId === 'A1')!;
      const a2 = coilPins.find((p) => p.pinId === 'A2')!;
      const nPin = getComponentWorldPins(n, getComponentSpec('supply_n')!.pins)[0]!;

      doc.addWires([{ x1: l1Pin.x, y1: l1Pin.y, x2: a1.x, y2: a1.y }], 'PHASE');
      doc.addWires([{ x1: a2.x, y1: a2.y, x2: nPin.x, y2: nPin.y }], 'NEUTRAL');

      const beforeSheet = useDocumentStore.getState().getActiveSheet();
      const pastBefore = useDocumentStore.getState().past.length;

      // Simulate holding Ctrl and pressing R twice (90° -> 180°), then releasing Ctrl
      useDocumentStore.getState().beginTransaction();
      useDocumentStore
        .getState()
        .rotateComponentsElastic([coil.id], 90, { draft: true, cleanup: false });
      useDocumentStore
        .getState()
        .rotateComponentsElastic([coil.id], 180, { draft: true, cleanup: false });
      useDocumentStore
        .getState()
        .rotateComponentsElastic([coil.id], 180, { draft: true, cleanup: true });
      useDocumentStore.getState().commitTransaction();

      expect(useDocumentStore.getState().past.length).toBe(pastBefore + 1);
      const afterSheet = useDocumentStore.getState().getActiveSheet();
      expect(afterSheet.components.find((c) => c.id === coil.id)?.rotation).toBe(180);

      const sim = stepSimulation(afterSheet, createInitialRuntimeState(afterSheet));
      expect(sim.status).toBe('RUNNING');
      expect(sim.components.get(coil.id)?.energized).toBe(true);

      // Single Undo reverts completely
      useDocumentStore.getState().undo();
      expect(useDocumentStore.getState().getActiveSheet()).toEqual(beforeSheet);
    });
  });
});
