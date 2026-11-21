/**
 * Evaluation (L54 §11): measured figures into evidence/<date>/ and evidence/metrics.json.
 *  - pipeline: bytes before/after per asset (assets/report.json) and a determinism re-run
 *  - first frame of the 3D viewer under simulated slow 4G (1.6 Mbps, 150 ms RTT): median of 3
 *    runs on 3 assets, target < 1500 ms (L54 §9)
 *  - Lighthouse mobile (scripts/lighthouse.ts, 3 runs, median)
 *  - test counts from the last unit and e2e runs; dist weights from check-dist
 * `--fast` (part of make ci) only re-checks that evidence/metrics.json matches the pipeline report.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const root = join(import.meta.dirname, '..');
const read = (f: string): unknown =>
  existsSync(join(root, f)) ? (JSON.parse(readFileSync(join(root, f), 'utf8')) as unknown) : null;
const today = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
const PORT = 25404;

interface Report {
  totals: {
    bytes: number;
    bytes_source: number;
    reduction_pct: number;
    gzip_reduction_pct: number;
  };
}

if (process.argv.includes('--fast')) {
  const m = read('evidence/metrics.json') as { pipeline?: Report['totals'] } | null;
  const r = read('assets/report.json') as Report | null;
  if (!m || !r) {
    console.log('eval --fast: no evidence yet (run make eval)');
    process.exit(0);
  }
  if (m.pipeline?.bytes !== r.totals.bytes) {
    console.error(
      'eval --fast: evidence/metrics.json is stale against assets/report.json: run make eval',
    );
    process.exit(1);
  }
  console.log('eval --fast: evidence matches the pipeline report');
  process.exit(0);
}

function run(cmd: string): void {
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', cwd: root });
  if (r.status !== 0) {
    console.error(`eval: ${cmd} failed`);
    process.exit(1);
  }
}

async function firstFrame(): Promise<{
  ids: string[];
  runs_ms: Record<string, number[]>;
  median_ms: number;
}> {
  const server = spawn(
    process.execPath,
    [join(root, 'scripts', 'serve.ts'), join(root, 'dist'), String(PORT)],
    { stdio: 'ignore' },
  );
  const ids = ['sie-well', 'nat-bush-flowering', 'cmp-campfire'];
  const runs: Record<string, number[]> = {};
  try {
    await new Promise((r) => setTimeout(r, 800));
    const browser = await chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    for (const id of ids) {
      runs[id] = [];
      for (let i = 0; i < 3; i++) {
        const ctx = await browser.newContext({
          viewport: { width: 412, height: 915 },
          deviceScaleFactor: 2,
        });
        const page = await ctx.newPage();
        await page.goto(`http://127.0.0.1:${String(PORT)}/en/assets/${id}/`);
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 150,
          downloadThroughput: (1.6 * 1024 * 1024) / 8,
          uploadThroughput: (750 * 1024) / 8,
        });
        const ms = await page.evaluate(async () => {
          const v = document.querySelector('xr-asset-viewer');
          if (!v) throw new Error('no viewer');
          const t0 = performance.now();
          const ready = new Promise((r) => {
            v.addEventListener('xr-ready', r, { once: true });
          });
          await v.open3D();
          await ready;
          await new Promise((r) => requestAnimationFrame(r));
          return Math.round(performance.now() - t0);
        });
        runs[id].push(ms);
        await ctx.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  const all = Object.values(runs)
    .flat()
    .sort((a, b) => a - b);
  return { ids, runs_ms: runs, median_ms: all[Math.floor((all.length - 1) / 2)] ?? 0 };
}

run('node scripts/build-all.ts --if-missing');
run('node scripts/assets/build.ts --check');
const frame = await firstFrame();
console.log(
  `first frame (slow 4G, median of ${String(Object.values(frame.runs_ms).flat().length)}): ${String(frame.median_ms)} ms`,
);
run(`node scripts/lighthouse.ts --out evidence/${today}/lighthouse.json`);
run('node scripts/check-dist.ts');

const report = read('assets/report.json') as Report;
const vitest = read('.cache/vitest.json') as {
  numTotalTests?: number;
  numFailedTests?: number;
} | null;
const pw = read('.cache/playwright.json') as {
  stats?: { expected?: number; unexpected?: number };
} | null;
const coverage = read('coverage/coverage-summary.json') as {
  total?: { lines?: { pct?: number } };
} | null;
const lh = read(`evidence/${today}/lighthouse.json`);
const dist = read('.cache/dist-report.json');
const metrics = {
  schema: 'l54-metrics.v1',
  date: today,
  pipeline: report.totals,
  first_frame: {
    ...frame,
    target_ms: 1500,
    network: 'slow 4G (1.6 Mbps, 150 ms RTT), SwiftShader',
  },
  lighthouse: lh,
  weights: dist,
  tests: {
    unit: vitest?.numTotalTests ?? null,
    unit_failed: vitest?.numFailedTests ?? null,
    coverage_lines_pct: coverage?.total?.lines?.pct ?? null,
    e2e: pw?.stats ? (pw.stats.expected ?? 0) + (pw.stats.unexpected ?? 0) : null,
    e2e_failed: pw?.stats?.unexpected ?? null,
  },
  not_measured: [
    'fps p50/p5 on Quest 2/3 and a mid-range Android: needs the real devices (docs/handoff/miguel-checklist.md)',
  ],
};
mkdirSync(join(root, 'evidence', today), { recursive: true });
writeFileSync(
  join(root, 'evidence', today, 'metrics.json'),
  JSON.stringify(metrics, null, 2) + '\n',
);
writeFileSync(join(root, 'evidence', 'metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
mkdirSync(join(root, '.cache'), { recursive: true });
writeFileSync(
  join(root, '.cache', 'eval.json'),
  JSON.stringify({ total: 1, failed: frame.median_ms > 1500 ? 1 : 0 }),
);
if (frame.median_ms > 1500) {
  console.error(`eval: first frame ${String(frame.median_ms)} ms > 1500 ms`);
  process.exit(1);
}
console.log(`eval: ok → evidence/${today}/metrics.json`);
