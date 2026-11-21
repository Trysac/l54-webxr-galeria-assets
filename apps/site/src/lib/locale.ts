import type { Locale } from '../i18n/index.ts';

/** Remembered choice wins; otherwise the first browser language that is Spanish or English. */
export function chooseLocale(saved: string | null, languages: readonly string[]): Locale {
  if (saved === 'es' || saved === 'en') return saved;
  for (const l of languages) {
    const p = l.toLowerCase().slice(0, 2);
    if (p === 'es' || p === 'en') return p;
  }
  return 'en';
}
