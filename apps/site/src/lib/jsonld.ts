/**
 * JSON for an inline <script type="application/ld+json">. JSON.stringify does not escape "<", so a
 * catalog name containing "</script>" would close the element (security review S1). Escaping
 * <, >, & and the JS line separators keeps the JSON identical once parsed.
 */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replaceAll(String.fromCharCode(0x2028), '\\u2028')
    .replaceAll(String.fromCharCode(0x2029), '\\u2029');
}
