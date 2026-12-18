import { useTranslation } from '../i18n/useTranslation';
import { useSimulationStore } from '../store/simulationStore';

export function ModeToggle() {
  const { t } = useTranslation();
  const simActive = useSimulationStore((s) => s.mode !== 'stopped');
  const simStart = useSimulationStore((s) => s.start);
  const simStop = useSimulationStore((s) => s.stop);

  return (
    <div
      role="group"
      aria-label={t('toolbar.modeToggle')}
      className="inline-flex h-6 items-center rounded border border-slate-300 bg-slate-200/80 p-0.5 text-[11px] font-medium select-none"
    >
      <button
        type="button"
        aria-pressed={!simActive}
        title={`${t('menuItems.modeEdit')} (F6)`}
        onClick={simStop}
        className={`flex h-full items-center gap-1 rounded-xs px-2 transition-colors ${
          !simActive
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M11.5 2.5l2 2L5.5 12.5l-2.8.8.8-2.8 8-8z" />
        </svg>
        <span>{t('statusBar.modeEdit')}</span>
      </button>
      <button
        type="button"
        aria-pressed={simActive}
        title={t('menuItems.modeSimulate')}
        onClick={simStart}
        className={`flex h-full items-center gap-1 rounded-xs px-2 transition-colors ${
          simActive
            ? 'bg-emerald-700 text-white shadow-xs'
            : 'text-slate-600 hover:text-emerald-800'
        }`}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
          <polygon points="4,2.5 13.5,8 4,13.5" />
        </svg>
        <span>{t('statusBar.modeSimulate')}</span>
      </button>
    </div>
  );
}
