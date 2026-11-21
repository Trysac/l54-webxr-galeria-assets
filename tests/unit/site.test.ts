import { describe, expect, it } from 'vitest';
import { DICT, isLocale, t } from '../../apps/site/src/i18n/index.ts';
import { chooseLocale } from '../../apps/site/src/lib/locale.ts';
import { dims, int, kb, metres, pct, realSizeAttr } from '../../apps/site/src/lib/format.ts';
import { safeJsonLd } from '../../apps/site/src/lib/jsonld.ts';

describe('site dictionaries', () => {
  it('EN and ES have the same keys, no empty value and the same placeholders', () => {
    expect(Object.keys(DICT.es).sort()).toEqual(Object.keys(DICT.en).sort());
    for (const k of Object.keys(DICT.en) as (keyof typeof DICT.en)[]) {
      expect(DICT.es[k].length).toBeGreaterThan(0);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(ph(DICT.es[k])).toEqual(ph(DICT.en[k]));
    }
  });
  it('interpolates and validates locales', () => {
    expect(t('en', 'home.all', { n: 12 })).toBe('All 12 assets');
    expect(t('es', 'home.all', { n: 12 })).toBe('Los 12 assets');
    expect(isLocale('es')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe('locale choice', () => {
  it('prefers the remembered choice, then browser languages, then English', () => {
    expect(chooseLocale('es', ['en-US'])).toBe('es');
    expect(chooseLocale(null, ['fr-FR', 'es-PE'])).toBe('es');
    expect(chooseLocale('xx', ['de'])).toBe('en');
    expect(chooseLocale(null, ['EN-gb'])).toBe('en');
  });
});

describe('formatting', () => {
  it('formats sizes and numbers per locale', () => {
    expect(kb(2048, 'en')).toBe('2');
    expect(kb(1536, 'es')).toBe('1,5');
    expect(int(15000, 'en')).toBe('15,000');
    expect(pct(64.94, 'es')).toBe('64,9 %');
    expect(metres(0.45, 'en')).toBe('45 cm');
    expect(metres(2, 'es')).toBe('2,00 m');
    expect(dims({ x: 1, y: 2, z: 0.5 }, 'en')).toBe('1.00 m × 50 cm × 2.00 m');
    expect(realSizeAttr({ x: 1, y: 2, z: 0.5 })).toBe('1 2 0.5');
  });
  it('JSON-LD cannot close its script element', () => {
    const s = safeJsonLd({ name: '</script><script>alert(1)</script>&' });
    expect(s).not.toContain('<');
    expect(JSON.parse(s)).toEqual({ name: '</script><script>alert(1)</script>&' });
  });
});
