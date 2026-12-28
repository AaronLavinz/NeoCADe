import { describe, expect, it } from 'vitest';
import {
  clampZoom,
  computeFitToSheet,
  computeWheelZoomFactor,
  isTrackpadPinchGesture,
  MAX_WHEEL_ZOOM_DELTA_PX,
  MAX_ZOOM,
  MIN_ZOOM,
  normalizeWheelDeltaY,
  panBy,
  screenToWorld,
  TRACKPAD_PINCH_SENSITIVITY,
  WHEEL_ZOOM_SENSITIVITY,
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

  it('normalizes wheel deltaMode values into CSS pixels', () => {
    expect(normalizeWheelDeltaY(12, 0)).toBe(12);
    expect(normalizeWheelDeltaY(-3, 1)).toBe(-99);
    expect(normalizeWheelDeltaY(1, 2)).toBe(800);
    expect(normalizeWheelDeltaY(Number.NaN, 0)).toBe(0);
  });

  it('distinguishes trackpad pinch gestures from discrete mouse wheel notches', () => {
    expect(isTrackpadPinchGesture(-8, 0, true)).toBe(true);
    expect(isTrackpadPinchGesture(-55.4, 0, true)).toBe(true);
    expect(isTrackpadPinchGesture(-100, 0, true)).toBe(false);
    expect(isTrackpadPinchGesture(-120, 0, true)).toBe(false);
    expect(isTrackpadPinchGesture(-3, 1, true)).toBe(false);
    expect(isTrackpadPinchGesture(-8, 0, false)).toBe(false);
  });

  it('applies higher zoom sensitivity to trackpad pinch and preserves mouse wheel behavior', () => {
    const pinchFactor = computeWheelZoomFactor(-10, 0, true);
    expect(pinchFactor).toBeCloseTo(Math.exp(10 * TRACKPAD_PINCH_SENSITIVITY), 9);

    const ctrlWheelFactor = computeWheelZoomFactor(-100, 0, true);
    expect(ctrlWheelFactor).toBeCloseTo(Math.exp(100 * WHEEL_ZOOM_SENSITIVITY), 9);

    const modernWheelFactor = computeWheelZoomFactor(-10, 0, false);
    expect(modernWheelFactor).toBeCloseTo(Math.exp(10 * WHEEL_ZOOM_SENSITIVITY), 9);

    // Firefox line-mode Ctrl+wheel normalizes to pixels and keeps mouse wheel sensitivity
    const firefoxLineFactor = computeWheelZoomFactor(-3, 1, true);
    expect(firefoxLineFactor).toBeCloseTo(Math.exp(99 * WHEEL_ZOOM_SENSITIVITY), 9);

    // Clamps extreme spikes per event
    const clampedSpike = computeWheelZoomFactor(-1000, 0, true);
    expect(clampedSpike).toBeCloseTo(
      Math.exp(MAX_WHEEL_ZOOM_DELTA_PX * WHEEL_ZOOM_SENSITIVITY),
      9
    );
    const clampedPage = computeWheelZoomFactor(2, 2, true);
    expect(clampedPage).toBeCloseTo(
      Math.exp(-MAX_WHEEL_ZOOM_DELTA_PX * WHEEL_ZOOM_SENSITIVITY),
      9
    );
  });
});
