/** Number and size formatting shared by the pages (pure; locale-aware). */
import type { Locale } from '../i18n/index.ts';

export function kb(bytes: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1024);
}

export function int(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(n);
}

export function pct(n: number, locale: Locale): string {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n)} %`;
}

export function metres(n: number, locale: Locale): string {
  return n < 1
    ? `${new Intl.NumberFormat(locale).format(Math.round(n * 100))} cm`
    : `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} m`;
}

/** Width × depth × height from a Y-up glTF size. */
export function dims(s: { x: number; y: number; z: number }, locale: Locale): string {
  return [s.x, s.z, s.y].map((v) => metres(v, locale)).join(' × ');
}

/** Value for the `real-size` attribute of <xr-asset-viewer>. */
export function realSizeAttr(s: { x: number; y: number; z: number }): string {
  return `${String(s.x)} ${String(s.y)} ${String(s.z)}`;
}
