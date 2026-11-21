import type { APIRoute } from 'astro';
import { loadAssets } from '../lib/assets.ts';
import { LOCALES } from '../i18n/index.ts';

export const PAGES = [
  '',
  'vr-room/',
  'component/',
  'about/',
  'licenses/',
  'privacy/',
  'accessibility/',
];

export const GET: APIRoute = ({ site }) => {
  const paths = [...PAGES, ...loadAssets().map((a) => `assets/${a.id}/`)];
  const urls = paths.flatMap((p) =>
    LOCALES.map((l) => `<url><loc>${new URL(`/${l}/${p}`, site).toString()}</loc></url>`),
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
};
