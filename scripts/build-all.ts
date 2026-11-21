/**
 * pnpm build: everything into dist/ (one Cloudflare Pages deploy) plus the npm package build.
 *   1. Astro site (pages, assets from apps/site/public) → 2. component package (packages/
 *   xr-asset-viewer/dist, the npm tarball contents) → 3. _headers and factory-metrics.v1.
 * The asset pipeline and posters are committed outputs (pnpm assets:build / assets:posters);
 * `make ci` checks they are up to date. `--if-missing` skips when dist/ is complete.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
if (
  process.argv.includes('--if-missing') &&
  ['en/index.html', 'es/assets/sie-well/index.html', 'metrics.json'].every((p) =>
    existsSync(join(dist, p)),
  )
) {
  console.log('build-all: dist/ complete, skipped');
  process.exit(0);
}
const times: Record<string, number> = {};
function step(name: string, cmd: string): void {
  const t0 = Date.now();
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', env: process.env, cwd: root });
  if (r.status !== 0) {
    console.error(`build-all: ${name} failed`);
    process.exit(r.status ?? 1);
  }
  times[name] = Math.round((Date.now() - t0) / 100) / 10;
}

step('site', 'astro build --root apps/site');
step('component', 'vite build --config packages/xr-asset-viewer/vite.config.ts --logLevel warn');

// Cloudflare Pages headers: what a <meta> CSP cannot express (frame-ancestors, HSTS) and the
// model types Quick Look needs to open a USDZ.
writeFileSync(
  join(dist, '_headers'),
  `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  Content-Security-Policy: frame-ancestors 'none'\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), xr-spatial-tracking=(self)\n/assets/*.usdz\n  Content-Type: model/vnd.usdz+zip\n/assets/*.glb\n  Content-Type: model/gltf-binary\n  Cache-Control: public, max-age=86400\n/_assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`,
);

// factory-metrics.v1 for the Hub (common sheet §5): measured evidence plus the cost of building
// this piece, summed from devlog/sessions.jsonl.
const readJson = (f: string): unknown =>
  existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as unknown) : null;
const sessionsFile = join(root, 'devlog', 'sessions.jsonl');
const sessions = existsSync(sessionsFile)
  ? readFileSync(sessionsFile, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map(
        (l) =>
          JSON.parse(l) as { minutes: number; cost_usd: number; tokens: Record<string, number> },
      )
  : [];
writeFileSync(
  join(dist, 'metrics.json'),
  `${JSON.stringify(
    {
      schema: 'factory-metrics.v1',
      project: 'l54-webxr-galeria-assets',
      build_seconds: times,
      factory: {
        sessions: sessions.length,
        minutes: sessions.reduce((s, x) => s + x.minutes, 0),
        cost_usd: Math.round(sessions.reduce((s, x) => s + x.cost_usd, 0) * 100) / 100,
        tokens: sessions.reduce(
          (s, x) => s + Object.values(x.tokens).reduce((a, b) => a + b, 0),
          0,
        ),
      },
      pipeline: readJson(join(root, 'assets', 'report.json')),
      measured: readJson(join(root, 'evidence', 'metrics.json')),
    },
    null,
    2,
  )}\n`,
);
mkdirSync(join(root, '.cache'), { recursive: true });
writeFileSync(join(root, '.cache', 'build-times.json'), JSON.stringify(times, null, 2));
console.log(
  `build-all: ${Object.entries(times)
    .map(([k, v]) => `${k} ${String(v)} s`)
    .join(', ')}`,
);
