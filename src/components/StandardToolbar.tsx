import type { ReactNode } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import {
  copySelection,
  cutSelection,
  pasteFromClipboard,
  rotateSelectionOrGhost,
} from '../store/editActions';
import {
  createNewDocumentAction,
  openDocumentAction,
  saveDocumentAction,
} from '../store/fileActions';

interface ToolBtnProps {
  readonly title: string;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly accent?: 'play' | 'stop';
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

function ToolBtn({
  title,
  active,
  disabled,
  accent,
  onClick,
  children,
}: ToolBtnProps) {
  let colorClass = 'text-slate-700 hover:bg-slate-200 border-transparent';
  if (disabled) {
    colorClass = 'text-slate-400 cursor-not-allowed border-transparent';
  } else if (active) {
    colorClass = 'bg-emerald-100 text-emerald-900 border-emerald-500';
  } else if (accent === 'play') {
    colorClass = 'text-emerald-700 hover:bg-emerald-100 border-transparent';
  } else if (accent === 'stop') {
    colorClass = 'text-rose-700 hover:bg-rose-100 border-transparent';
  }

  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-6 min-w-6 items-center justify-center rounded border px-1 transition-colors ${colorClass}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-1 h-4 w-px bg-slate-300" />;
}

export function StandardToolbar() {
  const { t } = useTranslation();
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const canUndo = useDocumentStore((s) => s.past.length > 0);
  const canRedo = useDocumentStore((s) => s.future.length > 0);
  const undo = useDocumentStore((s) => s.undo);
  const redo = useDocumentStore((s) => s.redo);
  const toggleGrid = useDocumentStore((s) => s.toggleGrid);

  const simMode = useSimulationStore((s) => s.mode);
  const simStart = useSimulationStore((s) => s.start);
  const simPause = useSimulationStore((s) => s.pause);
  const simStop = useSimulationStore((s) => s.stop);
  const simStepOnce = useSimulationStore((s) => s.stepOnce);
  const simActive = simMode !== 'stopped';

  const selectedIds = useUiStore((s) => s.selectedIds);
  const activeTool = useUiStore((s) => s.activeTool);
  const hasClipboard = useUiStore((s) => s.clipboard !== null);
  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);
  const setAboutModalOpen = useUiStore((s) => s.setAboutModalOpen);
  const setShareModalOpen = useUiStore((s) => s.setShareModalOpen);

  const hasSelection = !simActive && selectedIds.length > 0;
  const canRotate = !simActive && (hasSelection || activeTool.kind === 'place_component');

  const planned = (phase: number) => ` (${t('app.plannedForPhase', { phase })})`;

