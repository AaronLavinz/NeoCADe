import { useEffect } from 'react';
import { MenuBar } from './components/MenuBar';
import { StandardToolbar } from './components/StandardToolbar';
import { CategoryToolbar } from './components/CategoryToolbar';
import { SymbolSubToolbar } from './components/SymbolSubToolbar';
import { LeftDrawingToolbar } from './components/LeftDrawingToolbar';
import { RightColorPalette } from './components/RightColorPalette';
import { StatusBar } from './components/StatusBar';
import { ViewerHeader } from './components/ViewerHeader';
import { TitleBlockModal } from './components/modals/TitleBlockModal';
import { AboutModal } from './components/modals/AboutModal';
import { SchematicCanvas } from './canvas/SchematicCanvas';
import { useDocumentStore } from './store/documentStore';
import { useUiStore } from './store/uiStore';

export function App() {
  const viewerMode = useUiStore((s) => s.viewerMode);
  const visibleBars = useUiStore((s) => s.visibleBars);

  // Global keyboard shortcuts for camera, grid, and tool selection
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        return;
      }

      const ui = useUiStore.getState();
      const doc = useDocumentStore.getState();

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
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'g') {
        e.preventDefault();
        doc.toggleGrid();
        return;
      }

      if (ui.viewerMode) {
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
            <>
              <CategoryToolbar />
              <SymbolSubToolbar />
            </>
          )}
        </>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!viewerMode && visibleBars.leftDraw && <LeftDrawingToolbar />}
        <SchematicCanvas />
        {!viewerMode && visibleBars.rightPalette && <RightColorPalette />}
      </div>

      {visibleBars.status && <StatusBar />}

      <TitleBlockModal />
      <AboutModal />
    </div>
  );
}
