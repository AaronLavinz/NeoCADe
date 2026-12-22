import { describe, expect, it } from 'vitest';
import {
  getComponentWorldPins,
  GRID_STEP,
  isOnGrid,
  MVP_COMPONENT_SPECS,
  NeoCadeDocumentSchema,
  snapToGrid,
  WireSegmentSchema,
  type Rotation,
} from '../../src/model';

describe('Model Zod Schema & Grid Invariants', () => {
  it('validates a complete NeoCadeDocument v1.0.0', () => {
    const doc = {
      format: 'neocade',
      app: 'NeoCADe',
      schemaVersion: '1.0.0',
      metadata: {
        id: '11111111-1111-4111-8111-111111111111',
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      sheets: [
        {
          id: 'sheet-1',
          name: 'Hoja 1',
          sheetFormat: 'A4_LANDSCAPE',
          showGrid: true,
          titleBlock: {
            title: 'Prueba',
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
          ],
          wires: [
            {
              id: 'w1',
              x1: 100,
              y1: 40,
              x2: 100,
              y2: 80,
              style: 'PHASE',
            },
          ],
          junctions: [],
          annotations: [],
        },
      ],
    };

    const parsed = NeoCadeDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.metadata.title).toBe('Nuevo circuito');
    }
  });

  it('rejects diagonal wire segments', () => {
    const res = WireSegmentSchema.safeParse({
      id: 'w-diag',
      x1: 10,
      y1: 20,
      x2: 40,
      y2: 50,
      style: 'PHASE',
    });
    expect(res.success).toBe(false);
  });

  it('rejects zero-length wire segments', () => {
    const res = WireSegmentSchema.safeParse({
      id: 'w-zero',
      x1: 30,
      y1: 30,
      x2: 30,
      y2: 30,
      style: 'PHASE',
    });
    expect(res.success).toBe(false);
  });

  it('rejects documents with empty sheets array', () => {
    const res = NeoCadeDocumentSchema.safeParse({
      format: 'neocade',
      schemaVersion: '1.0.0',
      metadata: {
        id: '11111111-1111-4111-8111-111111111111',
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      sheets: [],
    });
    expect(res.success).toBe(false);
  });

  it('snaps coordinates to integer multiples of GRID_STEP', () => {
    expect(snapToGrid(14)).toBe(10);
    expect(snapToGrid(15)).toBe(20);
    expect(snapToGrid(-14)).toBe(-10);
    expect(isOnGrid(40)).toBe(true);
    expect(isOnGrid(45)).toBe(false);
    expect(isOnGrid(40.5)).toBe(false);
  });

  it('aligns 100% of MVP component pins to GRID_STEP across all 4 rotations and mirrorX', () => {
    const rotations: readonly Rotation[] = [0, 90, 180, 270];
    const mirrors = [false, true] as const;

    for (const spec of MVP_COMPONENT_SPECS) {
      for (const rotation of rotations) {
        for (const mirrorX of mirrors) {
          const worldPins = getComponentWorldPins(
            {
              id: `test-${spec.type}`,
              position: { x: 200, y: 300 },
              rotation,
              mirrorX,
            },
            spec.pins
          );
          for (const wp of worldPins) {
            expect(
              isOnGrid(wp.x, GRID_STEP),
              `${spec.type} pin ${wp.pinId} rot=${rotation} mirrorX=${mirrorX} x=${wp.x}`
            ).toBe(true);
            expect(
              isOnGrid(wp.y, GRID_STEP),
              `${spec.type} pin ${wp.pinId} rot=${rotation} mirrorX=${mirrorX} y=${wp.y}`
            ).toBe(true);
          }
        }
      }
    }
  });
});
