import { create } from 'zustand';
import {
  computeFitToSheet,
  panBy,
  zoomAtPoint,
  type CameraState,
} from '../canvas/camera';
import type { WireBendMode } from '../canvas/wiring';
import type { CadConversionWarning } from '../io/cadesimuCodec';
import { loadInitialLocale, persistLocale, type Locale } from '../i18n';
import type { SheetFormat } from '../model/schema';
import type { ClipboardPayload, GridPoint, Rotation, WireStyle } from '../model/types';

export type CategoryId =
  | 'power'
  | 'fuses'
  | 'breakers'
  | 'contactors'
  | 'motors'
  | 'power_blocks'
  | 'contacts'
  | 'actuators'
  | 'detectors'
  | 'coils'
  | 'electronic_relays'
  | 'logic'
  | 'ladder'
  | 'grafcet'
  | 'plc_io'
  | 'pneumatics'
  | 'pictorial'
  | 'wires';

export type NavigationMode = 'modern' | 'classic';

const NAVIGATION_MODE_STORAGE_KEY = 'neocade.navigationMode';

function loadInitialNavigationMode(): NavigationMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'modern';
    }
    const stored = window.localStorage.getItem(NAVIGATION_MODE_STORAGE_KEY);
    if (stored === 'modern' || stored === 'classic') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'modern';
}

function persistNavigationMode(mode: NavigationMode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(NAVIGATION_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage access errors
  }
}

export type ActiveTool =
  | { readonly kind: 'pan' }
  | { readonly kind: 'select' }
  | { readonly kind: 'place_component'; readonly componentType: string }
  | { readonly kind: 'wire'; readonly style: WireStyle; readonly bus3f?: boolean }
  | { readonly kind: 'junction' }
  | { readonly kind: 'draw'; readonly drawTool: 'line' | 'rect' | 'ellipse' | 'filledRect' | 'filledEllipse' | 'fill' | 'text' };

export interface VisibleBarsState {
  readonly standard: boolean;
  readonly categories: boolean;
  readonly elements: boolean;
  readonly leftDraw: boolean;
  readonly rightPalette: boolean;
  readonly status: boolean;
}

export type ViewportMode = 'edit' | 'simulation';

export interface ModeCameraContext {
  readonly documentLoadNonce: number;
  readonly sheetId: string;
  readonly sheetFormat: SheetFormat;
}

export interface SavedModeCamera extends ModeCameraContext {
  readonly camera: CameraState;
}

function matchesModeCameraContext(
  saved: SavedModeCamera | null,
  context: ModeCameraContext
): saved is SavedModeCamera {
  return (
    saved !== null &&
    saved.documentLoadNonce === context.documentLoadNonce &&
    saved.sheetId === context.sheetId &&
    saved.sheetFormat === context.sheetFormat
  );
}

interface UiStoreState {
  locale: Locale;
  camera: CameraState;
  savedEditCamera: SavedModeCamera | null;
  savedSimulationCamera: SavedModeCamera | null;
  viewportSize: { width: number; height: number };
  cursorGrid: { x: number; y: number };
  activeCategory: CategoryId | null;
  activeTool: ActiveTool;
  navigationMode: NavigationMode;
  placementRotation: Rotation;
  wireBendMode: WireBendMode;
  selectedIds: readonly string[];
  selectedFromWireChain: boolean;
  clipboard: ClipboardPayload | null;
  pasteCount: number;
  cursorMovedSinceCopy: boolean;
  activeColor: string;
  strokeWidth: 1 | 2 | 3;
  dashedStroke: boolean;
  showCrossReferences: boolean;
  visibleBars: VisibleBarsState;
  titleBlockModalOpen: boolean;
  aboutModalOpen: boolean;
  shortcutsModalOpen: boolean;
  feedbackModalOpen: boolean;
  shareModalOpen: boolean;
  examplesModalOpen: boolean;
  cadWarningsModal: {
    readonly direction: 'import' | 'export';
    readonly fileName: string;
    readonly warnings: readonly CadConversionWarning[];
  } | null;
  editingComponentId: string | null;
  editingAnnotationId: string | null;
  pendingTextPosition: GridPoint | null;
  toast: { readonly text: string; readonly kind: 'info' | 'success' | 'error' } | null;
  fitRequestNonce: number;

