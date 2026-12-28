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
          title={t('modals.about.navModernHint')}
          onClick={() => setNavigationMode('modern')}
          className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${
            navigationMode === 'modern'
              ? 'bg-amber-600 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <span className="block leading-tight">{t('modals.about.navModern')}</span>
          <span
            className={`block text-[9px] leading-tight font-normal ${
              navigationMode === 'modern' ? 'text-amber-100' : 'text-zinc-400'
            }`}
          >
            {t('modals.about.navModernRec')}
          </span>
        </button>
        <button
          type="button"
          aria-pressed={navigationMode === 'classic'}
          title={t('modals.about.navClassicHint')}
          onClick={() => setNavigationMode('classic')}
          className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${
            navigationMode === 'classic'
              ? 'bg-zinc-900 text-white'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <span className="block leading-tight">{t('modals.about.navClassic')}</span>
          <span
            className={`block text-[9px] leading-tight font-normal ${
              navigationMode === 'classic' ? 'text-zinc-300' : 'text-zinc-400'
            }`}
          >
            {t('modals.about.navClassicRec')}
          </span>
        </button>
      </div>
    </div>
  );
}
