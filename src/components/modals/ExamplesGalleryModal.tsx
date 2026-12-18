import { EXAMPLE_CIRCUITS } from '../../io/examples';
import { useTranslation } from '../../i18n/useTranslation';
import { loadExampleAction } from '../../store/fileActions';
import { useUiStore } from '../../store/uiStore';

export function ExamplesGalleryModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.examplesModalOpen);
  const setOpen = useUiStore((s) => s.setExamplesModalOpen);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-2xl rounded-md border border-slate-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {t('modals.examples.heading')}
            </h2>
            <p className="text-[11px] text-slate-500">
              {t('modals.examples.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            ✕
          </button>
        </div>

        <div className="grid gap-3 p-4">
          {EXAMPLE_CIRCUITS.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  {t(ex.titleKey)}
                </div>
                <p className="text-[11px] text-slate-600">{t(ex.descriptionKey)}</p>
                <p className="text-[10px] text-emerald-800">{t(ex.controlsHintKey)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    loadExampleAction(ex.id, { startSimulation: false });
                    setOpen(false);
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {t('modals.examples.load')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadExampleAction(ex.id, { startSimulation: true });
                    setOpen(false);
                  }}
                  className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  ▶ {t('modals.examples.loadAndSim')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {t('modals.examples.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
