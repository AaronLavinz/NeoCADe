import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import { openDocumentAction } from '../store/fileActions';

export function ViewerHeader() {
  const { t, locale, setLocale } = useTranslation();
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const zoomByFactor = useUiStore((s) => s.zoomByFactor);
  const requestFitToSheet = useUiStore((s) => s.requestFitToSheet);

  const simMode = useSimulationStore((s) => s.mode);
  const simStart = useSimulationStore((s) => s.start);
  const simPause = useSimulationStore((s) => s.pause);
  const simStop = useSimulationStore((s) => s.stop);
  const simStepOnce = useSimulationStore((s) => s.stepOnce);

  return (
    <header className="flex h-10 items-center justify-between border-b border-slate-300 bg-slate-100 px-3 text-xs select-none">
      <div className="flex items-center gap-2 overflow-hidden">
        <span className="shrink-0 rounded bg-emerald-700 px-1.5 py-0.5 font-bold text-white">
          {t('app.name')}
        </span>
        <span className="truncate font-semibold text-slate-800">
          {sheet?.titleBlock.title ?? t('app.viewerTitle')}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => { void openDocumentAction(); }}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
        >
          {t('viewer.openFile')}
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-300" />

        <button
          type="button"
          onClick={simStart}
          title={t('toolbar.simPlay')}
          className={`rounded border px-2 py-1 font-medium ${
            simMode === 'running'
              ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
              : 'border-emerald-600 bg-emerald-700 text-white hover:bg-emerald-800'
          }`}
        >
          ▶ {t('viewer.play')}
        </button>
        <button
          type="button"
          disabled={simMode !== 'running'}
          onClick={simPause}
          title={t('toolbar.simPause')}
          className={`rounded border px-2 py-1 ${
            simMode !== 'running'
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          ⏸ {t('viewer.pause')}
        </button>
        <button
          type="button"
          disabled={simMode === 'stopped'}
          onClick={simStop}
          title={t('toolbar.simStop')}
          className={`rounded border px-2 py-1 ${
            simMode === 'stopped'
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
          }`}
        >
          ■ {t('viewer.stop')}
        </button>
        <button
          type="button"
          onClick={() => simStepOnce()}
          title={t('toolbar.simStep')}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
        >
          ⏭ {t('viewer.step')}
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-300" />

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
