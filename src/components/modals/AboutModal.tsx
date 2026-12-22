import { useTranslation } from '../../i18n/useTranslation';
import { useUiStore } from '../../store/uiStore';
import fullLogoUrl from '../../assets/logo_completo.svg';

export function AboutModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.aboutModalOpen);
  const setOpen = useUiStore((s) => s.setAboutModalOpen);
  const setFeedbackModalOpen = useUiStore((s) => s.setFeedbackModalOpen);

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
            <img
              src={fullLogoUrl}
              alt={t('app.name')}
              className="h-24 w-auto rounded-lg shadow-xs"
            />
          </div>

          <p className="leading-relaxed">{t('modals.about.description')}</p>

          <div className="rounded border border-zinc-200 bg-zinc-50 p-3">
            <h3 className="mb-1.5 font-semibold text-zinc-800">
              {t('modals.about.shortcutsTitle')}
            </h3>
            <ul className="space-y-1 font-mono text-[11px] text-zinc-600">
              <li>• {t('modals.about.shortcutZoom')}</li>
              <li>• {t('modals.about.shortcutPan')}</li>
              <li>• {t('modals.about.shortcutScroll')}</li>
              <li>• {t('modals.about.shortcutFit')}</li>
              <li>• {t('modals.about.shortcutGrid')}</li>
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setFeedbackModalOpen(true);
            }}
            className="font-medium text-amber-700 underline-offset-2 hover:text-amber-800 hover:underline"
          >
            {t('modals.about.contactLink')}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.about.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
