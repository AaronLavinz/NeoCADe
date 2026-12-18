import { useEffect, useRef, useState } from 'react';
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

  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    setCopied(false);
    setError(null);
    void encodeCircuitToUrl(document)
      .then((generated) => {
        if (!cancelled) {
          setUrl(generated);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setUrl('');
          setError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, document]);

  if (!isOpen) {
    return null;
  }

  const handleCopy = async () => {
    if (!url) {
      return;
    }
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
      try {
        ok = window.document.execCommand('copy');
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      showToast(t('notifications.urlCopied'), 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold text-white">
            {t('modals.shareUrl.heading')}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-1.5 py-0.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-zinc-700">
          <p className="text-zinc-600">{t('modals.shareUrl.description')}</p>

          <div>
            <label className="mb-1 block font-medium text-zinc-800">
              {t('modals.shareUrl.urlLabel')}
            </label>
            <textarea
              ref={textareaRef}
              readOnly
              value={url}
              rows={4}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded border border-zinc-300 bg-zinc-50 p-2 font-mono text-[11px] text-zinc-800 focus:border-amber-600 focus:outline-none"
            />
            {error ? (
              <div className="mt-1 text-[11px] font-medium text-rose-700">{error}</div>
            ) : (
              <div className="mt-1 text-[11px] text-zinc-500">
                {t('modals.shareUrl.sizeInfo', { chars: url.length })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-2.5">
          <a
            href={url || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            {t('modals.shareUrl.openTab')}
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!url}
              onClick={() => {
                void handleCopy();
              }}
              className="rounded bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {copied ? t('modals.shareUrl.copied') : t('modals.shareUrl.copy')}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
            >
              {t('modals.shareUrl.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
