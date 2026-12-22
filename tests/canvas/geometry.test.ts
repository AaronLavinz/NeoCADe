import { describe, expect, it } from 'vitest';
import {
  findNearestPin,
  findNearestWirePoint,
  getDefaultLabelOffset,
  hitTestSheet,
  normalizeRect,
  selectByMarquee,
} from '../../src/canvas/geometry';
import { getComponentSpec } from '../../src/model/componentSpecs';
import type { SheetDocument } from '../../src/model/types';

function makeTestSheet(): SheetDocument {
  return {
    id: 'sheet-test',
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
    components: [
      {
        id: 'c1',
        type: 'coil_contactor',
        tag: '-KM1',
        position: { x: 100, y: 100 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
      {
        id: 'c2',
        type: 'coil_contactor',
        tag: '-KM2',
        position: { x: 300, y: 100 },
        rotation: 0,
        mirrorX: false,
        props: {},
      },
    ],
    wires: [
      { id: 'w1', x1: 100, y1: 120, x2: 100, y2: 200, style: 'PHASE' },
      { id: 'w2', x1: 100, y1: 200, x2: 300, y2: 200, style: 'PHASE' },
    ],
    junctions: [{ id: 'j1', x: 100, y: 200 }],
    annotations: [],
  };
}

describe('Canvas geometry, hit-testing, marquee selection, and pin magnet', () => {
  it('distinguishes left-to-right (contain) vs right-to-left (intersect) marquee selection', () => {
    const sheet = makeTestSheet();
    // Box completely covers c1, w1, j1 and partially overlaps w2, does not touch c2
    const rect = normalizeRect(60, 60, 150, 220);

    const contained = selectByMarquee(sheet, rect, 'contain');
    expect(contained).toContain('c1');
    expect(contained).toContain('w1');
    expect(contained).toContain('j1');
    expect(contained).not.toContain('w2');
    expect(contained).not.toContain('c2');

    const intersected = selectByMarquee(sheet, rect, 'intersect');
    expect(intersected).toContain('c1');
    expect(intersected).toContain('w1');
    expect(intersected).toContain('j1');
    expect(intersected).toContain('w2');
    expect(intersected).not.toContain('c2');
  });

  it('hit-tests junctions, components, and wires with proper priority', () => {
    const sheet = makeTestSheet();
    expect(hitTestSheet(sheet, { x: 100, y: 200 })).toEqual({
      kind: 'junction',
      id: 'j1',
    });
    expect(hitTestSheet(sheet, { x: 100, y: 100 })).toEqual({
      kind: 'component',
      id: 'c1',
    });
    expect(hitTestSheet(sheet, { x: 200, y: 202 })).toEqual({
      kind: 'wire',
      id: 'w2',
    });
    expect(hitTestSheet(sheet, { x: 500, y: 500 })).toBeNull();
  });

  it('snaps to the nearest pin within 0.6 * GRID_STEP = 6 units', () => {
    const sheet = makeTestSheet();
    // coil_contactor at (100, 100) has A1 at (100, 80) and A2 at (100, 120)
    const nearA1 = findNearestPin(sheet.components, { x: 103, y: 82 });
    expect(nearA1).not.toBeNull();
    expect(nearA1).toMatchObject({ componentId: 'c1', pinId: 'A1', x: 100, y: 80 });

    const tooFar = findNearestPin(sheet.components, { x: 120, y: 80 });
    expect(tooFar).toBeNull();
  });

  it('places default IEC labels cleanly to the left of multi-pole symbols and motors without overlap', () => {
    const q1 = getDefaultLabelOffset(getComponentSpec('fuse_disconnector_3p')!);
    const km1 = getDefaultLabelOffset(getComponentSpec('contactor_3p')!);
    const f1 = getDefaultLabelOffset(getComponentSpec('thermal_relay_3p')!);
    const qm1 = getDefaultLabelOffset(getComponentSpec('motor_breaker_3p')!);
    const m1 = getDefaultLabelOffset(getComponentSpec('motor_3ph_3t')!);
    const h1 = getDefaultLabelOffset(getComponentSpec('pilot_lamp')!);

    // 3P poles extend to x = -20 (blades to -27, thermal box to -28, motor breaker trip to -34)
    expect(q1.dx).toBeLessThanOrEqual(-30);
    expect(km1.dx).toBeLessThanOrEqual(-30);
    expect(f1.dx).toBeLessThanOrEqual(-32);
    expect(qm1.dx).toBeLessThanOrEqual(-36);
    // Motor circle has radius 18 (left edge at x = -18)
    expect(m1.dx).toBeLessThanOrEqual(-22);
    // 1P pilot lamp stays compact
    expect(h1.dx).toBe(-16);
  });

  it('snaps to the nearest on-grid point along existing wires and respects excludeWireId', () => {
    const sheet = makeTestSheet();
    // w1 is vertical: (100,120) -> (100,200)
    // w2 is horizontal: (100,200) -> (300,200)
    expect(findNearestWirePoint(sheet.wires, { x: 103, y: 154 })).toEqual({
      wireId: 'w1',
      x: 100,
      y: 150,
    });

    expect(findNearestWirePoint(sheet.wires, { x: 187, y: 196 })).toEqual({
      wireId: 'w2',
      x: 190,
      y: 200,
    });

    // Clamps to segment bounds when near an endpoint
    expect(findNearestWirePoint(sheet.wires, { x: 304, y: 200 })).toEqual({
      wireId: 'w2',
      x: 300,
      y: 200,
    });

    // Too far away from any wire
    expect(findNearestWirePoint(sheet.wires, { x: 200, y: 220 })).toBeNull();

    // Excludes the wire currently being extended
    expect(findNearestWirePoint(sheet.wires, { x: 103, y: 154 }, undefined, 'w1')).toBeNull();
    expect(findNearestWirePoint(sheet.wires, { x: 100, y: 198 }, undefined, 'w1')).toEqual({
      wireId: 'w2',
      x: 100,
      y: 200,
    });
  });
});
