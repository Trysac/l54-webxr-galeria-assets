/**
 * node scripts/release.ts <version> — writes project-release.v1 (common sheet §5) to
 * evidence/<date>/project-release.json for Resonar. Every figure in the text is read from
 * evidence/metrics.json; nothing is typed. Run before tagging; no CI workflow is involved.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('usage: node scripts/release.ts 1.0.0');
  process.exit(2);
}
if (!existsSync('evidence/metrics.json')) {
  console.error('release: run make eval first (evidence/metrics.json is missing)');
  process.exit(1);
}
const m = JSON.parse(readFileSync('evidence/metrics.json', 'utf8')) as {
  pipeline: { assets: number; reduction_pct: number };
  first_frame: { median_ms: number };
};
const domain = process.env.PORTFOLIO_DOMAIN;
const today = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
const es = (n: number) => new Intl.NumberFormat('es').format(n);
const en = (n: number) => new Intl.NumberFormat('en').format(n);
const release = {
  schema: 'project-release.v1',
  repo: 'Trysac/l54-webxr-galeria-assets',
  version,
  tag: `v${version}`,
  date: today,
  url: domain ? `https://${process.env.PROJECT_SUBDOMAIN ?? 'xr'}.${domain}/` : null,
  screenshots: ['docs/img/gallery-light.png', 'docs/img/gallery-dark.png', 'docs/img/asset-3d.png'],
  metrics: m,
  text: {
    es: `Pon mis assets en tu sala desde un enlace (WebXR sin app): ${es(m.pipeline.assets)} modelos low-poly en 3D, RA, Quick Look y una sala de RV; el primer fotograma llega en ${es(m.first_frame.median_ms)} ms con 4G lenta y el pipeline reduce los glTF un ${es(m.pipeline.reduction_pct)} %.`,
    en: `Put my assets in your room from a link (WebXR, no app): ${en(m.pipeline.assets)} low-poly models in 3D, AR, Quick Look and a VR room; first frame in ${en(m.first_frame.median_ms)} ms on slow 4G, and the pipeline cuts the glTF files by ${en(m.pipeline.reduction_pct)} %.`,
  },
};
mkdirSync(join('evidence', today), { recursive: true });
writeFileSync(
  join('evidence', today, 'project-release.json'),
  `${JSON.stringify(release, null, 2)}\n`,
);
console.log(`release: project-release.v1 for v${version} → evidence/${today}/project-release.json`);
