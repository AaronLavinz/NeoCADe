import { describe, expect, it } from 'vitest';
import {
  createInitialRuntimeState,
  extractTopology,
  mergeCollinearWires,
  stepSimulation,
} from '../../src/engine';
import type { SheetDocument, WireSegment } from '../../src/model';

function makeSheet(
  partial: Partial<Pick<SheetDocument, 'components' | 'wires' | 'junctions'>>
): SheetDocument {
  return {
    id: 'test-sheet',
    name: 'Test',
    sheetFormat: 'A4_LANDSCAPE',
    showGrid: true,
    titleBlock: {
      drawnBy: '',
      checkedBy: '',
      date: '',
      checkedDate: '',
      firm: '',
      checkedFirm: '',
      entity: '',
      title: 'Test',
      fileName: 'test.neocade.json',
      sheetNumber: '1 de 1',
    },
    components: partial.components ?? [],
    wires: partial.wires ?? [],
    junctions: partial.junctions ?? [],
    annotations: [],
  };
}

describe('Topology Extraction & IEC 60617 Crossing Rules', () => {
  it('isolates perpendicular wire crossings (+) when no JunctionNode exists', () => {
    // Horizontal wire: L1 from (0, 20) to (60, 20)
    // Vertical wire: N from (30, 0) to (30, 40)
    // Crossing at (30, 20) has NO junction -> MUST NOT connect!
    const sheet = makeSheet({
      components: [
        {
          id: 'src-l1',
          type: 'supply_l1',
          tag: 'L1',
          position: { x: 0, y: 20 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'src-n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 30, y: 0 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w-h', x1: 0, y1: 20, x2: 60, y2: 20, style: 'PHASE' },
        { id: 'w-v', x1: 30, y1: 0, x2: 30, y2: 40, style: 'NEUTRAL' },
      ],
    });

    const topo = extractTopology(sheet);
    expect(topo.autoTJunctions).toHaveLength(0);
    expect(topo.subSegments).toHaveLength(2);

    const init = createInitialRuntimeState(sheet);
    const res = stepSimulation(sheet, init);
    expect(res.status).toBe('RUNNING');
    expect(res.wirePotentials.get('w-h')).toEqual(['L1']);
    expect(res.wirePotentials.get('w-v')).toEqual(['N']);
  });

  it('connects perpendicular crossing when an explicit JunctionNode is placed', () => {
    const sheet = makeSheet({
      components: [
        {
          id: 'src-l1',
          type: 'supply_l1',
          tag: 'L1',
          position: { x: 0, y: 20 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'src-n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 30, y: 0 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        { id: 'w-h', x1: 0, y1: 20, x2: 60, y2: 20, style: 'PHASE' },
        { id: 'w-v', x1: 30, y1: 0, x2: 30, y2: 40, style: 'NEUTRAL' },
      ],
      junctions: [{ id: 'j1', x: 30, y: 20 }],
    });

    const topo = extractTopology(sheet);
    expect(topo.subSegments).toHaveLength(4);

    const init = createInitialRuntimeState(sheet);
    const res = stepSimulation(sheet, init);
    // Explicit junction connects L1 and N -> direct unprotected short circuit
    expect(res.status).toBe('FAULT_STOP');
    expect(res.faultPairs).toEqual([['L1', 'N']]);
  });

  it('automatically creates T-junction and conducts when a wire endpoint lands on another wire interior', () => {
    const sheet = makeSheet({
      components: [
        {
          id: 'src-l1',
          type: 'supply_l1',
          tag: 'L1',
          position: { x: 0, y: 20 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'src-n',
          type: 'supply_n',
          tag: 'N',
          position: { x: 30, y: 100 },
          rotation: 0,
          mirrorX: false,
          props: {},
        },
        {
          id: 'lamp',
          type: 'pilot_lamp',
          tag: '-H1',
          position: { x: 30, y: 80 }, // X1=(30,60), X2=(30,100)
          rotation: 0,
          mirrorX: false,
          props: {},
        },
      ],
      wires: [
        // Horizontal bus from (0,20) to (60,20)
        { id: 'w-bus', x1: 0, y1: 20, x2: 60, y2: 20, style: 'PHASE' },
        // Vertical T-drop starting strictly inside w-bus at (30,20) down to lamp X1 (30,60)
        { id: 'w-drop', x1: 30, y1: 20, x2: 30, y2: 60, style: 'PHASE' },
      ],
    });

    const topo = extractTopology(sheet);
    expect(topo.autoTJunctions).toEqual([{ x: 30, y: 20 }]);

    const init = createInitialRuntimeState(sheet);
    const res = stepSimulation(sheet, init);
    expect(res.status).toBe('RUNNING');
    expect(res.components.get('lamp')?.energized).toBe(true);
  });

  it('merges overlapping and contiguous collinear segments of the same style', () => {
    const wires: WireSegment[] = [
      { id: 'w1', x1: 0, y1: 20, x2: 40, y2: 20, style: 'PHASE' },
      { id: 'w2', x1: 40, y1: 20, x2: 80, y2: 20, style: 'PHASE' },
      { id: 'w3', x1: 20, y1: 20, x2: 60, y2: 20, style: 'PHASE' },
      { id: 'w4', x1: 100, y1: 20, x2: 140, y2: 20, style: 'PHASE' },
      { id: 'w5', x1: 0, y1: 20, x2: 40, y2: 20, style: 'NEUTRAL' },
    ];

    const merged = mergeCollinearWires(wires);
    expect(merged).toHaveLength(3);
    expect(
      merged.some(
        (w) => w.style === 'PHASE' && w.x1 === 0 && w.x2 === 80 && w.y1 === 20
      )
    ).toBe(true);
    expect(
      merged.some(
        (w) => w.style === 'PHASE' && w.x1 === 100 && w.x2 === 140 && w.y1 === 20
      )
    ).toBe(true);
    expect(
      merged.some(
        (w) => w.style === 'NEUTRAL' && w.x1 === 0 && w.x2 === 40 && w.y1 === 20
      )
    ).toBe(true);
  });
});
