import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';
import type { SheetFormat, TitleBlock } from '../../model/types';

export function TitleBlockModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.titleBlockModalOpen);
  const setOpen = useUiStore((s) => s.setTitleBlockModalOpen);
  const sheet = useDocumentStore((s) => s.document.sheets[s.activeSheetIndex] ?? s.document.sheets[0]);
  const updateTitleBlock = useDocumentStore((s) => s.updateTitleBlock);
  const setSheetFormat = useDocumentStore((s) => s.setSheetFormat);

  const [form, setForm] = useState<TitleBlock>(() => ({
    drawnBy: sheet?.titleBlock.drawnBy ?? '',
    checkedBy: sheet?.titleBlock.checkedBy ?? '',
    date: sheet?.titleBlock.date ?? '',
    firm: sheet?.titleBlock.firm ?? '',
    entity: sheet?.titleBlock.entity ?? '',
    title: sheet?.titleBlock.title ?? '',
    fileName: sheet?.titleBlock.fileName ?? '',
    sheetNumber: sheet?.titleBlock.sheetNumber ?? '1 de 1',
  }));
  const [format, setFormat] = useState<SheetFormat>(sheet?.sheetFormat ?? 'A4_LANDSCAPE');

  useEffect(() => {
    if (isOpen && sheet) {
      setForm({ ...sheet.titleBlock });
      setFormat(sheet.sheetFormat);
    }
  }, [isOpen, sheet]);

  if (!isOpen || !sheet) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateTitleBlock(form);
    if (format !== sheet.sheetFormat) {
      setSheetFormat(format);
    }
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-md border border-slate-300 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-800 px-4 py-2.5 text-white">
          <h2 className="text-sm font-semibold">{t('modals.titleBlock.heading')}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 text-sm hover:bg-emerald-700"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 text-xs">
          <label className="col-span-2 flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.title')}</span>
            <input
              type="text"
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="col-span-2 flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.entity')}</span>
            <input
              type="text"
              maxLength={120}
              value={form.entity}
              onChange={(e) => setForm((f) => ({ ...f, entity: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.drawnBy')}</span>
            <input
              type="text"
              maxLength={80}
              value={form.drawnBy}
              onChange={(e) => setForm((f) => ({ ...f, drawnBy: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.checkedBy')}</span>
            <input
              type="text"
              maxLength={80}
              value={form.checkedBy}
              onChange={(e) => setForm((f) => ({ ...f, checkedBy: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.date')}</span>
            <input
              type="text"
              maxLength={32}
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 font-mono focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.firm')}</span>
            <input
              type="text"
              maxLength={80}
              value={form.firm}
              onChange={(e) => setForm((f) => ({ ...f, firm: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.fileName')}</span>
            <input
              type="text"
              maxLength={120}
              value={form.fileName}
              onChange={(e) => setForm((f) => ({ ...f, fileName: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 font-mono focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.sheetNumber')}</span>
            <input
              type="text"
              maxLength={24}
              value={form.sheetNumber}
              onChange={(e) => setForm((f) => ({ ...f, sheetNumber: e.target.value }))}
              className="rounded border border-slate-300 px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="col-span-2 flex flex-col gap-1">
            <span className="font-medium text-slate-700">{t('modals.titleBlock.sheetFormat')}</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as SheetFormat)}
              className="rounded border border-slate-300 bg-white px-2 py-1.5 focus:border-emerald-600 focus:outline-none"
            >
              <option value="A4_LANDSCAPE">{t('sheet.formats.A4_LANDSCAPE')}</option>
              <option value="A4_PORTRAIT">{t('sheet.formats.A4_PORTRAIT')}</option>
              <option value="A3_LANDSCAPE">{t('sheet.formats.A3_LANDSCAPE')}</option>
            </select>
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            {t('modals.titleBlock.cancel')}
          </button>
          <button
            type="submit"
            className="rounded bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
          >
            {t('modals.titleBlock.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
