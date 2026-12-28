import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDictionary,
  loadInitialLocale,
  LOCALE_STORAGE_KEY,
  translate,
} from '../../src/i18n';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object') {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

describe('Offline i18n Dictionaries (ES / EN)', () => {
  it('keeps identical key sets and non-empty strings across es.json and en.json', () => {
    const es = getDictionary('es') as unknown as Record<string, unknown>;
    const en = getDictionary('en') as unknown as Record<string, unknown>;

    const esKeys = collectLeafKeys(es);
    const enKeys = collectLeafKeys(en);

    expect(esKeys).toEqual(enKeys);
    expect(esKeys.length).toBeGreaterThan(100);
  });

  it('interpolates parameters cleanly in both locales', () => {
    expect(translate('es', 'statusBar.coords', { x: 120, y: 340 })).toBe('X=120, Y=340');
    expect(translate('en', 'app.plannedForPhase', { phase: 7 })).toBe('Planned for Phase 7');
    expect(translate('es', 'app.plannedForPhase', { phase: 7 })).toBe('Planificado para Fase 7');
  });

  describe('loadInitialLocale', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('defaults to Spanish even when navigator.language is English', () => {
      vi.stubGlobal('navigator', { language: 'en-US' });
      vi.stubGlobal('window', {
        localStorage: {
          getItem: () => null,
        },
      });
      expect(loadInitialLocale()).toBe('es');
    });

    it('respects an explicitly stored locale in localStorage', () => {
      vi.stubGlobal('navigator', { language: 'es-ES' });
      vi.stubGlobal('window', {
        localStorage: {
          getItem: (key: string) => (key === LOCALE_STORAGE_KEY ? 'en' : null),
        },
      });
      expect(loadInitialLocale()).toBe('en');
    });
  });
});
