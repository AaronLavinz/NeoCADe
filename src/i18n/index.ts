import es from './es.json';
import en from './en.json';

export type Locale = 'es' | 'en';

export const LOCALE_STORAGE_KEY = 'neocade.locale';

export function loadInitialLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored === 'es' || stored === 'en') {
        return stored;
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
      const lang = navigator.language.toLowerCase();
      if (lang.startsWith('en')) {
        return 'en';
      }
    }
  } catch {
    // Ignore storage or navigator access errors
  }
  return 'es';
}

export function persistLocale(locale: Locale): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore storage access errors
  }
}

export type Dictionary = typeof es;

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = {
  es,
  en,
};

type NestedKeyOf<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${K}.${NestedKeyOf<T[K]>}`
        : K;
    }[keyof T & string]
  : never;

export type TranslationKey = NestedKeyOf<Dictionary>;

function resolvePath(dict: Dictionary, key: string): string {
  const parts = key.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (current !== null && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === 'string' ? current : key;
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Readonly<Record<string, string | number>>
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES.es;
  let value = resolvePath(dict, key);
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      value = value.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }
  return value;
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
