import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  KeyboardShortcutsModal,
  SHORTCUT_SECTIONS,
} from '../../src/components/modals/KeyboardShortcutsModal';
import { NavigationModeSelector } from '../../src/components/NavigationModeSelector';
import { LandingApp } from '../../src/landing/LandingApp';
import { SHORTCUT_SECTIONS as SHARED_SHORTCUT_SECTIONS } from '../../src/i18n/shortcuts';
import {
  loadInitialLocale,
  translate,
  type Locale,
  type TranslationKey,
} from '../../src/i18n';
import { useUiStore } from '../../src/store/uiStore';

describe('KeyboardShortcutsModal state & i18n coverage', () => {
  beforeEach(() => {
    useUiStore.setState({
      shortcutsModalOpen: false,
      aboutModalOpen: false,
      navigationMode: 'modern',
      locale: 'es',
    });
  });

  it('opens and closes shortcutsModalOpen in uiStore', () => {
    expect(useUiStore.getState().shortcutsModalOpen).toBe(false);

    useUiStore.getState().setShortcutsModalOpen(true);
    expect(useUiStore.getState().shortcutsModalOpen).toBe(true);

    useUiStore.getState().setShortcutsModalOpen(false);
    expect(useUiStore.getState().shortcutsModalOpen).toBe(false);
  });

  it('resolves every shortcut section, label, and key token in both ES and EN', () => {
    const locales: readonly Locale[] = ['es', 'en'];
    const sectionIds = new Set<string>();
    const itemIds = new Set<string>();

    expect(SHORTCUT_SECTIONS.length).toBeGreaterThanOrEqual(6);

    for (const section of SHORTCUT_SECTIONS) {
      expect(sectionIds.has(section.id)).toBe(false);
      sectionIds.add(section.id);
      expect(section.items.length).toBeGreaterThan(0);

      for (const locale of locales) {
        const title = translate(locale, section.titleKey);
        expect(title).not.toBe(section.titleKey);
        expect(title.trim().length).toBeGreaterThan(0);
      }

      for (const item of section.items) {
        expect(itemIds.has(item.id)).toBe(false);
        itemIds.add(item.id);
        expect(item.chords.length).toBeGreaterThan(0);

        for (const locale of locales) {
          const label = translate(locale, item.labelKey);
          expect(label).not.toBe(item.labelKey);
          expect(label.trim().length).toBeGreaterThan(0);
        }

        for (const chord of item.chords) {
          expect(chord.length).toBeGreaterThan(0);
          for (const token of chord) {
            if ('literal' in token) {
              expect(token.literal.trim().length).toBeGreaterThan(0);
            } else {
              for (const locale of locales) {
                const resolved = translate(locale, token.i18nKey);
                expect(resolved).not.toBe(token.i18nKey);
                expect(resolved.trim().length).toBeGreaterThan(0);
              }
            }
          }
        }
      }
    }
  });

  it('uses only Ctrl+Y for redo and omits the removed right-click wire shortcut explanation', () => {
    const allItems = SHORTCUT_SECTIONS.flatMap((section) => section.items);
    const redoItem = allItems.find((item) => item.id === 'redo');

    expect(redoItem).toBeDefined();
    expect(redoItem?.chords).toEqual([[{ literal: 'Ctrl' }, { literal: 'Y' }]]);
    expect(allItems.some((item) => item.id === 'cancelWireRightClick')).toBe(false);
  });

  it('shares the exact same shortcut definitions between app modal and landing page with ES/EN landing copy', () => {
    expect(SHORTCUT_SECTIONS).toBe(SHARED_SHORTCUT_SECTIONS);
    const locales: readonly Locale[] = ['es', 'en'];
    const landingKeys: readonly TranslationKey[] = [
      'landing.nav.shortcuts',
      'landing.shortcuts.eyebrow',
      'landing.shortcuts.title',
      'landing.shortcuts.subtitle',
    ];
    for (const locale of locales) {
      for (const k of landingKeys) {
        const value = translate(locale, k);
        expect(value).not.toBe(k);
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('renders the modern/classic navigation selector and reflects navigationMode state', () => {
    const initialLocale = loadInitialLocale();
    const selectorHtml = renderToStaticMarkup(createElement(NavigationModeSelector));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navigationTitle'));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navModern'));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navClassic'));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navModernRec'));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navClassicRec'));
    expect(selectorHtml).toContain(translate(initialLocale, 'modals.about.navModernHint'));
    expect(selectorHtml).toContain('aria-pressed="true"');
    expect(selectorHtml).toContain('aria-pressed="false"');

    // KeyboardShortcutsModal stays closed when shortcutsModalOpen is false
    expect(renderToStaticMarkup(createElement(KeyboardShortcutsModal))).toBe('');
  });

  it('renders the shortcuts section and nav link on the landing page with all shortcut sections', () => {
    const initialLocale = loadInitialLocale();
    const landingHtml = renderToStaticMarkup(createElement(LandingApp));
    expect(landingHtml).toContain('href="#shortcuts"');
    expect(landingHtml).toContain('id="shortcuts"');
    expect(landingHtml).toContain(translate(initialLocale, 'landing.nav.shortcuts'));
    expect(landingHtml).toContain(translate(initialLocale, 'landing.shortcuts.title'));
    expect(landingHtml).toContain(translate(initialLocale, 'landing.editing.navModern.title'));
    expect(landingHtml).toContain(translate(initialLocale, 'landing.editing.navModern.badge'));
    expect(landingHtml).toContain(translate(initialLocale, 'landing.editing.navClassic.title'));
    expect(landingHtml).toContain(translate(initialLocale, 'landing.editing.navClassic.badge'));
    expect(landingHtml).toContain(translate(initialLocale, 'modals.shortcuts.macHint'));
    for (const section of SHARED_SHORTCUT_SECTIONS) {
      const expectedTitle = translate(initialLocale, section.titleKey).replaceAll('&', '&amp;');
      expect(landingHtml).toContain(expectedTitle);
    }
  });
});
