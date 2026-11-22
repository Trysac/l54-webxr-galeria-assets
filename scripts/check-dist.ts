/**
 * Post-build gate over dist/ (common sheet §6 and §8, L54 §9; reused from L51/L55):
 *  - HTML validity (html-validate, 0 errors) and no inline style attributes
 *  - CSP: every inline <script>/<style> hashed in the page's meta CSP; scripts only from 'self';
 *    no 'unsafe-inline'/'unsafe-eval' ('wasm-unsafe-eval' only, for the meshopt decoder, ADR 0004)
 *  - external links carry rel="noopener noreferrer"; internal links and referenced files exist
 *  - weight budgets (gzip): HTML+CSS < 50 KB per page; JS loaded on arrival < 30 KB, < 120 KB on
 *    pages with the viewer; the viewer once opened (component + lazy three.js) < 180 KB; that plus
 *    the largest model < 250 KB (L54 §9)
 * Writes .cache/dist-report.json and .cache/external-links.txt.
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
const htmlFiles = files.filter((f) => f.endsWith('.html'));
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

/** Files reached by static imports from the entries, and those reached only through import(). */
function jsGraph(entries: string[], fromFile: string): { initial: Set<string>; lazy: Set<string> } {
  const initial = new Set<string>();
  const lazy = new Set<string>();
  const dynamic: string[] = [];
  const visit = (start: string[], into: Set<string>, from: string) => {
    const queue = start
      .map((e) => (existsSync(e) ? e : resolveUrl(from, e)))
      .filter((x): x is string => Boolean(x));
    while (queue.length) {
      const f = queue.pop() as string;
      if (into.has(f) || initial.has(f) || !existsSync(f)) continue;
      into.add(f);
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/(?:from\s*|import\s*)["']([^"']+\.js)["']/g)) {
        const dep = resolveUrl(f, m[1] ?? '');
        if (dep) queue.push(dep);
      }
      for (const m of src.matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) {
        const dep = resolveUrl(f, m[1] ?? '');
        if (dep) dynamic.push(dep);
      }
    }
  };
  visit(entries, initial, fromFile);
  // Follow import() chains until no new chunk appears (code review CR-15).
  while (dynamic.length) visit(dynamic.splice(0), lazy, fromFile);
  for (const f of initial) lazy.delete(f);
  return { initial, lazy };
}

const glbs = files.filter((f) => f.endsWith('.glb'));
const largestGlb = Math.max(0, ...glbs.map((f) => gz(readFileSync(f))));
const report: Record<
  string,
  { html_gz: number; css_gz: number; js_gz: number; viewer_js_gz: number }
