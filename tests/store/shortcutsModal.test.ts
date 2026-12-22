import { beforeEach, describe, expect, it } from 'vitest';
import { SHORTCUT_SECTIONS } from '../../src/components/modals/KeyboardShortcutsModal';
import { translate, type Locale } from '../../src/i18n';
import { useUiStore } from '../../src/store/uiStore';

describe('KeyboardShortcutsModal state & i18n coverage', () => {
  beforeEach(() => {
    useUiStore.setState({ shortcutsModalOpen: false });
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
});
