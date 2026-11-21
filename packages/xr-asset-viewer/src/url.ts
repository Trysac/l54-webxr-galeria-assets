/**
 * URL allow-list for the element's attributes and catalog entries (security review SR-4): Lit
 * does not sanitise URL schemes, so `usdz="javascript:…"` would become a live link on a host page
 * with a lax CSP. Only http(s), blob and relative URLs pass; anything else becomes ''.
 */
export function safeUrl(value: string | null | undefined, base = 'http://x.invalid/'): string {
  const v = (value ?? '').trim();
  if (!v) return '';
  try {
    const u = new URL(v, base);
    return ['http:', 'https:', 'blob:'].includes(u.protocol) ? v : '';
  } catch {
    return '';
  }
}

export interface CatalogItem {
  src: string;
  label: string;
}

/** Validates a room catalog: an array of `{src, label}` strings with safe URLs. */
export function parseCatalog(raw: unknown, base: string): CatalogItem[] {
  if (!Array.isArray(raw)) throw new Error('catalog is not an array');
  return raw.map((r, i) => {
    const o = r as Record<string, unknown> | null;
    const src = typeof o?.src === 'string' ? safeUrl(o.src, base) : '';
    const label = typeof o?.label === 'string' ? o.label : '';
    if (!src) throw new Error(`catalog entry ${String(i)} has no safe src`);
    return { src: new URL(src, base).toString(), label };
  });
}
