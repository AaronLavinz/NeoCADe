import { GRID_STEP, type ClipboardPayload, type GridPoint } from '../model/types';
import { snapToGrid } from '../model/grid';
import { useDocumentStore } from './documentStore';
import { useSimulationStore } from './simulationStore';
import { useUiStore } from './uiStore';
import { buildClipboardPayload, parseClipboardPayload } from './clipboard';

function computePayloadOrigin(payload: ClipboardPayload): GridPoint | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;

  for (const c of payload.components) {
    minX = Math.min(minX, c.position.x);
    minY = Math.min(minY, c.position.y);
  }
  for (const w of payload.wires) {
    minX = Math.min(minX, w.x1, w.x2);
    minY = Math.min(minY, w.y1, w.y2);
  }
  for (const j of payload.junctions) {
    minX = Math.min(minX, j.x);
    minY = Math.min(minY, j.y);
  }
  for (const a of payload.annotations) {
    if (a.kind === 'text') {
      minX = Math.min(minX, a.x);
      minY = Math.min(minY, a.y);
    } else {
      minX = Math.min(minX, a.x1, a.x2);
      minY = Math.min(minY, a.y1, a.y2);
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }
  return { x: minX, y: minY };
}

export function copySelection(): boolean {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped' || ui.selectedIds.length === 0) {
    return false;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  const payload = buildClipboardPayload(sheet, new Set(ui.selectedIds));
  if (
    payload.components.length === 0 &&
    payload.wires.length === 0 &&
    payload.junctions.length === 0 &&
    payload.annotations.length === 0
  ) {
    return false;
  }

  ui.setClipboard(payload);

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(JSON.stringify(payload)).catch(() => {
      // Fallback to in-memory clipboard silently if browser blocks clipboard write
    });
  }
  return true;
}

export function cutSelection(): boolean {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped' || ui.selectedIds.length === 0) {
    return false;
  }
  const copied = copySelection();
  if (!copied) {
    return false;
  }
  useDocumentStore.getState().deleteElements(ui.selectedIds);
  ui.clearSelection();
  return true;
}

export async function pasteFromClipboard(): Promise<boolean> {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped') {
    return false;
  }

  let payload: ClipboardPayload | null = null;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    try {
      const text = await navigator.clipboard.readText();
      payload = parseClipboardPayload(text);
    } catch {
      // Fallback to in-memory clipboard
    }
  }

  if (!payload) {
    payload = ui.clipboard;
  }
  if (!payload) {
    return false;
  }

  let offset: GridPoint = {
    x: GRID_STEP * 2 * (ui.pasteCount + 1),
    y: GRID_STEP * 2 * (ui.pasteCount + 1),
  };

  if (ui.cursorMovedSinceCopy) {
    const origin = computePayloadOrigin(payload);
    if (origin) {
      offset = {
        x: snapToGrid(ui.cursorGrid.x - origin.x, GRID_STEP),
        y: snapToGrid(ui.cursorGrid.y - origin.y, GRID_STEP),
      };
    }
  }

  const newIds = useDocumentStore
    .getState()
    .pasteClipboard(payload, offset, { autoRename: false });
  if (newIds.length === 0) {
    return false;
  }

  ui.setSelectedIds(newIds);
  ui.incrementPasteCount();
  return true;
}

export function duplicateSelection(): boolean {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped' || ui.selectedIds.length === 0) {
    return false;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  const payload = buildClipboardPayload(sheet, new Set(ui.selectedIds));
  const newIds = useDocumentStore
    .getState()
    .pasteClipboard(
      payload,
      { x: GRID_STEP * 2, y: GRID_STEP * 2 },
      { autoRename: true }
    );
  if (newIds.length === 0) {
    return false;
  }
  ui.setSelectedIds(newIds);
  return true;
}

export function deleteSelection(): void {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped' || ui.selectedIds.length === 0) {
    return;
  }
  useDocumentStore.getState().deleteElements(ui.selectedIds);
  ui.clearSelection();
}

export function selectAllElements(): void {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped') {
    return;
  }
  const sheet = useDocumentStore.getState().getActiveSheet();
  const allIds = [
    ...sheet.components.map((c) => c.id),
    ...sheet.wires.map((w) => w.id),
    ...sheet.junctions.map((j) => j.id),
    ...sheet.annotations.map((a) => a.id),
  ];
  ui.setSelectedIds(allIds);
}

export function rotateSelectionOrGhost(
  delta: 90 | -90,
  options?: { readonly elastic?: boolean }
): void {
  const ui = useUiStore.getState();
  if (useSimulationStore.getState().mode !== 'stopped') {
    return;
  }
  if (ui.activeTool.kind === 'place_component') {
    ui.rotatePlacement(delta);
    return;
  }
  if (ui.selectedIds.length > 0) {
    if (options?.elastic) {
      useDocumentStore.getState().rotateComponentsElastic(ui.selectedIds, delta);
    } else {
      useDocumentStore.getState().rotateComponents(ui.selectedIds, delta);
    }
  }
}
