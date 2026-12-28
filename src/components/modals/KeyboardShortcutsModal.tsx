import { Fragment, useEffect } from 'react';
import {
  SHORTCUT_SECTIONS,
  type ShortcutItemDef,
  type ShortcutKeyToken,
  type ShortcutSectionDef,
} from '../../i18n/shortcuts';
import { useTranslation } from '../../i18n/useTranslation';
import { useUiStore } from '../../store/uiStore';
import { NavigationModeSelector } from '../NavigationModeSelector';

export {
  SHORTCUT_SECTIONS,
  type ShortcutItemDef,
  type ShortcutKeyToken,
  type ShortcutSectionDef,
};

export function KeyboardShortcutsModal() {
  const { t } = useTranslation();
  const isOpen = useUiStore((s) => s.shortcutsModalOpen);
  const setOpen = useUiStore((s) => s.setShortcutsModalOpen);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        e.key === 'F1' ||
        (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey)
      ) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="neocade-shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-zinc-300 bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b-2 border-amber-600/80 bg-zinc-900 px-4 py-2.5 text-zinc-100">
          <div>
            <h2
              id="neocade-shortcuts-modal-title"
              className="text-sm font-semibold text-white"
            >
              {t('modals.shortcuts.heading')}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {t('modals.shortcuts.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t('modals.shortcuts.close')}
            className="rounded px-1.5 py-0.5 text-sm text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
          <NavigationModeSelector />
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2">
          {SHORTCUT_SECTIONS.map((section) => (
            <section
              key={section.id}
              className="rounded border border-zinc-200 bg-zinc-50/70 p-3"
            >
              <h3 className="mb-2 border-b border-zinc-200 pb-1 text-xs font-semibold text-zinc-900">
                {t(section.titleKey)}
              </h3>
              <ul className="space-y-1.5">
                {section.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-[11px]"
                  >
                    <span className="text-zinc-700">{t(item.labelKey)}</span>
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                      {item.chords.map((chord, chordIdx) => (
                        <Fragment key={`${item.id}-${chordIdx}`}>
                          {chordIdx > 0 && (
                            <span className="text-[10px] text-zinc-400">/</span>
                          )}
                          <span className="inline-flex items-center gap-0.5">
                            {chord.map((token, tokenIdx) => (
                              <Fragment key={`${item.id}-${chordIdx}-${tokenIdx}`}>
                                {tokenIdx > 0 && (
                                  <span className="text-[10px] text-zinc-400">+</span>
                                )}
                                <kbd className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-800 shadow-[0_1px_0_rgba(0,0,0,0.08)]">
                                  {'literal' in token ? token.literal : t(token.i18nKey)}
                                </kbd>
                              </Fragment>
                            ))}
                          </span>
                        </Fragment>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2 text-xs">
          <span className="text-[11px] text-zinc-500">
            {t('modals.shortcuts.macHint')}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded bg-zinc-900 px-3 py-1.5 font-medium text-white transition-colors hover:bg-zinc-800"
          >
            {t('modals.shortcuts.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
