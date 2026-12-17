import { useTranslation } from '../../i18n/useTranslation';
import { useUiStore } from '../../store/uiStore';

export function AboutModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.aboutModalOpen);
  const setOpen = useUiStore((s) => s.setAboutModalOpen);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-md rounded-md border border-slate-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-800 px-4 py-2.5 text-white">
          <h2 className="text-sm font-semibold">{t('modals.about.heading')}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 text-sm hover:bg-emerald-700"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-slate-700">
          <p className="leading-relaxed">{t('modals.about.description')}</p>

          <div className="rounded border border-slate-200 bg-slate-50 p-3">
            <h3 className="mb-1.5 font-semibold text-slate-800">
              {t('modals.about.shortcutsTitle')}
            </h3>
            <ul className="space-y-1 font-mono text-[11px] text-slate-600">
              <li>• {t('modals.about.shortcutZoom')}</li>
              <li>• {t('modals.about.shortcutPan')}</li>
              <li>• {t('modals.about.shortcutScroll')}</li>
              <li>• {t('modals.about.shortcutFit')}</li>
              <li>• {t('modals.about.shortcutGrid')}</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
          >
            {t('modals.about.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
