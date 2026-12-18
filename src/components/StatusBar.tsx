import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';

export function StatusBar() {
  const { t } = useTranslation();
  const cursorGrid = useUiStore((s) => s.cursorGrid);
  const zoom = useUiStore((s) => s.camera.zoom);
  const selectedCount = useUiStore((s) => s.selectedIds.length);
  const navigationMode = useUiStore((s) => s.navigationMode);
  const toggleNavigationMode = useUiStore((s) => s.toggleNavigationMode);
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);

  const simMode = useSimulationStore((s) => s.mode);
  const simSnapshot = useSimulationStore((s) => s.snapshot);
  const lastDiagnostic = useSimulationStore((s) => s.lastDiagnostic);

  const simActive = simMode !== 'stopped';
  const isFaultStop = simSnapshot?.status === 'FAULT_STOP';
  const warningCount = simSnapshot?.warnings.length ?? 0;

  const zoomPercent = Math.round(zoom * 100);
  const formatLabel = sheet ? t(`sheet.formats.${sheet.sheetFormat}`) : '';
  const simSec = ((simSnapshot?.timeMs ?? 0) / 1000).toFixed(2);

  let diagnosticText = t('statusBar.diagnosticOk');
  let diagnosticClass = 'text-emerald-700';
  if (isFaultStop && lastDiagnostic) {
    diagnosticText = lastDiagnostic.message;
    diagnosticClass = 'text-rose-700 font-semibold';
  } else if (lastDiagnostic && simActive) {
    diagnosticText = lastDiagnostic.message;
    diagnosticClass = 'text-amber-700 font-semibold';
  } else if (simActive && warningCount > 0) {
    diagnosticText = t('statusBar.simWarnings', { count: warningCount });
    diagnosticClass = 'text-amber-700';
  }

  let simBadgeLabel = t('statusBar.simStop');
  let simBadgeClass = 'bg-slate-200 text-slate-700';
  if (isFaultStop) {
    simBadgeLabel = t('statusBar.simFault');
    simBadgeClass = 'bg-rose-600 text-white';
  } else if (simMode === 'running') {
    simBadgeLabel = t('statusBar.simRunning');
    simBadgeClass = 'bg-emerald-600 text-white neocade-status-sim-pulse';
  } else if (simMode === 'paused') {
    simBadgeLabel = t('statusBar.simPaused');
    simBadgeClass = 'bg-amber-500 text-white';
  }

  return (
    <footer className="flex h-6 items-center justify-between border-t border-slate-300 bg-slate-100 px-2 text-[11px] text-slate-700 select-none">
      <div className="flex items-center gap-3 overflow-hidden font-mono">
        <span className="min-w-24 shrink-0">
          {t('statusBar.coords', { x: cursorGrid.x, y: cursorGrid.y })}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="min-w-20 shrink-0">
          {t('statusBar.zoom', { zoom: zoomPercent })}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="shrink-0">{t('statusBar.selection', { count: selectedCount })}</span>
        <span className="h-3.5 w-px bg-slate-300" />
        <button
          type="button"
          onClick={toggleNavigationMode}
          title={t('statusBar.navModeTooltip')}
          className="shrink-0 rounded border border-slate-300 bg-white px-1.5 py-0 font-sans text-[10px] font-medium text-slate-700 transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-900"
        >
          {navigationMode === 'modern'
            ? t('statusBar.navModeModern')
            : t('statusBar.navModeClassic')}
        </button>
        <span className="hidden h-3.5 w-px bg-slate-300 md:inline-block" />
        <span className="hidden truncate text-slate-500 md:inline">
          {simActive
            ? t('statusBar.simInteractHint')
            : navigationMode === 'modern'
              ? t('statusBar.panHintModern')
              : t('statusBar.panHintClassic')}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {simActive && (
          <>
            <span className="font-mono text-[10px] font-semibold text-slate-700">
              {t('statusBar.simTime', { sec: simSec })}
            </span>
            <span className="h-3.5 w-px bg-slate-300" />
          </>
        )}
        <span className="hidden rounded bg-slate-200 px-1.5 py-0.2 text-[10px] font-medium text-slate-700 sm:inline">
          {formatLabel}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className={`max-w-72 truncate font-medium ${diagnosticClass}`} title={diagnosticText}>
          {diagnosticText}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="font-medium text-slate-800">
          {simActive ? t('statusBar.modeSimulate') : t('statusBar.modeEdit')}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className={`rounded px-1.5 font-mono text-[10px] font-semibold ${simBadgeClass}`}>
          {simBadgeLabel}
        </span>
      </div>
    </footer>
  );
}
