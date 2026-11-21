/**
 * make deploy: builds with the real URL, re-checks dist/ and uploads it to Cloudflare Pages with the
 * pinned wrangler from node_modules (protocol §7). Stops with a clear message when the settings
 * that only Miguel can provide are missing (docs/handoff/miguel-checklist.md).
 *
 *   PORTFOLIO_DOMAIN=…  CLOUDFLARE_API_TOKEN=…  CLOUDFLARE_ACCOUNT_ID=…  node scripts/deploy.ts
 */
import { spawnSync } from 'node:child_process';

const need = ['PORTFOLIO_DOMAIN', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(
    `deploy: missing ${missing.join(', ')}. See docs/handoff/miguel-checklist.md (Cloudflare token and domain).`,
  );
  process.exit(1);
}
const sub = process.env.PROJECT_SUBDOMAIN ?? 'xr';
const env = { ...process.env, SITE_URL: `https://${sub}.${process.env.PORTFOLIO_DOMAIN ?? ''}` };
for (const cmd of [
  'node scripts/build-all.ts',
  'node scripts/check-dist.ts',
  'pnpm exec wrangler pages deploy dist --project-name xr-showroom --branch main',
]) {
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', env });
  if (r.status !== 0) {
    console.error(`deploy: ${cmd} failed`);
    process.exit(r.status ?? 1);
  }
}
console.log(`deploy: published ${env.SITE_URL}`);
