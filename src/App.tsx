import { useEffect, useRef } from 'react';
import { MenuBar } from './components/MenuBar';
import { StandardToolbar } from './components/StandardToolbar';
import { SimulationToolbar } from './components/SimulationToolbar';
import { CategoryToolbar } from './components/CategoryToolbar';
import { SymbolSubToolbar } from './components/SymbolSubToolbar';
import { LeftDrawingToolbar } from './components/LeftDrawingToolbar';
import { RightColorPalette } from './components/RightColorPalette';
import { StatusBar } from './components/StatusBar';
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
  const visibleBars = useUiStore((s) => s.visibleBars);
  const simActive = useSimulationStore((s) => s.mode !== 'stopped');
  const autosaveReadyRef = useRef(false);
  const prevSimActiveRef = useRef(simActive);
  const savedEditCameraRef = useRef<{
    camera: { readonly panX: number; readonly panY: number; readonly zoom: number };
    docRef: ReturnType<typeof useDocumentStore.getState>['document'];
  } | null>(null);
  const savedEditShowGridRef = useRef<{
    readonly docId: string;
    readonly sheetId: string;
  } | null>(null);

  // On entering Simulation: disable grid (remembering if it was active), save Edit camera, and auto-fit to expanded viewport.
  // On returning to Edit: restore grid if it was enabled before Simulation, and restore previous Edit camera (or fit if opened directly in Simulation / document changed).
  useEffect(() => {
    if (prevSimActiveRef.current === simActive) {
      return undefined;
    }
    prevSimActiveRef.current = simActive;

    if (simActive) {
      const ui = useUiStore.getState();
      const docStore = useDocumentStore.getState();
      const activeSheet = docStore.getActiveSheet();
      if (activeSheet.showGrid) {
        savedEditShowGridRef.current = {
          docId: docStore.document.metadata.id,
          sheetId: activeSheet.id,
        };
        docStore.setShowGrid(false);
      } else {
        savedEditShowGridRef.current = null;
      }

      const doc = useDocumentStore.getState().document;
      if (autosaveReadyRef.current) {
        savedEditCameraRef.current = {
          camera: { ...ui.camera },
          docRef: doc,
        };
      }
      const frameId = requestAnimationFrame(() => {
        useUiStore.getState().requestFitToSheet();
      });
      return () => cancelAnimationFrame(frameId);
    }

    const saved = savedEditCameraRef.current;
    savedEditCameraRef.current = null;
    const savedGrid = savedEditShowGridRef.current;
    savedEditShowGridRef.current = null;

    const docStore = useDocumentStore.getState();
    const currentDoc = docStore.document;
    const currentSheet = docStore.getActiveSheet();

    const restoredCamera = Boolean(saved && saved.docRef === currentDoc);
    if (restoredCamera && saved) {
      useUiStore.getState().setCamera(saved.camera);
    }

    if (
      savedGrid &&
      savedGrid.docId === currentDoc.metadata.id &&
      savedGrid.sheetId === currentSheet.id
    ) {
      docStore.setShowGrid(true);
    }

    if (restoredCamera) {
      return undefined;
    }

    const frameId = requestAnimationFrame(() => {
      useUiStore.getState().requestFitToSheet();
    });
    return () => cancelAnimationFrame(frameId);
  }, [simActive]);

  // Initial document bootstrap: URL #circuit=... takes priority (starts in Simulation mode), otherwise local autosave recovery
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
        useSimulationStore.getState().start();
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
      if (!loadedHash) {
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

  // Debounced local autosave (only writes when the user actually modifies the document)
  useEffect(() => {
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
  }, []);

  // Global keyboard shortcuts for camera, grid, simulation, files, and editing
  useEffect(() => {
    interface ElasticNudgeSession {
      readonly ids: readonly string[];
      totalDx: number;
      totalDy: number;
    }

    let nudgeSession: ElasticNudgeSession | null = null;

    const sameIdList = (a: readonly string[], b: readonly string[]): boolean =>
      a.length === b.length && a.every((id, idx) => id === b[idx]);

    const commitNudgeSession = () => {
      if (!nudgeSession) {
        return;
      }
      const session = nudgeSession;
      nudgeSession = null;
      const doc = useDocumentStore.getState();
      doc.moveElementsElastic(session.ids, session.totalDx, session.totalDy, {
        draft: true,
        cleanup: true,
      });
      doc.commitTransaction();
    };

    const cancelNudgeSession = () => {
      if (!nudgeSession) {
        return;
      }
      nudgeSession = null;
      useDocumentStore.getState().cancelTransaction();
    };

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

      // Simulation function keys
      if (e.key === 'F5') {
        e.preventDefault();
        commitNudgeSession();
        sim.start();
        return;
      }
      if (e.key === 'F6') {
        e.preventDefault();
        commitNudgeSession();
        sim.stop();
        return;
      }
      if (e.key === 'F7') {
        e.preventDefault();
        sim.togglePause();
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
          commitNudgeSession();
          void openDocumentAction();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          commitNudgeSession();
          void saveDocumentAction();
          return;
        }

        if (simActive) {
          return;
        }

        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            commitNudgeSession();
            doc.redo();
          } else if (nudgeSession) {
            // Undo while still holding Ctrl reverts the entire in-flight arrow move cleanly
            cancelNudgeSession();
          } else {
            doc.undo();
          }
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          commitNudgeSession();
          doc.redo();
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          commitNudgeSession();
          copySelection();
          return;
        }
        if (key === 'x') {
          e.preventDefault();
          commitNudgeSession();
          cutSelection();
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          commitNudgeSession();
          void pasteFromClipboard();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          commitNudgeSession();
          duplicateSelection();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          commitNudgeSession();
          selectAllElements();
          return;
        }
        if (e.key === 'Escape' && nudgeSession) {
          e.preventDefault();
          cancelNudgeSession();
          return;
        }
        // Ctrl + Arrow keys: transactional elastic move session (recomputes from initial
        // snapshot while Ctrl is held, commits 1 Undo step with cleanup when Ctrl is released)
        if (
          ui.selectedIds.length > 0 &&
          (e.key === 'ArrowUp' ||
            e.key === 'ArrowDown' ||
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight')
        ) {
          e.preventDefault();
          if (nudgeSession && !sameIdList(nudgeSession.ids, ui.selectedIds)) {
            commitNudgeSession();
          }
          if (!nudgeSession) {
            doc.beginTransaction();
            nudgeSession = {
              ids: [...ui.selectedIds],
              totalDx: 0,
              totalDy: 0,
            };
          }
          const step = e.shiftKey ? GRID_STEP * 5 : GRID_STEP;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          nudgeSession.totalDx += dx;
          nudgeSession.totalDy += dy;
          doc.moveElementsElastic(
            nudgeSession.ids,
            nudgeSession.totalDx,
            nudgeSession.totalDy,
            { draft: true, cleanup: false }
          );
          return;
        }
        return;
      }

      if (key === 'escape' && nudgeSession) {
        e.preventDefault();
        cancelNudgeSession();
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        doc.toggleGrid();
        return;
      }

      if (simActive) {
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

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') {
        commitNudgeSession();
      }
    };

    const handleBlur = () => {
      commitNudgeSession();
    };

    const handlePointerDown = () => {
      commitNudgeSession();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      commitNudgeSession();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-200 text-slate-900">
      <MenuBar />
      {simActive ? (
        <SimulationToolbar />
      ) : (
        <>
          {visibleBars.standard && <StandardToolbar />}
          {visibleBars.categories && (
            <>
              <CategoryToolbar />
              <SymbolSubToolbar />
            </>
          )}
        </>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!simActive && visibleBars.leftDraw && <LeftDrawingToolbar />}
        <SchematicCanvas />
        {!simActive && visibleBars.rightPalette && <RightColorPalette />}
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
