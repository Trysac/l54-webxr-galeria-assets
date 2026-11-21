/**
 * Lighthouse CI equivalent (common sheet §6, run locally): mobile profile, 3 runs per route, the
 * median by performance kept. Gates: performance ≥ 95 (≥ 85 on pages with the 3D viewer, L54 §7),
 * accessibility 100, best practices ≥ 95, SEO 100. Serves dist/ on 127.0.0.1:25402.
 *
 *   node scripts/lighthouse.ts [--out .cache/lighthouse.json]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';

const root = join(import.meta.dirname, '..');
const PORT = 25402;
const DEBUG_PORT = 25409;
const RUNS = Number(process.env.LH_RUNS ?? 3);
const outArg = process.argv.indexOf('--out');
const out =
  outArg > 0 ? (process.argv[outArg + 1] ?? '.cache/lighthouse.json') : '.cache/lighthouse.json';

export const ROUTES: { path: string; viewer: boolean }[] = [
  { path: '/en/', viewer: true },
  { path: '/es/assets/sie-well/', viewer: true },
  { path: '/en/vr-room/', viewer: true },
  { path: '/en/about/', viewer: false },
  { path: '/es/component/', viewer: false },
];

function median<T>(items: T[], key: (t: T) => number): T {
  const sorted = [...items].sort((a, b) => key(a) - key(b));
  const m = sorted[Math.floor((sorted.length - 1) / 2)];
  if (!m) throw new Error('no runs');
  return m;
}

async function once(url: string) {
  // Chromium launched by Playwright with a debugging port (chrome-launcher cannot spawn here).
  const browser = await chromium.launch({
    args: [`--remote-debugging-port=${String(DEBUG_PORT)}`],
  });
  try {
    const r = await lighthouse(url, { port: DEBUG_PORT, output: 'json', logLevel: 'error' });
    if (!r) throw new Error(`no Lighthouse result for ${url}`);
    if (r.lhr.runtimeError)
      throw new Error(`Lighthouse failed on ${url}: ${r.lhr.runtimeError.code}`);
    const c = r.lhr.categories;
    const score = (k: string) => Math.round((c[k]?.score ?? 0) * 100);
    return {
      performance: score('performance'),
      accessibility: score('accessibility'),
      best_practices: score('best-practices'),
      seo: score('seo'),
      lcp_ms: Math.round(r.lhr.audits['largest-contentful-paint']?.numericValue ?? 0),
      cls: r.lhr.audits['cumulative-layout-shift']?.numericValue ?? 0,
      tbt_ms: Math.round(r.lhr.audits['total-blocking-time']?.numericValue ?? 0),
      bytes: Math.round(r.lhr.audits['total-byte-weight']?.numericValue ?? 0),
      lighthouse: r.lhr.lighthouseVersion,
    };
  } finally {
    await browser.close();
  }
}

async function main() {
  const server = spawn(
    process.execPath,
    [join(root, 'scripts', 'serve.ts'), join(root, 'dist'), String(PORT)],
    { stdio: 'ignore' },
  );
  const results: Record<string, Awaited<ReturnType<typeof once>> & { runs: number }> = {};
  const problems: string[] = [];
  try {
    await new Promise((r) => setTimeout(r, 800));
    for (const route of ROUTES) {
      const runs = [];
      for (let i = 0; i < Math.max(1, RUNS); i++)
        runs.push(await once(`http://127.0.0.1:${String(PORT)}${route.path}`));
      const m = median(runs, (x) => x.performance);
      results[route.path] = { ...m, runs: runs.length };
      const perfMin = route.viewer ? 85 : 95;
      if (m.performance < perfMin)
        problems.push(`${route.path}: performance ${String(m.performance)} < ${String(perfMin)}`);
      if (m.accessibility < 100)
        problems.push(`${route.path}: accessibility ${String(m.accessibility)} < 100`);
      if (m.best_practices < 95)
        problems.push(`${route.path}: best practices ${String(m.best_practices)} < 95`);
      if (m.seo < 100) problems.push(`${route.path}: SEO ${String(m.seo)} < 100`);
      if (m.lcp_ms > 2000) problems.push(`${route.path}: LCP ${String(m.lcp_ms)} ms > 2000`);
      console.log(
        `${route.path}: ${String(m.performance)}/${String(m.accessibility)}/${String(m.best_practices)}/${String(m.seo)} · LCP ${String(m.lcp_ms)} ms · CLS ${m.cls.toFixed(3)} · ${String(Math.round(m.bytes / 1024))} KB`,
      );
    }
  } finally {
    server.kill();
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    JSON.stringify(
      { schema: 'lighthouse-summary.v1', profile: 'mobile', runs: RUNS, routes: results },
      null,
      2,
    ) + '\n',
  );
  if (problems.length) {
    console.error(
      `lighthouse: ${String(problems.length)} gate(s) failed\n  ${problems.join('\n  ')}`,
    );
    process.exit(1);
  }
  console.log(`lighthouse: ok → ${out}`);
}

await main();
