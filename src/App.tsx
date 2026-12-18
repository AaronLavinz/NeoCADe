import { useEffect, useRef } from 'react';
import { MenuBar } from './components/MenuBar';
import { StandardToolbar } from './components/StandardToolbar';
import { CategoryToolbar } from './components/CategoryToolbar';
import { SymbolSubToolbar } from './components/SymbolSubToolbar';
import { LeftDrawingToolbar } from './components/LeftDrawingToolbar';
import { RightColorPalette } from './components/RightColorPalette';
import { StatusBar } from './components/StatusBar';
import { ViewerHeader } from './components/ViewerHeader';
import { ToastBanner } from './components/ToastBanner';
import { TitleBlockModal } from './components/modals/TitleBlockModal';
import { AboutModal } from './components/modals/AboutModal';
import { ComponentPropertiesModal } from './components/modals/ComponentPropertiesModal';
import { ShareUrlModal } from './components/modals/ShareUrlModal';
import { ExamplesGalleryModal } from './components/modals/ExamplesGalleryModal';
import { SchematicCanvas } from './canvas/SchematicCanvas';
import { useDocumentStore } from './store/documentStore';
import { useSimulationStore } from './store/simulationStore';
import { useUiStore } from './store/uiStore';
import {
  copySelection,
  cutSelection,
  deleteSelection,
  duplicateSelection,
  pasteFromClipboard,
  rotateSelectionOrGhost,
  selectAllElements,
} from './store/editActions';
import { openDocumentAction, saveDocumentAction } from './store/fileActions';
import { createDebouncedAutosaver, loadAutosave } from './io/autosave';
import { decodeCircuitFromHash, hasCircuitHash } from './io/urlCodec';
import { translate } from './i18n';
import { GRID_STEP } from './model/types';