> = {};
for (const file of htmlFiles) {
  const rel = relative(dist, file).split(sep).join('/');
  const html = readFileSync(file, 'utf8');

  const res = await validator.validateString(html, file);
  if (!res.valid)
    for (const r of res.results)
      for (const m of r.messages)
        problems.push(`${rel}:${String(m.line)} html-validate ${m.ruleId}: ${m.message}`);
  if (/\sstyle\s*=/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')))
    problems.push(`${rel}: inline style attribute`);

  const cspMeta =
    /<meta http-equiv="content-security-policy" content="([^"]+)"/i.exec(html)?.[1] ?? '';
  if (!cspMeta) problems.push(`${rel}: missing CSP meta`);
  if (/'unsafe-(inline|eval|hashes)'/.test(cspMeta)) problems.push(`${rel}: CSP allows 'unsafe-*'`);
  // Cloudflare Web Analytics (cookieless): Pages injects its beacon, so the CSP allows its script and report hosts.
  if (
    !/script-src[^;]*https:\/\/static\.cloudflareinsights\.com/.test(cspMeta) ||
    !/connect-src[^;]*https:\/\/cloudflareinsights\.com/.test(cspMeta)
  )
    problems.push(`${rel}: CSP does not allow Cloudflare Web Analytics`);
  // eslint-disable-next-line security/detect-unsafe-regex -- input is our own build output, not user data
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] ?? '';
    const body = m[2] ?? '';
    const src = /\ssrc="([^"]+)"/.exec(attrs)?.[1];
    if (src) {
      if (['http:', 'https:', '//'].some((p) => src.startsWith(p)))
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
      if (!/rel="[^"]*noopener[^"]*noreferrer|rel="[^"]*noreferrer[^"]*noopener/.test(attrs))
        problems.push(`${rel}: external link without rel="noopener noreferrer": ${href}`);
      continue;
    }
    if (/^(mailto:|tel:|#|data:|blob:)/.test(href)) continue;
    const target = resolveUrl(file, href);
    if (!target || !existsSync(target)) problems.push(`${rel}: broken internal link ${href}`);
  }
  for (const m of html.matchAll(/\s(?:src|poster|usdz|catalog)="(\/[^"]+)"/g)) {
    const target = resolveUrl(file, m[1] ?? '');
    if (!target || !existsSync(target)) problems.push(`${rel}: missing file ${m[1] ?? ''}`);
  }

  const cssFiles = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)]
    .map((m) => resolveUrl(file, m[1] ?? ''))
    .filter((x): x is string => Boolean(x) && existsSync(x as string));
  const cssGz = cssFiles.reduce((n, f) => n + gz(readFileSync(f)), 0);
  const entries = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1] ?? '');
  const { initial, lazy } = jsGraph(entries, file);
  const jsGz = [...initial].reduce((n, f) => n + gz(readFileSync(f)), 0);
  const lazyGz = [...lazy].reduce((n, f) => n + gz(readFileSync(f)), 0);
  const htmlGz = gz(html);
  const hasViewer = /<xr-(asset-viewer|showroom)\b[^>]*\ssrc=/.test(html);
  report[rel] = {
    html_gz: kb(htmlGz),
    css_gz: kb(cssGz),
    js_gz: kb(jsGz),
    viewer_js_gz: kb(jsGz + lazyGz),
  };
  if (htmlGz + cssGz > 50 * 1024)
    problems.push(`${rel}: HTML+CSS ${String(kb(htmlGz + cssGz))} KB gz > 50 KB`);
  const limit = hasViewer ? 120 : 30;
  if (jsGz > limit * 1024)
    problems.push(`${rel}: JS on arrival ${String(kb(jsGz))} KB gz > ${String(limit)} KB`);
  if (hasViewer) {
    // three.js must be in a lazy chunk and absent from what loads on arrival.
    const three = (f: string) => readFileSync(f, 'utf8').includes('THREE.WebGLRenderer');
    if (![...lazy].some(three) || [...initial].some(three))
      problems.push(`${rel}: three.js is not lazy-loaded`);
    if (jsGz + lazyGz > 180 * 1024)
      problems.push(`${rel}: viewer JS ${String(kb(jsGz + lazyGz))} KB gz > 180 KB`);
    if (jsGz + lazyGz + largestGlb > 250 * 1024)
      problems.push(
        `${rel}: viewer JS + largest model ${String(kb(jsGz + lazyGz + largestGlb))} KB gz > 250 KB`,
      );
  }
}

mkdirSync('.cache', { recursive: true });
writeFileSync(
  '.cache/dist-report.json',
  JSON.stringify({ largest_glb_gz: kb(largestGlb), pages: report }, null, 2),
);
writeFileSync('.cache/external-links.txt', [...external].sort().join('\n') + '\n');
console.log(
  `check-dist: ${String(htmlFiles.length)} pages, ${String(external.size)} external links listed in .cache/external-links.txt`,
);
for (const k of [
  'en/index.html',
  'en/assets/sie-well/index.html',
  'en/vr-room/index.html',
  'en/about/index.html',
]) {
  const r = report[k];
  if (r)
    console.log(
      `  ${k}: html ${String(r.html_gz)} KB, css ${String(r.css_gz)} KB, js ${String(r.js_gz)} KB, viewer opened ${String(r.viewer_js_gz)} KB (gz)`,
    );
}
if (problems.length) {
  console.error(`check-dist: ${String(problems.length)} problem(s)`);
  for (const p of problems.slice(0, 80)) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('check-dist: ok');
