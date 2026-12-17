import { describe, expect, it } from 'vitest';
import {
  clampZoom,
  computeFitToSheet,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
  type CameraState,
} from '../../src/canvas/camera';
import { getSheetMetrics } from '../../src/canvas/sheetMetrics';
import { isOnGrid } from '../../src/model/grid';
import { GRID_STEP, type SheetFormat } from '../../src/model/types';

describe('Figma-Style SVG Camera Math', () => {
  it('keeps the world coordinate under the cursor mathematically stationary during zoomAtPoint', () => {
    let camera: CameraState = { panX: 45, panY: -30, zoom: 1.0 };
    const pointerX = 412;
    const pointerY = 287;

    const worldBefore = screenToWorld(camera, pointerX, pointerY);

    const zoomSequence = [1.35, 2.1, 3.8, 1.6, 0.45, 0.9, 4.9];
    for (const nextZoom of zoomSequence) {
      camera = zoomAtPoint(camera, pointerX, pointerY, nextZoom);
      const worldAfter = screenToWorld(camera, pointerX, pointerY);
      expect(worldAfter.x).toBeCloseTo(worldBefore.x, 9);
      expect(worldAfter.y).toBeCloseTo(worldBefore.y, 9);

      const projectedScreen = worldToScreen(camera, worldBefore.x, worldBefore.y);
      expect(projectedScreen.x).toBeCloseTo(pointerX, 9);
      expect(projectedScreen.y).toBeCloseTo(pointerY, 9);
    }
  });

  it('clamps zoom strictly within [MIN_ZOOM, MAX_ZOOM]', () => {
    expect(clampZoom(0.01)).toBe(MIN_ZOOM);
    expect(clampZoom(-5)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(1);

    const cam: CameraState = { panX: 0, panY: 0, zoom: 1 };
    expect(zoomAtPoint(cam, 200, 150, 0.001).zoom).toBe(MIN_ZOOM);
    expect(zoomAtPoint(cam, 200, 150, 50).zoom).toBe(MAX_ZOOM);
  });

  it('pans camera linearly without changing zoom', () => {
    const cam: CameraState = { panX: 10, panY: 20, zoom: 1.5 };
    const next = panBy(cam, -35, 42);
    expect(next).toEqual({ panX: -25, panY: 62, zoom: 1.5 });
  });

  it('fits and centers all normalized sheet formats inside the viewport', () => {
    const formats: readonly SheetFormat[] = [
      'A4_LANDSCAPE',
      'A4_PORTRAIT',
      'A3_LANDSCAPE',
    ];
    for (const fmt of formats) {
      const m = getSheetMetrics(fmt);
      expect(isOnGrid(m.width, GRID_STEP)).toBe(true);
      expect(isOnGrid(m.height, GRID_STEP)).toBe(true);
      expect(isOnGrid(m.margin, GRID_STEP)).toBe(true);

      const vpW = 1200;
      const vpH = 720;
      const fitted = computeFitToSheet(vpW, vpH, m.width, m.height, 28);

      const topLeft = worldToScreen(fitted, 0, 0);
      const bottomRight = worldToScreen(fitted, m.width, m.height);

      expect(topLeft.x).toBeGreaterThanOrEqual(27.9);
      expect(topLeft.y).toBeGreaterThanOrEqual(27.9);
      expect(bottomRight.x).toBeLessThanOrEqual(vpW - 27.9);
      expect(bottomRight.y).toBeLessThanOrEqual(vpH - 27.9);

      // Centered horizontally and vertically
      expect((topLeft.x + bottomRight.x) / 2).toBeCloseTo(vpW / 2, 6);
      expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(vpH / 2, 6);
    }
  });
});
