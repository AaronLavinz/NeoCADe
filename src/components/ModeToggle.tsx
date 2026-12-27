import { useTranslation } from '../i18n/useTranslation';
import { useSimulationStore } from '../store/simulationStore';

export function ModeToggle() {
  const { t } = useTranslation();
  const simMode = useSimulationStore((s) => s.mode);
  const simStart = useSimulationStore((s) => s.start);
  const simStop = useSimulationStore((s) => s.stop);

  if (simMode !== 'stopped') {
    const colorClass =
      simMode === 'paused'
        ? 'border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50'
        : 'border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200/80';

    return (
      <button
        type="button"
        title={`${t('menuItems.modeEdit')} (F6)`}
        onClick={simStop}
        className={`inline-flex h-6 shrink-0 items-center gap-1 rounded border px-2 text-[11px] font-medium whitespace-nowrap shadow-xs transition-colors select-none ${colorClass}`}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M11.5 2.5l2 2L5.5 12.5l-2.8.8.8-2.8 8-8z" />
        </svg>
        <span>{t('toolbar.editAction')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      title={t('menuItems.modeSimulate')}
      onClick={simStart}
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-emerald-700 bg-emerald-700 px-2 text-[11px] font-medium whitespace-nowrap text-white shadow-xs transition-colors select-none hover:bg-emerald-800"
    >
      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
        <polygon points="4,2.5 13.5,8 4,13.5" />
      </svg>
      <span>{t('toolbar.simulateAction')}</span>
    </button>
  );
}
