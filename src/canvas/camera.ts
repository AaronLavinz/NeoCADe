export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 5.0;

export const WHEEL_ZOOM_SENSITIVITY = 0.0022;
export const TRACKPAD_PINCH_SENSITIVITY = 0.015;
export const TRACKPAD_PINCH_DELTA_THRESHOLD_PX = 50;
export const MAX_WHEEL_ZOOM_DELTA_PX = 200;
const WHEEL_LINE_HEIGHT_PX = 33;
const WHEEL_PAGE_HEIGHT_PX = 800;

export interface CameraState {
  readonly panX: number;
  readonly panY: number;
  readonly zoom: number;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return 1;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(
  camera: CameraState,
  screenX: number,
  screenY: number
): Point2D {
  return {
    x: (screenX - camera.panX) / camera.zoom,
    y: (screenY - camera.panY) / camera.zoom,
  };
}

export function worldToScreen(
  camera: CameraState,
  worldX: number,
  worldY: number
): Point2D {
  return {
    x: worldX * camera.zoom + camera.panX,
    y: worldY * camera.zoom + camera.panY,
  };
}

/**
 * Compute a new camera state after zooming to `nextZoom` while keeping the
 * world coordinate under `(screenX, screenY)` mathematically stationary.
 */
export function zoomAtPoint(
  camera: CameraState,
  screenX: number,
  screenY: number,
  nextZoom: number
): CameraState {
  const zoom = clampZoom(nextZoom);
  const worldX = (screenX - camera.panX) / camera.zoom;
  const worldY = (screenY - camera.panY) / camera.zoom;
  return {
    zoom,
    panX: screenX - worldX * zoom,
    panY: screenY - worldY * zoom,
  };
}

export function panBy(
  camera: CameraState,
  deltaX: number,
  deltaY: number
): CameraState {
  return {
    zoom: camera.zoom,
    panX: camera.panX + deltaX,
    panY: camera.panY + deltaY,
  };
}

export function computeFitToSheet(
  viewportWidth: number,
  viewportHeight: number,
  sheetWidth: number,
  sheetHeight: number,
  paddingPx: number = 8
): CameraState {
  const safeW = Math.max(1, viewportWidth - paddingPx * 2);
  const safeH = Math.max(1, viewportHeight - paddingPx * 2);
  const rawZoom = Math.min(safeW / sheetWidth, safeH / sheetHeight);
  const zoom = clampZoom(rawZoom);
  const panX = (viewportWidth - sheetWidth * zoom) / 2;
  const panY = (viewportHeight - sheetHeight * zoom) / 2;
  return { panX, panY, zoom };
}

/**
 * Convert WheelEvent.deltaY into CSS pixels regardless of deltaMode
 * (0 = pixel, 1 = line, 2 = page).
 */
export function normalizeWheelDeltaY(deltaY: number, deltaMode: number): number {
  if (!Number.isFinite(deltaY)) {
    return 0;
  }
  if (deltaMode === 1) {
    return deltaY * WHEEL_LINE_HEIGHT_PX;
  }
  if (deltaMode === 2) {
    return deltaY * WHEEL_PAGE_HEIGHT_PX;
  }
  return deltaY;
}

/**
 * Heuristic distinguishing trackpad pinch-to-zoom events (small or fractional
 * pixel deltas with ctrlKey/metaKey) from discrete mouse wheel notches.
 */
export function isTrackpadPinchGesture(
  deltaY: number,
  deltaMode: number,
  hasZoomModifier: boolean
): boolean {
  return (
    hasZoomModifier &&
    deltaMode === 0 &&
    Number.isFinite(deltaY) &&
    (Math.abs(deltaY) < TRACKPAD_PINCH_DELTA_THRESHOLD_PX || !Number.isInteger(deltaY))
  );
}

/**
 * Compute the multiplicative zoom factor for a wheel/pinch event.
 * Normalizes deltaMode, clamps extreme per-event spikes, and applies higher
 * sensitivity only to detected trackpad pinch gestures.
 */
export function computeWheelZoomFactor(
  deltaY: number,
  deltaMode: number,
  hasZoomModifier: boolean
): number {
  const normalized = normalizeWheelDeltaY(deltaY, deltaMode);
  const clamped = Math.max(
    -MAX_WHEEL_ZOOM_DELTA_PX,
    Math.min(MAX_WHEEL_ZOOM_DELTA_PX, normalized)
  );
  const sensitivity = isTrackpadPinchGesture(deltaY, deltaMode, hasZoomModifier)
    ? TRACKPAD_PINCH_SENSITIVITY
    : WHEEL_ZOOM_SENSITIVITY;
  return Math.exp(-clamped * sensitivity);
}
