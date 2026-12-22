import { useEffect } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { useUiStore } from '../../store/uiStore';

export function CadWarningsModal() {
  const { t } = useTranslation();
  const modal = useUiStore((s) => s.cadWarningsModal);
  const setModal = useUiStore((s) => s.setCadWarningsModal);

  useEffect(() => {
    if (!modal) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, setModal]);

  if (!modal) {
    return null;
  }

  const heading =
    modal.direction === 'import'
      ? t('modals.cadWarnings.importHeading')
      : t('modals.cadWarnings.exportHeading');

  const summary =
    modal.direction === 'import'
      ? t('modals.cadWarnings.importSummary', {
          fileName: modal.fileName,
          count: modal.warnings.length,
        })
      : t('modals.cadWarnings.exportSummary', {
          fileName: modal.fileName,
          count: modal.warnings.length,
        });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setModal(null);
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold text-white">{heading}</h2>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="rounded px-1.5 py-0.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-zinc-700">
          <p className="text-zinc-600">{summary}</p>

          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded border border-zinc-200 bg-zinc-50 p-2.5">
            {modal.warnings.map((w, idx) => (
              <div
                key={`${w.code}-${idx}`}
                className="flex items-start gap-2 rounded border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5"
              >
                <span className="mt-0.5 shrink-0 rounded bg-amber-600/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                  {t(`modals.cadWarnings.codes.${w.code}`)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-zinc-800">{w.message}</div>
                  {w.sourceRef && (
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      {w.sourceRef}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-zinc-200 bg-zinc-50 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setModal(null)}
            className="rounded bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.cadWarnings.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
