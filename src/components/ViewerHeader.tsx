import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useUiStore } from '../store/uiStore';

export function ViewerHeader() {
  const { t, locale, setLocale } = useTranslation();
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);

  const planned4 = ` (${t('app.plannedForPhase', { phase: 4 })})`;

  return (
    <header className="flex h-10 items-center justify-between border-b border-slate-300 bg-slate-100 px-3 text-xs select-none">
      <div className="flex items-center gap-2">
        <span className="rounded bg-emerald-700 px-1.5 py-0.5 font-bold text-white">
          {t('app.name')}
        </span>
        <span className="font-semibold text-slate-800">
          {sheet?.titleBlock.title ?? t('app.viewerTitle')}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled
          title={t('toolbar.simPlay') + planned4}
          className="cursor-not-allowed rounded border border-slate-300 bg-white px-2 py-1 text-slate-400"
        >
          ▶ {t('toolbar.simPlay')}
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1.25)}
          title={t('toolbar.zoomIn')}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1 / 1.25)}
          title={t('toolbar.zoomOut')}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
        >
          −
        </button>
        <button
          type="button"
          onClick={requestFitToSheet}
          title={t('toolbar.zoomFit')}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
        >
          {t('toolbar.zoomFit')}
        </button>
        <button
          type="button"
          onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
          className="rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          {locale.toUpperCase()}
        </button>
      </div>
    </header>
  );
}
