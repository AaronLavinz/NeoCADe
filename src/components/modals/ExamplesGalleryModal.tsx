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
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <div>
            <h2 className="text-sm font-semibold text-white">
              {t('modals.examples.heading')}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {t('modals.examples.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 py-0.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="grid gap-3 p-4">
          {EXAMPLE_CIRCUITS.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between gap-2 rounded border border-zinc-200 bg-zinc-50/70 p-3 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-zinc-900">
                  {t(ex.titleKey)}
                </div>
                <p className="text-[11px] text-zinc-600">{t(ex.descriptionKey)}</p>
                <p className="text-[10px] text-amber-800">{t(ex.controlsHintKey)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    loadExampleAction(ex.id, { startSimulation: false });
                    setOpen(false);
                  }}
                  className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
                >
                  {t('modals.examples.load')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadExampleAction(ex.id, { startSimulation: true });
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-amber-600/80 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-950 shadow-2xs transition-colors hover:border-amber-600 hover:bg-amber-100"
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="h-3 w-3 shrink-0 text-emerald-700"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <polygon points="4,2.5 13.5,8 4,13.5" />
                  </svg>
                  {t('modals.examples.loadAndSim')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-zinc-200 bg-zinc-50 px-4 py-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            {t('modals.examples.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