  setLocale: (locale: Locale) => void;
  setCamera: (camera: CameraState) => void;
  transitionModeCamera: (
    nextMode: ViewportMode,
    context: ModeCameraContext,
    options?: { readonly saveCurrent?: boolean }
  ) => boolean;
  clearSavedModeCameras: () => void;
  setViewportSize: (width: number, height: number) => void;
  zoomAt: (screenX: number, screenY: number, nextZoom: number) => void;
  zoomByFactor: (factor: number) => void;
  panCamera: (dx: number, dy: number) => void;
  fitToSheet: (sheetWidth: number, sheetHeight: number) => void;
  requestFitToSheet: () => void;
  setCursorGrid: (x: number, y: number) => void;
  setActiveCategory: (category: CategoryId | null) => void;
  setActiveTool: (tool: ActiveTool) => void;
  toggleSelectTool: () => void;
  setNavigationMode: (mode: NavigationMode) => void;
  toggleNavigationMode: () => void;
  rotatePlacement: (delta: 90 | -90) => void;
  toggleWireBendMode: () => void;
  setSelectedIds: (
    ids: readonly string[],
    options?: { readonly fromWireChain?: boolean }
  ) => void;
  clearSelection: () => void;
  toggleSelectionId: (id: string) => void;
  setClipboard: (payload: ClipboardPayload | null) => void;
  incrementPasteCount: () => void;
  setActiveColor: (color: string) => void;
  setStrokeWidth: (width: 1 | 2 | 3) => void;
  toggleDashedStroke: () => void;
  toggleCrossReferences: () => void;
  setShowCrossReferences: (show: boolean) => void;
  toggleBar: (bar: keyof VisibleBarsState) => void;
  setTitleBlockModalOpen: (open: boolean) => void;
  setAboutModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setFeedbackModalOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  setExamplesModalOpen: (open: boolean) => void;
  setCadWarningsModal: (
    payload: {
      readonly direction: 'import' | 'export';
      readonly fileName: string;
      readonly warnings: readonly CadConversionWarning[];
    } | null
  ) => void;
  setEditingComponentId: (id: string | null) => void;
  setEditingAnnotationId: (id: string | null) => void;
  setPendingTextPosition: (pos: GridPoint | null) => void;
  showToast: (text: string, kind?: 'info' | 'success' | 'error') => void;
  clearToast: () => void;
}

