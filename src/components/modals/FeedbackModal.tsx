import { useEffect, useMemo, useState } from 'react';
import {
  FEEDBACK_EMAIL,
  buildGitHubIssueUrl,
  buildMailtoUrl,
  formatDiagnosticReport,
  getAppVersion,
  getDiagnosticLogs,
  type FeedbackType,
} from '../../io/diagnostics';
import { encodeCircuitToUrl } from '../../io/urlCodec';
import { useTranslation } from '../../i18n/useTranslation';
import { useDocumentStore } from '../../store/documentStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useUiStore } from '../../store/uiStore';

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function FeedbackModal() {
  const { t, locale } = useTranslation();
  const isOpen = useUiStore((s) => s.feedbackModalOpen);
  const setOpen = useUiStore((s) => s.setFeedbackModalOpen);
  const showToast = useUiStore((s) => s.showToast);

  const documentState = useDocumentStore((s) => s.document);
  const simMode = useSimulationStore((s) => s.mode);

  const [type, setType] = useState<FeedbackType>('suggestion');
  const [message, setMessage] = useState('');
  const [includeCircuit, setIncludeCircuit] = useState(true);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [circuitUrl, setCircuitUrl] = useState<string | null>(null);
  const [circuitError, setCircuitError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'email' | 'diag' | null>(null);

  const diagnosticText = useMemo(() => {
    if (!isOpen) {
      return '';
    }
    let componentCount = 0;
    let wireCount = 0;
    let annotationCount = 0;
    for (const sheet of documentState.sheets) {
      componentCount += sheet.components.length;
      wireCount += sheet.wires.length;
      annotationCount += sheet.annotations.length;
    }
    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';

    return formatDiagnosticReport({
      appVersion: getAppVersion(),
      locale,
      userAgent,
      viewport,
      simulationMode: simMode,
      sheetCount: documentState.sheets.length,
      componentCount,
      wireCount,
      annotationCount,
      logs: getDiagnosticLogs(),
    });
  }, [isOpen, documentState, locale, simMode]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    setCircuitError(null);
    void encodeCircuitToUrl(documentState)
      .then((url) => {
        if (!cancelled) {
          setCircuitUrl(url);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCircuitUrl(null);
          setCircuitError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, documentState]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) {
    return null;
  }

  const urlParams = {
    type,
    message,
    includeDiagnostics,
    diagnosticText,
    includeCircuit,
    circuitUrl,
  };

  const mailtoUrl = buildMailtoUrl(urlParams);
  const githubIssueUrl = buildGitHubIssueUrl(urlParams);

  const handleCopyEmail = async () => {
    const ok = await copyTextToClipboard(FEEDBACK_EMAIL);
    if (ok) {
      setCopiedKey('email');
      showToast(t('modals.feedback.emailCopied'), 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === 'email' ? null : prev)), 1800);
    }
  };

  const handleCopyDiagnostics = async () => {
    const ok = await copyTextToClipboard(diagnosticText);
    if (ok) {
      setCopiedKey('diag');
      showToast(t('modals.feedback.diagCopied'), 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === 'diag' ? null : prev)), 1800);
    }
  };

  const types: readonly FeedbackType[] = ['suggestion', 'bug', 'question'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <h2 className="text-sm font-semibold">{t('modals.feedback.heading')}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('modals.feedback.close')}
            className="rounded px-1.5 text-sm text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-4 text-xs text-zinc-700">
          <p className="leading-relaxed text-zinc-600">{t('modals.feedback.description')}</p>

          {/* Direct email row */}
          <div className="flex items-center justify-between gap-2 rounded border border-zinc-200 bg-zinc-50 px-3 py-2">
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                {t('modals.feedback.directEmailLabel')}
              </span>
              <span className="font-mono text-xs font-medium text-zinc-900">{FEEDBACK_EMAIL}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="shrink-0 rounded border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 transition-colors hover:border-amber-600/60 hover:bg-amber-50 hover:text-zinc-900"
            >
              {copiedKey === 'email' ? t('modals.feedback.copied') : t('modals.feedback.copyEmail')}
            </button>
          </div>

          {/* Feedback type selector */}
          <div>
            <span className="mb-1.5 block font-semibold text-zinc-800">
              {t('modals.feedback.typeLabel')}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {types.map((item) => {
                const active = type === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setType(item)}
                    className={`rounded border px-2.5 py-1.5 font-medium transition-colors ${
                      active
                        ? 'border-amber-600 bg-amber-50 text-amber-900'
                        : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {t(`modals.feedback.types.${item}`)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message textarea */}
          <div>
            <label htmlFor="neocade-feedback-message" className="mb-1 block font-semibold text-zinc-800">
              {t('modals.feedback.messageLabel')}
            </label>
            <textarea
              id="neocade-feedback-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('modals.feedback.messagePlaceholder')}
              className="w-full resize-y rounded border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600/30"
            />
          </div>

          {/* Opt-out attachment checkboxes (both checked by default) */}
          <div className="space-y-2 rounded border border-zinc-200 bg-zinc-50 p-3">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={includeCircuit}
                onChange={(e) => setIncludeCircuit(e.target.checked)}
                className="mt-0.5 accent-amber-600"
              />
              <span className="leading-snug">
                <span className="block font-medium text-zinc-800">
                  {t('modals.feedback.includeCircuit')}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {circuitError
                    ? t('modals.feedback.circuitError', { error: circuitError })
                    : t('modals.feedback.includeCircuitHint')}
                </span>
              </span>
            </label>

            <div className="border-t border-zinc-200 pt-2">
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={includeDiagnostics}
                  onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                  className="mt-0.5 accent-amber-600"
                />
                <span className="leading-snug">
                  <span className="block font-medium text-zinc-800">
                    {t('modals.feedback.includeDiagnostics')}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {t('modals.feedback.includeDiagnosticsHint')}
                  </span>
                </span>
              </label>

              <div className="mt-2 flex items-center gap-2 pl-5">
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="text-[11px] font-medium text-amber-700 underline-offset-2 hover:underline"
                >
                  {showPreview
                    ? t('modals.feedback.hidePreview')
                    : t('modals.feedback.showPreview')}
                </button>
                <span className="text-zinc-300">·</span>
                <button
                  type="button"
                  onClick={() => void handleCopyDiagnostics()}
                  className="text-[11px] font-medium text-zinc-700 underline-offset-2 hover:text-zinc-900 hover:underline"
                >
                  {copiedKey === 'diag'
                    ? t('modals.feedback.copied')
                    : t('modals.feedback.copyDiagnostics')}
                </button>
              </div>

              {showPreview && (
                <pre className="mt-2 max-h-36 overflow-auto rounded border border-zinc-200 bg-white p-2 font-mono text-[10px] leading-relaxed text-zinc-700">
                  {diagnosticText}
                </pre>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={mailtoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded bg-amber-600 px-3 py-1.5 font-medium text-white transition-colors hover:bg-amber-700"
            >
              {t('modals.feedback.sendEmail')}
            </a>
            <a
              href={githubIssueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded border border-zinc-300 bg-white px-3 py-1.5 font-medium text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-100"
            >
              {t('modals.feedback.openGithubIssue')}
            </a>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.feedback.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
