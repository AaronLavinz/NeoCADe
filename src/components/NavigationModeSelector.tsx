import { useTranslation } from '../i18n/useTranslation';
import { useUiStore } from '../store/uiStore';

export function NavigationModeSelector() {
  const { t } = useTranslation();
  const navigationMode = useUiStore((s) => s.navigationMode);
  const setNavigationMode = useUiStore((s) => s.setNavigationMode);

  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <h3 className="text-xs font-semibold text-zinc-800">
          {t('modals.about.navigationTitle')}
        </h3>
        <p className="text-[11px] text-zinc-500">
          {navigationMode === 'modern'
            ? t('modals.about.navModernHint')
            : t('modals.about.navClassicHint')}
        </p>
      </div>
      <div
        role="group"
        aria-label={t('modals.about.navigationTitle')}
        className="inline-grid grid-cols-2 rounded border border-zinc-300 bg-white p-0.5 text-[11px]"
      >
        <button
          type="button"
          aria-pressed={navigationMode === 'modern'}
          onClick={() => setNavigationMode('modern')}
          className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${
            navigationMode === 'modern'
              ? 'bg-amber-600 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          {t('modals.about.navModern')}
        </button>
        <button
          type="button"
          aria-pressed={navigationMode === 'classic'}
          onClick={() => setNavigationMode('classic')}
          className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${
            navigationMode === 'classic'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          {t('modals.about.navClassic')}
        </button>
      </div>
    </div>
  );
}
