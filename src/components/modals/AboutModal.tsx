import { useTranslation } from '../../i18n/useTranslation';
import { useUiStore } from '../../store/uiStore';
import fullLogoUrl from '../../assets/logo_completo.svg';

export function AboutModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.aboutModalOpen);
  const setOpen = useUiStore((s) => s.setAboutModalOpen);
  const setFeedbackModalOpen = useUiStore((s) => s.setFeedbackModalOpen);
  const setShortcutsModalOpen = useUiStore((s) => s.setShortcutsModalOpen);
  const navigationMode = useUiStore((s) => s.navigationMode);
  const setNavigationMode = useUiStore((s) => s.setNavigationMode);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold">{t('modals.about.heading')}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 text-sm text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-zinc-700">
          <div className="flex justify-center py-1">
            <a
              href={import.meta.env.BASE_URL.replace(/app\/?$/, '') || '/'}
              target="_blank"
              rel="noopener noreferrer"
              title={t('menuItems.projectWebsite')}
              aria-label={t('menuItems.projectWebsite')}
              className="inline-block rounded-lg transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              <img
                src={fullLogoUrl}
                alt={t('app.name')}
                className="h-24 w-auto rounded-lg shadow-xs"
              />
            </a>
          </div>

          <p className="leading-relaxed">{t('modals.about.description')}</p>

          <div className="space-y-2.5 rounded border border-zinc-200 bg-zinc-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-zinc-800">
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
                  className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${navigationMode === 'modern'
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
                  className={`rounded-xs px-2.5 py-1 text-center font-medium transition-colors ${navigationMode === 'classic'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                >
                  {t('modals.about.navClassic')}
                </button>
              </div>
            </div>

            <div className="border-t border-zinc-200 pt-2">
              <h3 className="mb-1.5 font-semibold text-zinc-800">
                {t('modals.about.shortcutsTitle')}
              </h3>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-600">
                <li>• {t('modals.about.shortcutSelect')}</li>
                <li>• {t('modals.about.shortcutMultiSelect')}</li>
                <li>• {t('modals.about.shortcutDuplicate')}</li>
                <li>• {t('modals.about.shortcutElasticMove')}</li>
                <li>
                  •{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setShortcutsModalOpen(true);
                    }}
                    className="cursor-pointer text-left text-zinc-600 transition-colors hover:text-amber-600"
                  >
                    {t('modals.about.shortcutAll')}
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500">
            {t('modals.about.author')}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-3 py-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setFeedbackModalOpen(true);
            }}
            className="w-28 rounded bg-amber-600 px-3 py-1.5 text-center font-medium text-white transition-colors hover:bg-amber-700"
          >
            {t('modals.about.contactLink')}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-28 rounded bg-zinc-900 px-3 py-1.5 text-center font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.about.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
