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
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { FeedbackModal } from './components/modals/FeedbackModal';
import { ComponentPropertiesModal } from './components/modals/ComponentPropertiesModal';
import { AnnotationPropertiesModal } from './components/modals/AnnotationPropertiesModal';
import { ShareUrlModal } from './components/modals/ShareUrlModal';
import { ExamplesGalleryModal } from './components/modals/ExamplesGalleryModal';
import { CadWarningsModal } from './components/modals/CadWarningsModal';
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
import {
  createNewDocumentAction,
  openDocumentAction,
  openDocumentFromFileHandle,
  printSheetAction,
  saveDocumentAction,
  saveDocumentAsAction,
} from './store/fileActions';
import {
  createDebouncedAutosaver,
  createSessionCoordinator,
  createSessionId,
  readStoredSessionId,
  resolveStartupAutosave,
  setCurrentSessionId,
} from './io/autosave';
import {
  consumePwaShortcutAction,
  registerLaunchQueueHandler,
  type PwaShortcutAction,
} from './io/pwa';
import { decodeCircuitFromHash, hasCircuitHash } from './io/urlCodec';
import { translate } from './i18n';
import { GRID_STEP } from './model/types';

export function App() {
  const visibleBars = useUiStore((s) => s.visibleBars);
  const simActive = useSimulationStore((s) => s.mode !== 'stopped');
  const documentLoadNonce = useDocumentStore((s) => s.documentLoadNonce);
  const documentTitle = useDocumentStore((s) => s.document.metadata.title);
  const isDirty = useDocumentStore((s) => s.isDirty);
  const autosaveReadyRef = useRef(false);

  useEffect(() => {
    const cleanTitle = documentTitle.trim() || 'Nuevo circuito';
    document.title = `${isDirty ? '* ' : ''}${cleanTitle} — NeoCADe`;
  }, [documentTitle, isDirty]);
  const prevSimActiveRef = useRef(simActive);
  const prevDocNonceRef = useRef(documentLoadNonce);
  const autoFitPendingRef = useRef(false);
  const savedEditShowGridRef = useRef<{
    readonly docId: string;
    readonly sheetId: string;
  } | null>(null);

  // Preserve independent Edit and Simulation viewports per loaded document/sheet:
  // - On first entry to Simulation (or after opening a shared link/new doc), auto-fit to the expanded viewport.
  // - On subsequent toggles between Edit and Simulation, restore each mode's last zoom & pan.
  // - Also temporarily hide the grid in Simulation and restore it on return to Edit.
  useEffect(() => {
    const simChanged = prevSimActiveRef.current !== simActive;
    const docChanged = prevDocNonceRef.current !== documentLoadNonce;
    prevSimActiveRef.current = simActive;
    prevDocNonceRef.current = documentLoadNonce;

    if (!simChanged) {
      if (docChanged) {
        autoFitPendingRef.current = false;
        useUiStore.getState().clearSavedModeCameras();
      }
      return undefined;
    }

    const ui = useUiStore.getState();
    const docStore = useDocumentStore.getState();
    const activeSheet = docStore.getActiveSheet();
    const cameraContext = {
      documentLoadNonce,
      sheetId: activeSheet.id,
      sheetFormat: activeSheet.sheetFormat,
    };

    const hadPendingAutoFit = autoFitPendingRef.current;
    autoFitPendingRef.current = false;
    const canSavePreviousCamera = !docChanged && !hadPendingAutoFit;

    if (docChanged) {
      ui.clearSavedModeCameras();
    }

    if (simActive) {
      if (activeSheet.showGrid) {
        savedEditShowGridRef.current = {
          docId: docStore.document.metadata.id,
          sheetId: activeSheet.id,
        };
        docStore.setShowGrid(false);
      } else {
        savedEditShowGridRef.current = null;
      }

      const restored = ui.transitionModeCamera('simulation', cameraContext, {
        saveCurrent: canSavePreviousCamera && autosaveReadyRef.current,
      });
      if (restored) {
        return undefined;
      }

      autoFitPendingRef.current = true;
      const frameId = requestAnimationFrame(() => {
        autoFitPendingRef.current = false;
        useUiStore.getState().requestFitToSheet();
      });
      return () => cancelAnimationFrame(frameId);
    }

    const savedGrid = savedEditShowGridRef.current;
    savedEditShowGridRef.current = null;

    const restored = ui.transitionModeCamera('edit', cameraContext, {
      saveCurrent: canSavePreviousCamera,
    });

    if (
      savedGrid &&
      savedGrid.docId === docStore.document.metadata.id &&
      savedGrid.sheetId === activeSheet.id
    ) {
      docStore.setShowGrid(true);
    }

    if (restored) {
      return undefined;
    }

    autoFitPendingRef.current = true;
    const frameId = requestAnimationFrame(() => {
      autoFitPendingRef.current = false;
      useUiStore.getState().requestFitToSheet();
    });
    return () => cancelAnimationFrame(frameId);
  }, [simActive, documentLoadNonce]);

  // Initial document bootstrap: OS launchQueue (files & shortcuts) > URL #circuit=... > PWA shortcut > session-isolated autosave recovery
  useEffect(() => {
    let cancelled = false;
    const coordinator = createSessionCoordinator('');
    const launchState: {
      launchedFromFile: boolean;
      initialShortcutHandled: PwaShortcutAction | null;
      bootstrapDone: boolean;
    } = {
      launchedFromFile: false,
      initialShortcutHandled: null,
      bootstrapDone: false,
    };

    const ensureIsolatedSessionId = () => {
      const existing = readStoredSessionId();
      const resolved = existing ?? createSessionId();
      setCurrentSessionId(resolved);
      coordinator.setSessionId(resolved);
    };

    const applyShortcutAction = (action: PwaShortcutAction) => {
      if (action === 'new') {
        createNewDocumentAction();
      } else if (action === 'share') {
        useUiStore.getState().setShareModalOpen(true);
      } else {
        useUiStore.getState().setFeedbackModalOpen(true);
      }
    };

    registerLaunchQueueHandler(async ({ files, action }) => {
      if (cancelled) {
        return;
      }
      const firstHandle = files[0];
      if (firstHandle) {
        launchState.launchedFromFile = true;
        ensureIsolatedSessionId();
        await openDocumentFromFileHandle(firstHandle);
        return;
      }
      if (action) {
        // Avoid double-running when cold-start bootstrap already consumed the same URL action
        if (!launchState.bootstrapDone && launchState.initialShortcutHandled === action) {
          return;
        }
        if (!launchState.bootstrapDone) {
          launchState.initialShortcutHandled = action;
        }
        applyShortcutAction(action);
      }
    });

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

    const hasPendingNewShortcut = (): boolean =>
      launchState.initialShortcutHandled === 'new';

    const bootstrap = async () => {
      const shortcutAction = consumePwaShortcutAction();
      if (shortcutAction) {
        launchState.initialShortcutHandled = shortcutAction;
      }
      const loadedHash = await loadFromHash(window.location.hash);

      if (!loadedHash && !launchState.launchedFromFile) {
        if (shortcutAction === 'new' || hasPendingNewShortcut()) {
          ensureIsolatedSessionId();
          createNewDocumentAction();
        } else {
          const { record } = await resolveStartupAutosave({ coordinator });
          if (
            !cancelled &&
            !launchState.launchedFromFile &&
            !hasPendingNewShortcut() &&
            record
          ) {
            useDocumentStore.getState().loadDocument(record.document, { markDirty: true });
            const ui = useUiStore.getState();
            ui.requestFitToSheet();
            ui.showToast(translate(ui.locale, 'notifications.autosaveRestored'), 'info');
          }
        }
      } else if (loadedHash) {
        ensureIsolatedSessionId();
      }

      if (!cancelled && shortcutAction === 'share') {
        useUiStore.getState().setShareModalOpen(true);
      }

      if (!cancelled && shortcutAction === 'feedback') {
        useUiStore.getState().setFeedbackModalOpen(true);
      }

      if (!cancelled) {
        launchState.bootstrapDone = true;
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
      coordinator.close();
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
    type ElasticKeySession =
      | {
          readonly kind: 'move';
          readonly ids: readonly string[];
          totalDx: number;
          totalDy: number;
        }
      | {
          readonly kind: 'rotate';
          readonly ids: readonly string[];
          totalDelta: number;
        };

    let elasticSession: ElasticKeySession | null = null;

    const sameIdList = (a: readonly string[], b: readonly string[]): boolean =>
      a.length === b.length && a.every((id, idx) => id === b[idx]);

    const commitElasticSession = () => {
      if (!elasticSession) {
        return;
      }
      const session = elasticSession;
      elasticSession = null;
      const doc = useDocumentStore.getState();
      if (session.kind === 'move') {
        doc.moveElementsElastic(session.ids, session.totalDx, session.totalDy, {
          draft: true,
          cleanup: true,
        });
      } else {
        doc.rotateComponentsElastic(session.ids, session.totalDelta, {
          draft: true,
          cleanup: true,
        });
      }
      doc.commitTransaction();
    };

    const cancelElasticSession = () => {
      if (!elasticSession) {
        return;
      }
      elasticSession = null;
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
        ui.shortcutsModalOpen ||
        ui.feedbackModalOpen ||
        ui.shareModalOpen ||
        ui.examplesModalOpen ||
        ui.cadWarningsModal !== null ||
        ui.editingComponentId !== null ||
        ui.editingAnnotationId !== null ||
        ui.pendingTextPosition !== null
      ) {
        return;
      }

      // Keyboard shortcuts modal (? or F1) — available in both Edit and Simulation modes
      if (
        e.key === 'F1' ||
        (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey)
      ) {
        e.preventDefault();
        commitElasticSession();
        ui.setShortcutsModalOpen(true);
        return;
      }

      // Simulation function keys
      if (e.key === 'F5') {
        e.preventDefault();
        commitElasticSession();
        sim.start();
        return;
      }
      if (e.key === 'F6') {
        e.preventDefault();
        commitElasticSession();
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
          commitElasticSession();
          void openDocumentAction();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          commitElasticSession();
          if (e.shiftKey) {
            void saveDocumentAsAction();
          } else {
            void saveDocumentAction();
          }
          return;
        }
        if (key === 'p') {
          e.preventDefault();
          commitElasticSession();
          printSheetAction();
          return;
        }
        if (key === 'r') {
          // Disable browser page reload so Ctrl+R / Ctrl+Shift+R rotates elastically
          e.preventDefault();
          if (simActive) {
            return;
          }
          const delta: 90 | -90 = e.shiftKey ? -90 : 90;
          if (ui.activeTool.kind === 'place_component') {
            commitElasticSession();
            ui.rotatePlacement(delta);
            return;
          }
          if (ui.selectedIds.length > 0) {
            if (
              elasticSession &&
              (elasticSession.kind !== 'rotate' ||
                !sameIdList(elasticSession.ids, ui.selectedIds))
            ) {
              commitElasticSession();
            }
            if (!elasticSession || elasticSession.kind !== 'rotate') {
              doc.beginTransaction();
              elasticSession = {
                kind: 'rotate',
                ids: [...ui.selectedIds],
                totalDelta: 0,
              };
            }
            elasticSession.totalDelta += delta;
            doc.rotateComponentsElastic(
              elasticSession.ids,
              elasticSession.totalDelta,
              { draft: true, cleanup: false }
            );
          }
          return;
        }

        if (simActive) {
          return;
        }

        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          if (elasticSession) {
            // Undo while still holding Ctrl reverts the entire in-flight elastic session cleanly
            cancelElasticSession();
          } else {
            doc.undo();
          }
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          commitElasticSession();
          doc.redo();
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          commitElasticSession();
          copySelection();
          return;
        }
        if (key === 'x') {
          e.preventDefault();
          commitElasticSession();
          cutSelection();
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          commitElasticSession();
          void pasteFromClipboard();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          commitElasticSession();
          duplicateSelection();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          commitElasticSession();
          selectAllElements();
          return;
        }
        if (e.key === 'Escape' && elasticSession) {
          e.preventDefault();
          cancelElasticSession();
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
          if (
            elasticSession &&
            (elasticSession.kind !== 'move' ||
              !sameIdList(elasticSession.ids, ui.selectedIds))
          ) {
            commitElasticSession();
          }
          if (!elasticSession || elasticSession.kind !== 'move') {
            doc.beginTransaction();
            elasticSession = {
              kind: 'move',
              ids: [...ui.selectedIds],
              totalDx: 0,
              totalDy: 0,
            };
          }
          const step = e.shiftKey ? GRID_STEP * 5 : GRID_STEP;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          elasticSession.totalDx += dx;
          elasticSession.totalDy += dy;
          doc.moveElementsElastic(
            elasticSession.ids,
            elasticSession.totalDx,
            elasticSession.totalDy,
            { draft: true, cleanup: false }
          );
          return;
        }
        return;
      }

      if (key === 'escape' && elasticSession) {
        e.preventDefault();
        cancelElasticSession();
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

      if (key === 'escape') {
        ui.setActiveTool({ kind: 'pan' });
        return;
      }
      if (key === 's') {
        ui.toggleSelectTool();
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
          return;
        }
        const ann = sheet.annotations.find((a) => a.id === ui.selectedIds[0]);
        if (ann) {
          e.preventDefault();
          ui.setEditingAnnotationId(ann.id);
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
        commitElasticSession();
      }
    };

    const handleBlur = () => {
      commitElasticSession();
    };

    const handlePointerDown = () => {
      commitElasticSession();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      commitElasticSession();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-200 text-zinc-900">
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
      <AnnotationPropertiesModal />
      <ShareUrlModal />
      <ExamplesGalleryModal />
      <CadWarningsModal />
      <KeyboardShortcutsModal />
      <FeedbackModal />
      <AboutModal />
    </div>
  );
}
