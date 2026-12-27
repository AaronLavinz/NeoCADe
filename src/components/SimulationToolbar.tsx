import type { ReactNode } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import {
  SIMULATION_SPEEDS,
  useSimulationStore,
  type SimulationSpeed,
} from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import { ModeToggle } from './ModeToggle';
import { GridModeIcon } from './GridModeIcon';

interface SimBtnProps {
  readonly title: string;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly paused?: boolean;
  readonly variant?: 'default' | 'pause' | 'resume';
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

function SimBtn({
  title,
  active,
  disabled,
  paused = false,
  variant = 'default',
  onClick,
  children,
}: SimBtnProps) {
  let colorClass = paused
    ? 'text-amber-900 hover:bg-amber-200/70 border-transparent'
    : 'text-zinc-700 hover:bg-emerald-100/80 border-transparent';

  if (disabled) {
    colorClass = paused
      ? 'text-amber-900/40 cursor-not-allowed border-transparent'
      : 'text-zinc-400 cursor-not-allowed border-transparent';
  } else if (variant === 'pause') {
    colorClass = 'bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200/80';
  } else if (variant === 'resume') {
    colorClass = 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100';
  } else if (active) {
    colorClass = paused
      ? 'bg-white/70 text-amber-900 border-amber-400'
      : 'bg-emerald-100 text-emerald-900 border-emerald-300';
  }

  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-6 min-w-6 items-center justify-center gap-1 rounded border px-1.5 text-[11px] font-medium transition-colors ${colorClass}`}
    >
      {children}
    </button>
  );
}

function Divider({ paused }: { readonly paused: boolean }) {
  return <div className={`mx-1 h-4 w-px ${paused ? 'bg-amber-300' : 'bg-emerald-300'}`} />;
}

export function SimulationToolbar() {
  const { t } = useTranslation();
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const documentTitle = useDocumentStore((s) => s.document.metadata.title);
  const isDirty = useDocumentStore((s) => s.isDirty);
  const toggleGrid = useDocumentStore((s) => s.toggleGrid);

  const simMode = useSimulationStore((s) => s.mode);
  const speed = useSimulationStore((s) => s.speed);
  const togglePause = useSimulationStore((s) => s.togglePause);
  const stepOnce = useSimulationStore((s) => s.stepOnce);
  const reset = useSimulationStore((s) => s.reset);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const trackedCount = useSimulationStore((s) => Object.keys(s.trackedTags).length);
  const clearTagTracks = useSimulationStore((s) => s.clearTagTracks);

  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);
  const setAboutModalOpen = useUiStore((s) => s.setAboutModalOpen);
  const setShareModalOpen = useUiStore((s) => s.setShareModalOpen);

  const isPaused = simMode === 'paused';
  const barClass = isPaused
    ? 'border-b border-amber-400 bg-amber-100'
    : 'border-b border-emerald-300 bg-emerald-100';

  return (
    <div
      className={`flex h-8 items-center gap-0.5 overflow-x-auto px-1.5 transition-colors select-none ${barClass}`}
    >
      {/* Pause / Resume toggle */}
      <SimBtn
        title={isPaused ? t('toolbar.simResume') : t('toolbar.simPause')}
        paused={isPaused}
        variant={isPaused ? 'resume' : 'pause'}
        onClick={togglePause}
      >
        {isPaused ? (
          <>
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
              <polygon points="4,2.5 13.5,8 4,13.5" />
            </svg>
            <span>{t('simBar.resume')}</span>
          </>
        ) : (
          <>
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
              <rect x={4} y={3} width={3} height={10} />
              <rect x={9} y={3} width={3} height={10} />
            </svg>
            <span>{t('simBar.pause')}</span>
          </>
        )}
      </SimBtn>

      {/* Step forward (+50 ms, enabled when paused) */}
      <SimBtn
        title={t('toolbar.simStep')}
        paused={isPaused}
        disabled={!isPaused}
        onClick={() => stepOnce()}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <polygon points="3,3 10,8 3,13" />
          <rect x={11} y={3} width={2} height={10} />
        </svg>
        <span>{t('simBar.step')}</span>
      </SimBtn>

      {/* Reset simulation (t = 0 & re-arm protections) */}
      <SimBtn
        title={t('toolbar.simReset')}
        paused={isPaused}
        variant={isPaused ? 'resume' : 'default'}
        onClick={reset}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M3.5 8a4.5 4.5 0 1 1 1.3 3.2" />
          <path d="M3.5 4.5V8H7" />
        </svg>
        <span>{t('simBar.reset')}</span>
      </SimBtn>

      <Divider paused={isPaused} />

      {/* Speed selector */}
      <label
        className={`flex items-center gap-1 px-1 text-[11px] font-medium ${
          isPaused ? 'text-amber-900' : 'text-zinc-700'
        }`}
      >
        <span>{t('simBar.speed')}</span>
        <select
          aria-label={t('toolbar.simSpeed')}
          title={t('toolbar.simSpeed')}
          value={speed}
          onChange={(e) => {
            const parsed = Number(e.target.value) as SimulationSpeed;
            if ((SIMULATION_SPEEDS as readonly number[]).includes(parsed)) {
              setSpeed(parsed);
            }
          }}
          className={`h-6 rounded border bg-white px-1.5 font-mono text-[11px] font-semibold text-zinc-800 focus:outline-none ${
            isPaused
              ? 'border-amber-400 focus:border-amber-600'
              : 'border-emerald-300 focus:border-emerald-600'
          }`}
        >
          {SIMULATION_SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
      </label>

      <Divider paused={isPaused} />

      {/* Camera / Zoom / Grid group */}
      <SimBtn title={t('toolbar.zoomIn')} paused={isPaused} onClick={() => zoomByFactor(1.25)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx={7} cy={7} r={4.5} />
          <path d="M10.5 10.5L14 14M7 5v4M5 7h4" />
        </svg>
      </SimBtn>
      <SimBtn title={t('toolbar.zoomOut')} paused={isPaused} onClick={() => zoomByFactor(1 / 1.25)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx={7} cy={7} r={4.5} />
          <path d="M10.5 10.5L14 14M5 7h4" />
        </svg>
      </SimBtn>
      <SimBtn title={t('toolbar.zoomFit')} paused={isPaused} onClick={requestFitToSheet}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3" />
          <rect x={5} y={5} width={6} height={6} />
        </svg>
      </SimBtn>
      <SimBtn
        title={
          !(sheet?.showGrid ?? true)
            ? t('toolbar.gridNone')
            : (sheet?.gridStyle ?? 'dots') === 'cross'
              ? t('toolbar.gridCross')
              : (sheet?.gridStyle ?? 'dots') === 'lines'
                ? t('toolbar.gridLines')
                : t('toolbar.gridDots')
        }
        paused={isPaused}
        active={sheet?.showGrid ?? true}
        onClick={toggleGrid}
      >
        <GridModeIcon
          showGrid={sheet?.showGrid ?? true}
          gridStyle={sheet?.gridStyle ?? 'dots'}
        />
      </SimBtn>

      <Divider paused={isPaused} />

      {/* Share & Help */}
      <SimBtn title={t('toolbar.share')} paused={isPaused} onClick={() => setShareModalOpen(true)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={12} cy={3.5} r={2} />
          <circle cx={4} cy={8} r={2} />
          <circle cx={12} cy={12.5} r={2} />
          <path d="M5.8 7l4.4-2.5M5.8 9l4.4 2.5" />
        </svg>
      </SimBtn>
      <SimBtn title={t('toolbar.help')} paused={isPaused} onClick={() => setAboutModalOpen(true)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <circle cx={8} cy={8} r={6} />
          <path d="M6.3 6.2a1.8 1.8 0 1 1 2.4 1.7c-.6.2-.7.6-.7 1.2" />
          <circle cx={8} cy={11.7} r={0.6} fill="currentColor" />
        </svg>
      </SimBtn>

      <Divider paused={isPaused} />

      {/* Edit / Simulate mode toggle */}
      <ModeToggle />

      <Divider paused={isPaused} />

      {/* Read-only circuit title */}
      <div
        title={documentTitle}
        className={`flex max-w-[240px] min-w-0 items-center gap-1 truncate px-1 text-[11px] font-medium ${
          isPaused ? 'text-amber-950' : 'text-emerald-950'
        }`}
      >
        <span className="truncate">{documentTitle}</span>
        {isDirty && (
          <span
            aria-label={t('toolbar.unsavedChanges')}
            title={t('toolbar.unsavedChanges')}
            className="shrink-0 font-bold text-amber-700"
          >
            *
          </span>
        )}
      </div>

      {trackedCount > 0 && (
        <>
          <Divider paused={isPaused} />
          <SimBtn
            title={t('simBar.clearTracksTitle')}
            paused={isPaused}
            onClick={clearTagTracks}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <path d="M2.5 8a5.5 5.5 0 1 1 11 0 5.5 5.5 0 0 1-11 0Z" />
              <path d="M6 6l4 4M10 6l-4 4" />
            </svg>
            <span>{t('simBar.clearTracks', { count: trackedCount })}</span>
          </SimBtn>
        </>
      )}
    </div>
  );
}
