import { useCallback } from 'react';
import { translate, type TranslationKey } from './index';
import { useUiStore } from '../store/uiStore';

export function useTranslation() {
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);

  const t = useCallback(
    (key: TranslationKey, params?: Readonly<Record<string, string | number>>) =>
      translate(locale, key, params),
    [locale]
  );

  return { t, locale, setLocale };
}
