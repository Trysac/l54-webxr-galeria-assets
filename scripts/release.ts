/**
 * node scripts/release.ts <version> — writes project-release.v1 (common sheet §5) to
 * evidence/<date>/project-release.json from package metadata and evidence/metrics.json.
 * The figures in the text are computed from the evidence, never typed (ADR 0002).
 * Run before tagging; no CI workflow is involved (protocol §3.4).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('usage: node scripts/release.ts 1.0.0');
  process.exit(2);
}
if (!existsSync('evidence/metrics.json')) {
  console.error('release: run pnpm eval first (evidence/metrics.json is missing)');
  process.exit(1);
}
interface Pair {
  composite: { before: number; after: number };
}
const metrics = JSON.parse(readFileSync('evidence/metrics.json', 'utf8')) as {
  cases: Record<string, Record<string, Pair>>;
};
const mobile = Object.values(metrics.cases)
  .map((c) => c.mobile)
  .filter((p): p is Pair => !!p);
const before = Math.min(...mobile.map((p) => p.composite.before));
const after = Math.min(...mobile.map((p) => p.composite.after));
const esAfter = after === 100 ? '100/100' : `al menos ${String(after)}/100`;
const enAfter = after === 100 ? '100/100' : `at least ${String(after)}/100`;
const domain = process.env.PORTFOLIO_DOMAIN;
const today = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
const release = {
  schema: 'project-release.v1',
  repo: 'Trysac/l51-redisenos-conceptuales',
  version,
  tag: `v${version}`,
  date: today,
  url: domain ? `https://redisenos-conceptuales.${domain}/` : null,
  screenshots: [
    'apps/site/src/assets/screens/trekking-before-desktop.jpg',
    'apps/site/src/assets/screens/trekking-after-desktop.jpg',
    'apps/site/src/assets/screens/contable-after-mobile.jpg',
  ],
  metrics,
  text: {
    es: `Tres rediseños de sitios web medidos con la misma auditoría reproducible (Lighthouse, axe, Core Web Vitals): de ${String(before)} a ${esAfter} en móvil, con PDF por caso.`,
    en: `Three website redesigns measured with one reproducible audit (Lighthouse, axe, Core Web Vitals): from as low as ${String(before)} to ${enAfter} on mobile, with a PDF report per case.`,
  },
};
mkdirSync(join('evidence', today), { recursive: true });
writeFileSync(
  join('evidence', today, 'project-release.json'),
  `${JSON.stringify(release, null, 2)}\n`,
);
console.log(`release: project-release.v1 for v${version} → evidence/${today}/project-release.json`);