export const useUiStore = create<UiStoreState>((set, get) => ({
  locale: loadInitialLocale(),
  camera: { panX: 32, panY: 24, zoom: 1 },
  savedEditCamera: null,
  savedSimulationCamera: null,
  viewportSize: { width: 1000, height: 680 },
  cursorGrid: { x: 0, y: 0 },
  activeCategory: null,
  activeTool: { kind: 'pan' },
  navigationMode: loadInitialNavigationMode(),
  placementRotation: 0,
  wireBendMode: 'hv',
  selectedIds: [],
  selectedFromWireChain: false,
  clipboard: null,
  pasteCount: 0,
  cursorMovedSinceCopy: false,
  activeColor: '#111827',
  strokeWidth: 1,
  dashedStroke: false,
  showCrossReferences: false,
  visibleBars: {
    standard: true,
    categories: true,
    elements: true,
    leftDraw: true,
    rightPalette: true,
    status: true,
  },
  titleBlockModalOpen: false,
  aboutModalOpen: false,
  shortcutsModalOpen: false,
  feedbackModalOpen: false,
  shareModalOpen: false,
  examplesModalOpen: false,
  cadWarningsModal: null,
  editingComponentId: null,
  editingAnnotationId: null,
  pendingTextPosition: null,
  toast: null,
  fitRequestNonce: 0,

  setLocale: (locale) => {
    persistLocale(locale);
    set({ locale });
  },

  setCamera: (camera) => set({ camera }),

  transitionModeCamera: (nextMode, context, options) => {
    const saveCurrent = options?.saveCurrent !== false;
    const { camera, savedEditCamera, savedSimulationCamera } = get();
    const currentSnapshot: SavedModeCamera | null = saveCurrent
      ? { camera: { ...camera }, ...context }
      : null;

    if (nextMode === 'simulation') {
      const target = matchesModeCameraContext(savedSimulationCamera, context)
        ? savedSimulationCamera
        : null;
      set(
        target
          ? {
              savedEditCamera: currentSnapshot,
              camera: { ...target.camera },
            }
          : {
              savedEditCamera: currentSnapshot,
              savedSimulationCamera: null,
            }
      );
      return target !== null;
    }

    const target = matchesModeCameraContext(savedEditCamera, context)
      ? savedEditCamera
      : null;
    set(
      target
        ? {
            savedSimulationCamera: currentSnapshot,
            camera: { ...target.camera },
          }
        : {
            savedSimulationCamera: currentSnapshot,
            savedEditCamera: null,
          }
    );
    return target !== null;
  },

  clearSavedModeCameras: () =>
    set({ savedEditCamera: null, savedSimulationCamera: null }),

  setViewportSize: (width, height) => set({ viewportSize: { width, height } }),

  zoomAt: (screenX, screenY, nextZoom) => {
    const { camera } = get();
    set({ camera: zoomAtPoint(camera, screenX, screenY, nextZoom) });
  },

  zoomByFactor: (factor) => {
    const { camera, viewportSize } = get();
    const cx = viewportSize.width / 2;
    const cy = viewportSize.height / 2;
    set({ camera: zoomAtPoint(camera, cx, cy, camera.zoom * factor) });
  },

  panCamera: (dx, dy) => {
    const { camera } = get();
    set({ camera: panBy(camera, dx, dy) });
  },

  fitToSheet: (sheetWidth, sheetHeight) => {
    const { viewportSize } = get();
    set({
      camera: computeFitToSheet(
        viewportSize.width,
        viewportSize.height,
        sheetWidth,
        sheetHeight
      ),
    });
  },

  requestFitToSheet: () =>
    set((state) => ({ fitRequestNonce: state.fitRequestNonce + 1 })),

  setCursorGrid: (x, y) => {
    const current = get().cursorGrid;
    if (current.x === x && current.y === y) {
      return;
    }
    set({ cursorGrid: { x, y }, cursorMovedSinceCopy: true });
  },

  setActiveCategory: (activeCategory) => set({ activeCategory }),

  setActiveTool: (activeTool) => set({ activeTool }),

  toggleSelectTool: () =>
    set((state) => ({
      activeTool: state.activeTool.kind === 'select' ? { kind: 'pan' } : { kind: 'select' },
    })),

  setNavigationMode: (navigationMode) => {
    persistNavigationMode(navigationMode);
    set({ navigationMode });
  },

  toggleNavigationMode: () => {
    const next: NavigationMode = get().navigationMode === 'modern' ? 'classic' : 'modern';
    persistNavigationMode(next);
    set({ navigationMode: next });
  },

  rotatePlacement: (delta) =>
    set((state) => {
      const next = (((state.placementRotation + delta) % 360) + 360) % 360;
      return { placementRotation: next as Rotation };
    }),

  toggleWireBendMode: () =>
    set((state) => ({
      wireBendMode: state.wireBendMode === 'hv' ? 'vh' : 'hv',
    })),

  setSelectedIds: (selectedIds, options) =>
    set({ selectedIds, selectedFromWireChain: Boolean(options?.fromWireChain) }),

  clearSelection: () => set({ selectedIds: [], selectedFromWireChain: false }),

  toggleSelectionId: (id) =>
    set((state) => {
      if (state.selectedIds.includes(id)) {
        return {
          selectedIds: state.selectedIds.filter((item) => item !== id),
          selectedFromWireChain: false,
        };
      }
      return {
        selectedIds: [...state.selectedIds, id],
        selectedFromWireChain: false,
      };
    }),

  setClipboard: (clipboard) =>
    set({ clipboard, pasteCount: 0, cursorMovedSinceCopy: false }),

  incrementPasteCount: () =>
    set((state) => ({ pasteCount: state.pasteCount + 1 })),

  setActiveColor: (activeColor) => set({ activeColor }),

  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),

  toggleDashedStroke: () =>
    set((state) => ({ dashedStroke: !state.dashedStroke })),

  toggleCrossReferences: () =>
    set((state) => ({ showCrossReferences: !state.showCrossReferences })),

  setShowCrossReferences: (showCrossReferences) => set({ showCrossReferences }),

  toggleBar: (bar) =>
    set((state) => {
      const nextValue = !state.visibleBars[bar];
      return {
        visibleBars: {
          ...state.visibleBars,
          [bar]: nextValue,
        },
        ...(bar === 'elements' && !nextValue ? { activeCategory: null } : {}),
      };
    }),

  setTitleBlockModalOpen: (titleBlockModalOpen) => set({ titleBlockModalOpen }),

  setAboutModalOpen: (aboutModalOpen) => set({ aboutModalOpen }),

  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),

  setFeedbackModalOpen: (feedbackModalOpen) => set({ feedbackModalOpen }),

  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),

  setExamplesModalOpen: (examplesModalOpen) => set({ examplesModalOpen }),

  setCadWarningsModal: (cadWarningsModal) => set({ cadWarningsModal }),

  setEditingComponentId: (editingComponentId) => set({ editingComponentId }),

  setEditingAnnotationId: (editingAnnotationId) => set({ editingAnnotationId }),

  setPendingTextPosition: (pendingTextPosition) => set({ pendingTextPosition }),

  showToast: (text, kind = 'info') => set({ toast: { text, kind } }),

  clearToast: () => set({ toast: null }),
}));
