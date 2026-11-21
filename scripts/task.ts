/**
 * Local validation runner (portfolio protocol §3.4; reused from L55, ADR 0005). `make <target>` and
 * `pnpm <target>` both end here, so the devlog line is written the same way on every machine.
 *
 *   node scripts/task.ts ci     format, lint, tokens, types, unit tests + coverage, contracts, build,
 *                               dist checks (CSP, HTML, budgets, links), integrity, README figures,
 *                               manifest, dead code, secrets, dependency audit, fast evals
 *   node scripts/task.ts e2e    Playwright + axe on every route, keyboard and form flows
 *   node scripts/task.ts eval   re-audits everything, checks the improvement gate, writes evidence/
 *   node scripts/task.ts load   re-audits the after sites (3 Lighthouse runs, median) into
 *                               .cache/audits-load/ (committed audits untouched)
 *
 * Each run appends one line to devlog/ci.jsonl and stops at the first failing step.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';

type Target = 'ci' | 'e2e' | 'eval' | 'load';
interface Step {
  name: string;
  cmd: string;
  optional?: boolean;
  /** Skip (and say so) while this file does not exist yet: lets early blocks validate what exists. */
  requires?: string;
}

const target = process.argv[2] as Target | undefined;
const skipSecurity = process.env.CI_SKIP_NETWORK === '1';

const steps: Record<Target, Step[]> = {
  ci: [
    { name: 'format', cmd: 'prettier --check .' },
    { name: 'lint', cmd: 'eslint . --max-warnings 0' },
    { name: 'tokens', cmd: 'node packages/tokens/build.ts --check' },
    {
      name: 'types',
      cmd: 'tsc -p tsconfig.scripts.json',
    },
    {
      name: 'types-site',
      cmd: 'astro sync --root apps/site && astro check --root apps/site --minimumSeverity warning',
      requires: 'apps/site/astro.config.ts',
    },
    {
      name: 'unit',
      cmd: 'vitest run --coverage --reporter=default --reporter=json --outputFile.json=.cache/vitest.json',
    },
    {
      name: 'contracts',
      cmd: 'node scripts/export-schemas.ts --check',
    },
    { name: 'build', cmd: 'node scripts/build-all.ts', requires: 'scripts/build-all.ts' },
    { name: 'dist', cmd: 'node scripts/check-dist.ts', requires: 'scripts/build-all.ts' },
    {
      name: 'integrity',
      cmd: 'vitest run tests/unit/site.test.ts tests/unit/defects.test.ts',
      requires: 'scripts/build-all.ts',
    },
    {
      name: 'figures',
      cmd: 'node scripts/readme-figures.ts --check',
      requires: 'scripts/readme-figures.ts',
    },
    { name: 'manifest', cmd: 'python -I scripts/validate-manifest.py', requires: 'portfolio.yaml' },
    { name: 'deadcode', cmd: 'knip --no-progress', requires: 'apps/site/astro.config.ts' },
    { name: 'secrets', cmd: 'gitleaks git --no-banner --redact .' },
    ...(skipSecurity ? [] : [{ name: 'audit', cmd: 'pnpm audit --audit-level high' }]),
    { name: 'eval-fast', cmd: 'node scripts/eval.ts --fast', requires: 'scripts/eval.ts' },
  ],
  e2e: [
    { name: 'build', cmd: 'node scripts/build-all.ts --if-missing' },
    { name: 'e2e', cmd: 'playwright test --workers=1 --reporter=list,json' },
  ],
  eval: [{ name: 'eval', cmd: 'node scripts/eval.ts' }],
  load: [
    { name: 'build', cmd: 'node scripts/build-all.ts --if-missing' },
    {
      name: 'lighthouse',
      cmd: 'node scripts/audit-all.ts --only after --no-shots --out .cache/audits-load',
    },
  ],
};

if (!target || !(target in steps)) {
  console.error(`usage: node scripts/task.ts <${Object.keys(steps).join('|')}>`);
  process.exit(2);
}

function git(args: string): string {
  const r = spawnSync(`git ${args}`, { shell: true, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

function isoLima(d: Date): string {
  const shifted = new Date(d.getTime() - 5 * 3600_000);
  return shifted.toISOString().replace(/\.\d{3}Z$/, '-05:00');
}

function testCounts(): { total: number | null; failed: number | null } {
  const files: Record<Target, string | null> = {
    ci: '.cache/vitest.json',
    e2e: '.cache/playwright.json',
    eval: '.cache/eval.json',
    load: null,
  };
  const file = files[target as Target];
  if (!file || !existsSync(file)) return { total: null, failed: null };
  try {
    const j = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    if (typeof j.numTotalTests === 'number') {
      return { total: j.numTotalTests, failed: Number(j.numFailedTests ?? 0) };
    }
    const stats = j.stats as { expected?: number; unexpected?: number; flaky?: number } | undefined;
    if (stats) {
      const failed = stats.unexpected ?? 0;
      return { total: (stats.expected ?? 0) + failed + (stats.flaky ?? 0), failed };
    }
    if (typeof j.total === 'number') return { total: j.total, failed: Number(j.failed ?? 0) };
  } catch {
    /* unreadable report: counts stay null */
  }
  return { total: null, failed: null };
}

mkdirSync('.cache', { recursive: true });
const started = Date.now();
let failedStep: string | null = null;
const skipped: string[] = [];
for (const step of steps[target]) {
  if (step.requires && !existsSync(step.requires)) {
    console.log(`
- ${target}:${step.name} skipped: ${step.requires} not implemented yet`);
    skipped.push(step.name);
    continue;
  }
  const t0 = Date.now();
  console.log(`\n▶ ${target}:${step.name}  ${step.cmd}`);
  const env = { ...process.env };
  if (step.name === 'e2e') env.PLAYWRIGHT_JSON_OUTPUT_NAME = '.cache/playwright.json';
  if (step.name === 'integrity') env.INTEGRITY_REQUIRED = '1';
  const r = spawnSync(step.cmd, { shell: true, stdio: 'inherit', env });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status !== 0) {
    console.error(`✗ ${target}:${step.name} failed after ${secs}s`);
    if (!step.optional) {
      failedStep = step.name;
      break;
    }
  } else {
    console.log(`✓ ${target}:${step.name} ${secs}s`);
  }
}

const minutes = Math.round(((Date.now() - started) / 60000) * 100) / 100;
const counts = testCounts();
const line = {
  schema: 'devlog.v1',
  type: 'ci',
  at: isoLima(new Date()),
  branch: git('rev-parse --abbrev-ref HEAD'),
  sha: git('rev-parse --short HEAD'),
  target,
  conclusion: failedStep ? 'failure' : 'success',
  minutes,
  failed_step: failedStep,
  tests_total: counts.total,
  tests_failed: counts.failed,
  ...(skipped.length ? { skipped_steps: skipped } : {}),
};
if (process.env.DEVLOG_SKIP !== '1') appendFileSync('devlog/ci.jsonl', JSON.stringify(line) + '\n');
console.log(`\n${failedStep ? '✗' : '✓'} ${target} ${line.conclusion} in ${minutes} min`);
process.exit(failedStep ? 1 : 0);
