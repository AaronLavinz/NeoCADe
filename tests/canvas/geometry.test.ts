import { describe, expect, it } from 'vitest';
import {
  findNearestPin,
  hitTestSheet,
  normalizeRect,
  selectByMarquee,
} from '../../src/canvas/geometry';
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
      firm: '',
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
});