  return (
    <div className="flex h-8 items-center gap-0.5 overflow-x-auto border-b border-slate-300 bg-slate-50 px-1.5 select-none">
      {/* File group */}
      <ToolBtn
        title={t('toolbar.new')}
        onClick={createNewDocumentAction}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M3 2h7l3 3v9H3V2z" />
          <path d="M10 2v3h3" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.open')} onClick={() => { void openDocumentAction(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M2 4h4l1.5 2H14v7H2V4z" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.save')} onClick={() => { void saveDocumentAction(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M3 2h8l2 2v10H3V2z" />
          <rect x={5} y={2} width={5} height={4} />
          <rect x={5} y={9} width={6} height={5} />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.print') + planned(5)} disabled>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <rect x={4} y={2} width={8} height={4} />
          <rect x={2} y={6} width={12} height={5} />
          <rect x={4} y={9} width={8} height={5} fill="white" />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Clipboard / History group */}
      <ToolBtn title={t('toolbar.undo')} disabled={simActive || !canUndo} onClick={() => undo()}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M6 4L2.5 7.5 6 11" />
          <path d="M3 7.5h7a3.5 3.5 0 0 1 0 7H8" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.redo')} disabled={simActive || !canRedo} onClick={() => redo()}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M10 4l3.5 3.5L10 11" />
          <path d="M13 7.5H6a3.5 3.5 0 0 0 0 7h2" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.cut')} disabled={!hasSelection} onClick={() => { cutSelection(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={4.5} cy={12} r={2} />
          <circle cx={11.5} cy={12} r={2} />
          <path d="M5.5 10.5L11 3M10.5 10.5L5 3" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.copy')} disabled={!hasSelection} onClick={() => { copySelection(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <rect x={5} y={5} width={8} height={9} />
          <path d="M3 11V3h8" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.paste')} disabled={simActive || !hasClipboard} onClick={() => { void pasteFromClipboard(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <rect x={3} y={4} width={10} height={10} />
          <rect x={6} y={2} width={4} height={3} fill="white" />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Camera / Zoom / Grid group */}
      <ToolBtn title={t('toolbar.zoomIn')} onClick={() => zoomByFactor(1.25)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx={7} cy={7} r={4.5} />
          <path d="M10.5 10.5L14 14M7 5v4M5 7h4" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.zoomOut')} onClick={() => zoomByFactor(1 / 1.25)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx={7} cy={7} r={4.5} />
          <path d="M10.5 10.5L14 14M5 7h4" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.zoomFit')} onClick={requestFitToSheet}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3" />
          <rect x={5} y={5} width={6} height={6} />
        </svg>
      </ToolBtn>
      <ToolBtn
        title={t('toolbar.toggleGrid')}
        active={sheet?.showGrid ?? true}
        onClick={toggleGrid}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <circle cx={3} cy={3} r={1.1} />
          <circle cx={8} cy={3} r={1.1} />
          <circle cx={13} cy={3} r={1.1} />
          <circle cx={3} cy={8} r={1.1} />
          <circle cx={8} cy={8} r={1.1} />
          <circle cx={13} cy={8} r={1.1} />
          <circle cx={3} cy={13} r={1.1} />
          <circle cx={8} cy={13} r={1.1} />
          <circle cx={13} cy={13} r={1.1} />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Transform group */}
      <ToolBtn title={t('toolbar.rotateLeft')} disabled={!canRotate} onClick={() => rotateSelectionOrGhost(-90)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M5 4A5 5 0 1 1 3.5 9.5" />
          <path d="M5 2v3h3" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.rotateRight')} disabled={!canRotate} onClick={() => rotateSelectionOrGhost(90)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M11 4a5 5 0 1 0 1.5 5.5" />
          <path d="M11 2v3H8" />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Simulation group */}
      <ToolBtn
        title={t('toolbar.simPlay')}
        accent="play"
        active={simMode === 'running'}
        onClick={simStart}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <polygon points="4,2.5 13.5,8 4,13.5" />
        </svg>
      </ToolBtn>
      <ToolBtn
        title={t('toolbar.simStop')}
        accent="stop"
        disabled={!simActive}
        onClick={simStop}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <rect x={3.5} y={3.5} width={9} height={9} rx={1} />
        </svg>
      </ToolBtn>
      <ToolBtn
        title={t('toolbar.simPause')}
        active={simMode === 'paused'}
        disabled={simMode !== 'running'}
        onClick={simPause}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <rect x={4} y={3} width={3} height={10} />
          <rect x={9} y={3} width={3} height={10} />
        </svg>
      </ToolBtn>
      <ToolBtn
        title={t('toolbar.simStep')}
        onClick={() => simStepOnce()}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <polygon points="3,3 10,8 3,13" />
          <rect x={11} y={3} width={2} height={10} />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Share & Help */}
      <ToolBtn title={t('toolbar.share')} onClick={() => setShareModalOpen(true)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={12} cy={3.5} r={2} />
          <circle cx={4} cy={8} r={2} />
          <circle cx={12} cy={12.5} r={2} />
          <path d="M5.8 7l4.4-2.5M5.8 9l4.4 2.5" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.help')} onClick={() => setAboutModalOpen(true)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={8} cy={8} r={6} />
          <path d="M6.3 6.2a1.8 1.8 0 1 1 2.4 1.7c-.6.2-.7.6-.7 1.2" />
          <circle cx={8} cy={11.7} r={0.6} fill="currentColor" />
        </svg>
      </ToolBtn>
    </div>
  );
}
