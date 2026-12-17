export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 5.0;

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
  paddingPx: number = 28
): CameraState {
  const safeW = Math.max(1, viewportWidth - paddingPx * 2);
  const safeH = Math.max(1, viewportHeight - paddingPx * 2);
  const rawZoom = Math.min(safeW / sheetWidth, safeH / sheetHeight);
  const zoom = clampZoom(rawZoom);
  const panX = (viewportWidth - sheetWidth * zoom) / 2;
  const panY = (viewportHeight - sheetHeight * zoom) / 2;
  return { panX, panY, zoom };
}
