/**
 * Post-build gate over dist/ (common sheet §6 and §8; reused from L55, ADR 0005):
 *  - HTML validity (html-validate, 0 errors) and no inline style attributes
 *  - CSP: every inline <script>/<style> hashed in the page's meta CSP; scripts only from 'self'
 *  - external links carry rel="noopener noreferrer"; internal links resolve to a file in dist/
 *  - weight budgets: HTML+CSS < 50 KB gz per page; JS < 30 KB gz on pages without an island; case 3
 *    (L55's storefront) keeps L55's own limits: < 25 KB on the cart, < 120 KB on other island pages
 * Writes .cache/dist-report.json (weights per page type) and .cache/external-links.txt.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { HtmlValidate, FileSystemConfigLoader } from 'html-validate';

const dist = resolve(process.argv[2] ?? 'dist');
if (!existsSync(dist)) {
  console.error('check-dist: dist/ missing, run pnpm build');
  process.exit(1);
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(dist);
// The aged "before" sites fail on purpose (ADR 0001). Case 3 (L55's build) is gated here too
// (review A10), except L55's CMS under admin/, which is not part of the redesign.
const htmlFiles = files.filter(
  (f) =>
    f.endsWith('.html') && !f.includes(`${sep}admin${sep}`) && !f.includes(`${sep}antes${sep}`),
);
const problems: string[] = [];
const external = new Set<string>();
const gz = (buf: Buffer | string) => gzipSync(buf).length;
const kb = (n: number) => Math.round((n / 1024) * 10) / 10;

const validator = new HtmlValidate(new FileSystemConfigLoader());

function resolveUrl(fromFile: string, href: string): string | null {
  const clean = href.split('#')[0]?.split('?')[0] ?? '';
  if (!clean) return null;
  const abs = clean.startsWith('/') ? join(dist, clean) : join(dirname(fromFile), clean);
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  if (existsSync(join(abs, 'index.html'))) return join(abs, 'index.html');
  return abs;
}

function jsGraph(entries: string[], fromFile: string): Set<string> {
  const seen = new Set<string>();
  const queue = entries.map((e) => resolveUrl(fromFile, e)).filter((x): x is string => Boolean(x));
  while (queue.length) {
    const f = queue.pop() as string;
    if (seen.has(f) || !existsSync(f)) continue;
    seen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+\.js)["']/g)) {
      const dep = resolveUrl(f, m[1] ?? '');
      if (dep) queue.push(dep);
    }
  }
  return seen;
}

const report: Record<string, { html_gz: number; css_gz: number; js_gz: number; total_gz: number }> =
  {};
for (const file of htmlFiles) {
  const rel = relative(dist, file).split(sep).join('/');
  const html = readFileSync(file, 'utf8');

  // Astro emits this one framework style tag next to the first island; it is CSP-hashed and harmless in <body>.
  const res = await validator.validateString(
    html.replace('<style>astro-island,astro-slot,astro-static-slot{display:contents}</style>', ''),
    file,
  );
  if (!res.valid)
    for (const r of res.results)
      for (const m of r.messages)
        problems.push(`${rel}:${String(m.line)} html-validate ${m.ruleId}: ${m.message}`);
  if (/\sstyle\s*=/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')))
    problems.push(`${rel}: inline style attribute`);

  const cspMeta =
    /<meta http-equiv="content-security-policy" content="([^"]+)"/i.exec(html)?.[1] ?? '';
  if (!cspMeta) problems.push(`${rel}: missing CSP meta`);
  if (/unsafe-inline|unsafe-eval/.test(cspMeta)) problems.push(`${rel}: CSP allows unsafe-*`);
  // eslint-disable-next-line security/detect-unsafe-regex -- input is our own build output, not user data
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] ?? '';
    const body = m[2] ?? '';
    const src = /\ssrc="([^"]+)"/.exec(attrs)?.[1];
    if (src) {
      if (src.startsWith('http:') || src.startsWith('https:') || src.startsWith('//'))
        problems.push(`${rel}: external script ${src}`);
      continue;
    }
    if (/type="application\/(ld\+)?json"/.test(attrs)) {
      if (/<\/|<!--/i.test(body))
        problems.push(`${rel}: unescaped markup inside a JSON script block`);
      continue;
    }
    if (body.trim() === '') continue;
    const hash = createHash('sha256').update(body).digest('base64');
    if (!cspMeta.includes(`sha256-${hash}`))
      problems.push(`${rel}: inline script not covered by CSP hash`);
  }
  // eslint-disable-next-line security/detect-unsafe-regex -- input is our own build output, not user data
  for (const m of html.matchAll(/<style(\s[^>]*)?>([\s\S]*?)<\/style>/g)) {
    const hash = createHash('sha256')
      .update(m[2] ?? '')
      .digest('base64');
    if (!cspMeta.includes(`sha256-${hash}`))
      problems.push(`${rel}: inline style not covered by CSP hash`);
  }

  for (const m of html.matchAll(/<a\s([^>]*?)href="([^"]+)"([^>]*)>/g)) {
    const href = m[2] ?? '';
    const attrs = `${m[1] ?? ''} ${m[3] ?? ''}`;
    if (/^https?:\/\//.test(href)) {
      external.add(href);
      if (
        !/rel="[^"]*noopener[^"]*noreferrer|rel="[^"]*noreferrer[^"]*noopener/.test(attrs) &&
        !href.includes('example.com')
      )
        problems.push(`${rel}: external link without rel="noopener noreferrer": ${href}`);
      continue;
    }
    if (/^(mailto:|tel:|#|data:|blob:)/.test(href)) continue;
    const target = resolveUrl(file, href);
    if (!target || !existsSync(target)) problems.push(`${rel}: broken internal link ${href}`);
  }
  if (
    /target="_blank"/.test(html) &&
    !/target="_blank"[^>]*rel="noopener noreferrer"|rel="noopener noreferrer"[^>]*target="_blank"/.test(
      html,
    )
  )
    problems.push(`${rel}: target=_blank without noopener`);

  const cssFiles = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)]
    .map((m) => resolveUrl(file, m[1] ?? ''))
    .filter((x): x is string => Boolean(x) && existsSync(x as string));
  const cssGz = cssFiles.reduce((n, f) => n + gz(readFileSync(f)), 0);
  const entries = [
    ...[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1] ?? ''),
    ...[...html.matchAll(/(?:component|renderer)-url="([^"]+)"/g)].map((m) => m[1] ?? ''),
  ];
  const jsGz = [...jsGraph(entries, file)].reduce((n, f) => n + gz(readFileSync(f)), 0);
  const htmlGz = gz(html);
  const type =
    rel
      .replace(/^demos\/[^/]+\/despues\/(es|en)\//, '')
      .replace(/\/[^/]+\/index\.html$/, '/:slug')
      .replace(/index\.html$/, '') || 'root';
  report[rel] = {
    html_gz: kb(htmlGz),
    css_gz: kb(cssGz),
    js_gz: kb(jsGz),
    total_gz: kb(htmlGz + cssGz + jsGz),
  };
  if (htmlGz + cssGz > 50 * 1024)
    problems.push(`${rel}: HTML+CSS ${String(kb(htmlGz + cssGz))} KB gz > 50 KB`);
  const isCart = /\/cart\/index\.html$/.test(rel);
  const hasBigIsland = /\/(checkout|thanks|search|s\/[^/]+)\/index\.html$/.test(rel);
  const limit = isCart ? 25 : hasBigIsland ? 120 : 30;
  if (jsGz > limit * 1024)
    problems.push(`${rel} (${type}): JS ${String(kb(jsGz))} KB gz > ${String(limit)} KB`);
}

mkdirSync('.cache', { recursive: true });
writeFileSync('.cache/dist-report.json', JSON.stringify(report, null, 2));
writeFileSync('.cache/external-links.txt', [...external].sort().join('\n') + '\n');
console.log(
  `check-dist: ${String(htmlFiles.length)} pages, ${String(external.size)} external links listed in .cache/external-links.txt`,
);
const pick = (k: string) => report[k];
for (const k of [
  'cafe/es/index.html',
  'cafe/es/c/cafes/index.html',
  'cafe/es/p/CAF-MEDIO-250/index.html',
  'cafe/es/cart/index.html',
  'cafe/es/checkout/index.html',
  'pranika/es/s/SRV-CLASE-60/index.html',
]) {
  const r = pick(k);
  if (r)
    console.log(
      `  ${k}: html ${String(r.html_gz)} KB, css ${String(r.css_gz)} KB, js ${String(r.js_gz)} KB (gz)`,
    );
}
if (problems.length) {
  console.error(`check-dist: ${String(problems.length)} problem(s)`);
  for (const p of problems.slice(0, 80)) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('check-dist: ok');
