import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import {
  getPwaInstallSnapshot,
  promptPwaInstall,
  subscribePwaInstall,
} from '../io/pwa';
import { useUiStore } from '../store/uiStore';

export function InstallAppButton() {
  const { t } = useTranslation();
  const showToast = useUiStore((s) => s.showToast);
  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallSnapshot
  );

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (snapshot.isStandalone) {
    return null;
  }

  const handlePwaInstall = async () => {
    const outcome = await promptPwaInstall();
    if (outcome === 'accepted') {
      setOpen(false);
      showToast(t('pwa.installedToast'), 'success');
    } else if (outcome === 'dismissed') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={t('pwa.installTooltip')}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1 rounded border border-amber-600/75 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-700 transition-colors hover:border-amber-600 hover:bg-amber-50 hover:text-amber-800"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M8 2.25v7.25m0 0L5.25 6.75M8 9.5l2.75-2.75M3 11.75v1.5h10v-1.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{t('pwa.installButton')}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-64 rounded border border-zinc-300 bg-white p-2 shadow-lg"
        >
          <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
            {t('pwa.menuTitle')}
          </div>

          <button
            type="button"
            role="menuitem"
            disabled={!snapshot.canInstall}
            onClick={() => {
              void handlePwaInstall();
            }}
            className={`flex w-full items-start gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
              snapshot.canInstall
                ? 'border-amber-600/50 bg-amber-50/40 text-zinc-900 hover:border-amber-600 hover:bg-amber-50'
                : 'cursor-default border-zinc-200 bg-zinc-50 text-zinc-500'
            }`}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className={`mt-0.5 shrink-0 ${
                snapshot.canInstall ? 'text-amber-600' : 'text-zinc-400'
              }`}
            >
              <rect
                x="2"
                y="2.5"
                width="12"
                height="9"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.4"
              />
              <path
                d="M5.5 13.5h5M8 11.5v2"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold leading-tight text-zinc-800">
                {t('pwa.pwaOptionTitle')}
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                {snapshot.isInstalled
                  ? t('pwa.alreadyInstalled')
                  : snapshot.canInstall
                    ? t('pwa.pwaOptionSubtitle')
                    : t('pwa.manualHint')}
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