export function App() {
  const viewerMode = useUiStore((s) => s.viewerMode);
  const visibleBars = useUiStore((s) => s.visibleBars);
  const simActive = useSimulationStore((s) => s.mode !== 'stopped');
  const autosaveReadyRef = useRef(false);

  // Initial document bootstrap: URL #circuit=... takes priority, otherwise local autosave recovery
  useEffect(() => {
    let cancelled = false;

    const loadFromHash = async (hash: string): Promise<boolean> => {
      if (!hasCircuitHash(hash)) {
        return false;
      }
      const decoded = await decodeCircuitFromHash(hash);
      if (cancelled) {
        return true;
      }
      const ui = useUiStore.getState();
      if (decoded.ok) {
        useSimulationStore.getState().stop();
        useDocumentStore.getState().loadDocument(decoded.document);
        ui.clearSelection();
        ui.requestFitToSheet();
        ui.showToast(translate(ui.locale, 'notifications.urlLoaded'), 'success');
      } else {
        ui.showToast(
          translate(ui.locale, 'notifications.urlError', { error: decoded.message }),
          'error'
        );
      }
      return true;
    };

    const bootstrap = async () => {
      const loadedHash = await loadFromHash(window.location.hash);
      if (!loadedHash && !useUiStore.getState().viewerMode) {
        const record = await loadAutosave();
        if (!cancelled && record) {
          useDocumentStore.getState().loadDocument(record.document);
          const ui = useUiStore.getState();
          ui.requestFitToSheet();
          ui.showToast(translate(ui.locale, 'notifications.autosaveRestored'), 'info');
        }
      }
      if (!cancelled) {
        autosaveReadyRef.current = true;
      }
    };

    void bootstrap();

    const handleHashChange = () => {
      void loadFromHash(window.location.hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Debounced local autosave in editor mode (never overwrites in viewer mode)
  useEffect(() => {
    if (viewerMode) {
      return;
    }
    const autosaver = createDebouncedAutosaver(800);
    const unsubscribe = useDocumentStore.subscribe((state, prevState) => {
      if (!autosaveReadyRef.current) {
        return;
      }
      if (state.document !== prevState.document && state.draftSnapshot === null) {
        autosaver.schedule(state.document);
      }
    });

    const handleBeforeUnload = () => {
      void autosaver.flush();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      autosaver.cancel();
    };
  }, [viewerMode]);

  // Global keyboard shortcuts for camera, grid, simulation, files, and editing
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        return;
      }

      const ui = useUiStore.getState();
      const doc = useDocumentStore.getState();
      const sim = useSimulationStore.getState();
      const simActive = sim.mode !== 'stopped';

      // Do not intercept global shortcuts while a modal is open
      if (
        ui.titleBlockModalOpen ||
        ui.aboutModalOpen ||
        ui.shareModalOpen ||
        ui.examplesModalOpen ||
        ui.editingComponentId !== null
      ) {
        return;
      }

      // Simulation function keys (work in both Editor and Viewer modes)
      if (e.key === 'F5') {
        e.preventDefault();
        sim.start();
        return;
      }
      if (e.key === 'F6') {
        e.preventDefault();
        sim.stop();
        return;
      }
      if (e.key === 'F7') {
        e.preventDefault();
        sim.pause();
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        sim.stepOnce();
        return;
      }

      const key = e.key.toLowerCase();

      if (e.ctrlKey || e.metaKey) {
        if (e.key === '0') {
          e.preventDefault();
          ui.requestFitToSheet();
          return;
        }
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          ui.zoomByFactor(1.25);
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          ui.zoomByFactor(1 / 1.25);
          return;
        }
        if (key === 'o') {
          e.preventDefault();
          void openDocumentAction();
          return;
        }

        if (ui.viewerMode) {
          return;
        }

        if (key === 's') {
          e.preventDefault();
          void saveDocumentAction();
          return;
        }

        if (simActive) {
          return;
        }

        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            doc.redo();
          } else {
            doc.undo();
          }
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          doc.redo();
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          copySelection();
          return;
        }
        if (key === 'x') {
          e.preventDefault();
          cutSelection();
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          void pasteFromClipboard();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          duplicateSelection();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          selectAllElements();
          return;
        }
        // Ctrl + Arrow keys: elastic move (keeps connected wires attached orthogonally)
        if (
          ui.selectedIds.length > 0 &&
          (e.key === 'ArrowUp' ||
            e.key === 'ArrowDown' ||
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight')
        ) {
          e.preventDefault();
          const step = e.shiftKey ? GRID_STEP * 5 : GRID_STEP;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          doc.moveElementsElastic(ui.selectedIds, dx, dy);
          return;
        }
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        doc.toggleGrid();
        return;
      }

      if (ui.viewerMode || simActive) {
        return;
      }

      if (key === 'escape' || key === 'v') {
        ui.setActiveTool({ kind: 'select' });
        return;
      }
      if (key === 'w') {
        ui.setActiveCategory('wires');
        ui.setActiveTool({ kind: 'wire', style: 'PHASE', bus3f: e.shiftKey });
        return;
      }
      if (key === 'n') {
        ui.setActiveCategory('wires');
        ui.setActiveTool({ kind: 'wire', style: 'NEUTRAL' });
        return;
      }
      if (key === 'p') {
        ui.setActiveCategory('wires');
        ui.setActiveTool({ kind: 'wire', style: 'PE' });
        return;
      }
      if (key === 'j') {
        ui.setActiveCategory('wires');
        ui.setActiveTool({ kind: 'junction' });
        return;
      }
      if (key === 't') {
        ui.setActiveTool({ kind: 'draw', drawTool: 'text' });
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        rotateSelectionOrGhost(e.shiftKey ? -90 : 90);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (ui.selectedIds.length > 0) {
          e.preventDefault();
          deleteSelection();
        }
        return;
      }
      if (e.key === 'Enter' && ui.selectedIds.length === 1) {
        const sheet = doc.getActiveSheet();
        const comp = sheet.components.find((c) => c.id === ui.selectedIds[0]);
        if (comp) {
          e.preventDefault();
          ui.setEditingComponentId(comp.id);
        }
        return;
      }

      // Arrow key nudging: 1 grid step (10), Shift + Arrow = 5 grid steps (50)
      if (
        ui.selectedIds.length > 0 &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? GRID_STEP * 5 : GRID_STEP;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        doc.moveElements(ui.selectedIds, dx, dy);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-200 text-slate-900">
      {viewerMode ? (
        <ViewerHeader />
      ) : (
        <>
          <MenuBar />
          {visibleBars.standard && <StandardToolbar />}
          {visibleBars.categories && (
            <div className={simActive ? 'pointer-events-none opacity-55' : ''}>
              <CategoryToolbar />
              <SymbolSubToolbar />
            </div>
          )}
        </>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!viewerMode && visibleBars.leftDraw && (
          <div className={`flex ${simActive ? 'pointer-events-none opacity-55' : ''}`}>
            <LeftDrawingToolbar />
          </div>
        )}
        <SchematicCanvas />
        {!viewerMode && visibleBars.rightPalette && (
          <div className={`flex ${simActive ? 'pointer-events-none opacity-55' : ''}`}>
            <RightColorPalette />
          </div>
        )}
      </div>

      {visibleBars.status && <StatusBar />}
      <ToastBanner />

      <TitleBlockModal />
      <ComponentPropertiesModal />
      <ShareUrlModal />
      <ExamplesGalleryModal />
      <AboutModal />
    </div>
  );
}
