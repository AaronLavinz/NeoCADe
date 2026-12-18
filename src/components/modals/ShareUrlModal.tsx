import { useEffect, useState } from 'react';
import { encodeCircuitToUrl } from '../../io/urlCodec';
import { useTranslation } from '../../i18n/useTranslation';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';

export function ShareUrlModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.shareModalOpen);
  const setOpen = useUiStore((s) => s.setShareModalOpen);
  const showToast = useUiStore((s) => s.showToast);
  const document = useDocumentStore((s) => s.document);

  const [viewerLink, setViewerLink] = useState(true);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    setCopied(false);
    void encodeCircuitToUrl(document, { viewerMode: viewerLink }).then((generated) => {
      if (!cancelled) {
        setUrl(generated);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, document, viewerLink]);

  if (!isOpen) {
    return null;
  }

  const handleCopy = async () => {
    if (!url) {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(t('notifications.urlCopied'), 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select textarea
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-xl rounded-md border border-slate-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            {t('modals.shareUrl.heading')}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-slate-700">
          <p className="text-slate-600">{t('modals.shareUrl.description')}</p>

          <div>
            <div className="mb-1.5 font-medium text-slate-800">
              {t('modals.shareUrl.modeLabel')}
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="shareMode"
                  checked={viewerLink}
                  onChange={() => setViewerLink(true)}
                  className="accent-emerald-700"
                />
                <span>{t('modals.shareUrl.modeViewer')}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="shareMode"
                  checked={!viewerLink}
                  onChange={() => setViewerLink(false)}
                  className="accent-emerald-700"
                />
                <span>{t('modals.shareUrl.modeEditor')}</span>
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-800">
              {t('modals.shareUrl.urlLabel')}
            </label>
            <textarea
              readOnly
              value={url}
              rows={4}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded border border-slate-300 bg-slate-50 p-2 font-mono text-[11px] text-slate-800 focus:border-emerald-600 focus:outline-none"
            />
            <div className="mt-1 text-[11px] text-slate-500">
              {t('modals.shareUrl.sizeInfo', { chars: url.length })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5">
          <a
            href={url || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {t('modals.shareUrl.openTab')}
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className="rounded bg-emerald-700 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-800"
            >
              {copied ? t('modals.shareUrl.copied') : t('modals.shareUrl.copy')}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {t('modals.shareUrl.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
