import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import { ModeToggle } from './ModeToggle';
import { ScrollableToolbarRow } from './ScrollableToolbarRow';
import {
  copySelection,
  cutSelection,
  pasteFromClipboard,
  rotateSelectionOrGhost,
} from '../store/editActions';
import {
  createNewDocumentAction,
  openDocumentAction,
  printSheetAction,
  saveDocumentAction,
} from '../store/fileActions';

interface ToolBtnProps {
  readonly title: string;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  readonly children: ReactNode;
}

function ToolBtn({
  title,
  active,
  disabled,
  onClick,
  children,
}: ToolBtnProps) {
  let colorClass = 'text-zinc-700 hover:bg-zinc-200 border-transparent';
  if (disabled) {
    colorClass = 'text-zinc-400 cursor-not-allowed border-transparent';
  } else if (active) {
    colorClass = 'bg-amber-50 text-amber-950 border-amber-600/75';
  }

  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded border px-1 transition-colors ${colorClass}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-1 h-4 w-px shrink-0 bg-zinc-300" />;
}

export function StandardToolbar() {
  const { t } = useTranslation();
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const documentTitle = useDocumentStore((s) => s.document.metadata.title);
  const isDirty = useDocumentStore((s) => s.isDirty);
  const setDocumentTitle = useDocumentStore((s) => s.setDocumentTitle);
  const canUndo = useDocumentStore((s) => s.past.length > 0);
  const canRedo = useDocumentStore((s) => s.future.length > 0);
  const undo = useDocumentStore((s) => s.undo);
  const redo = useDocumentStore((s) => s.redo);
  const toggleGrid = useDocumentStore((s) => s.toggleGrid);

  const [draftTitle, setDraftTitle] = useState(documentTitle);
  useEffect(() => {
    setDraftTitle(documentTitle);
  }, [documentTitle]);

  const selectedIds = useUiStore((s) => s.selectedIds);
  const activeTool = useUiStore((s) => s.activeTool);
  const hasClipboard = useUiStore((s) => s.clipboard !== null);
  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);
  const setAboutModalOpen = useUiStore((s) => s.setAboutModalOpen);
  const setShareModalOpen = useUiStore((s) => s.setShareModalOpen);

  const trackedCount = useSimulationStore((s) => Object.keys(s.trackedTags).length);
  const clearTagTracks = useSimulationStore((s) => s.clearTagTracks);

  const hasSelection = selectedIds.length > 0;
  const canRotate = hasSelection || activeTool.kind === 'place_component';

  return (
    <ScrollableToolbarRow
      className="h-8 border-b border-zinc-300 bg-zinc-50"
      innerClassName="gap-0.5 px-1.5"
    >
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
      <ToolBtn title={t('toolbar.print')} onClick={() => { printSheetAction(); }}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <rect x={4} y={2} width={8} height={4} />
          <rect x={2} y={6} width={12} height={5} />
          <rect x={4} y={9} width={8} height={5} fill="white" />
        </svg>
      </ToolBtn>

      <Divider />

      {/* Clipboard / History group */}
      <ToolBtn title={t('toolbar.undo')} disabled={!canUndo} onClick={() => undo()}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M6 4L2.5 7.5 6 11" />
          <path d="M3 7.5h7a3.5 3.5 0 0 1 0 7H8" />
        </svg>
      </ToolBtn>
      <ToolBtn title={t('toolbar.redo')} disabled={!canRedo} onClick={() => redo()}>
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
      <ToolBtn title={t('toolbar.paste')} disabled={!hasClipboard} onClick={() => { void pasteFromClipboard(); }}>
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
      <ToolBtn
        title={t('toolbar.rotateLeft')}
        disabled={!canRotate}
        onClick={(e) => rotateSelectionOrGhost(-90, { elastic: e.ctrlKey || e.metaKey })}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M5 4A5 5 0 1 1 3.5 9.5" />
          <path d="M5 2v3h3" />
        </svg>
      </ToolBtn>
      <ToolBtn
        title={t('toolbar.rotateRight')}
        disabled={!canRotate}
        onClick={(e) => rotateSelectionOrGhost(90, { elastic: e.ctrlKey || e.metaKey })}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M11 4a5 5 0 1 0 1.5 5.5" />
          <path d="M11 2v3H8" />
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

      <Divider />

      {/* Edit / Simulate mode toggle */}
      <ModeToggle />

      <Divider />

      {/* Circuit title input (independent from .ncad file name) */}
      <div className="flex shrink-0 items-center gap-1 pl-0.5">
        <input
          type="text"
          aria-label={t('toolbar.circuitTitle')}
          title={t('toolbar.circuitTitle')}
          placeholder={t('toolbar.circuitTitlePlaceholder')}
          maxLength={160}
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={() => {
            setDocumentTitle(draftTitle);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setDraftTitle(documentTitle);
              e.currentTarget.blur();
            }
          }}
          className="h-6 w-44 min-w-[120px] rounded border border-zinc-300 bg-white px-2 text-[11px] font-medium text-zinc-800 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none"
        />
        {isDirty && (
          <span
            aria-label={t('toolbar.unsavedChanges')}
            title={t('toolbar.unsavedChanges')}
            className="text-xs font-bold text-amber-700"
          >
            *
          </span>
        )}
      </div>

      {trackedCount > 0 && (
        <>
          <Divider />
          <ToolBtn
            title={t('simBar.clearTracksTitle')}
            onClick={clearTagTracks}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <path d="M2.5 8a5.5 5.5 0 1 1 11 0 5.5 5.5 0 0 1-11 0Z" />
              <path d="M6 6l4 4M10 6l-4 4" />
            </svg>
            <span className="px-1 text-[11px] font-medium whitespace-nowrap">
              {t('simBar.clearTracks', { count: trackedCount })}
            </span>
          </ToolBtn>
        </>
      )}
    </ScrollableToolbarRow>
  );
}
