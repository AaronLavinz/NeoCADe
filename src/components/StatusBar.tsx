import { useTranslation } from '../i18n/useTranslation';
import { useDocumentStore } from '../store/documentStore';
import { useUiStore } from '../store/uiStore';

export function StatusBar() {
  const { t } = useTranslation();
  const cursorGrid = useUiStore((s) => s.cursorGrid);
  const zoom = useUiStore((s) => s.camera.zoom);
  const selectedCount = useUiStore((s) => s.selectedIds.length);
  const viewerMode = useUiStore((s) => s.viewerMode);
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);

  const zoomPercent = Math.round(zoom * 100);
  const formatLabel = sheet ? t(`sheet.formats.${sheet.sheetFormat}`) : '';

  return (
    <footer className="flex h-6 items-center justify-between border-t border-slate-300 bg-slate-100 px-2 text-[11px] text-slate-700 select-none">
      <div className="flex items-center gap-3 font-mono">
        <span className="min-w-24">
          {t('statusBar.coords', { x: cursorGrid.x, y: cursorGrid.y })}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="min-w-20">
          {t('statusBar.zoom', { zoom: zoomPercent })}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span>{t('statusBar.selection', { count: selectedCount })}</span>
        <span className="hidden h-3.5 w-px bg-slate-300 md:inline-block" />
        <span className="hidden text-slate-500 md:inline">
          {t('statusBar.panHint')}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden rounded bg-slate-200 px-1.5 py-0.2 text-[10px] font-medium text-slate-700 sm:inline">
          {formatLabel}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="font-medium text-emerald-700">
          {t('statusBar.diagnosticOk')}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="font-medium text-slate-800">
          {viewerMode ? t('statusBar.modeViewer') : t('statusBar.modeEdit')}
        </span>
        <span className="h-3.5 w-px bg-slate-300" />
        <span className="rounded bg-slate-200 px-1.5 font-mono text-[10px] font-semibold text-slate-700">
          {t('statusBar.simStop')}
        </span>
      </div>
    </footer>
  );
}
