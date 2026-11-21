/**
 * README screenshots (docs/img): the gallery in light and dark themes and an asset page with the
 * 3D view open, rendered from dist/ in headless Chromium. Run after `pnpm build`.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const root = join(import.meta.dirname, '..');
const PORT = 25405;
const out = join(root, 'docs', 'img');
mkdirSync(out, { recursive: true });
const server = spawn(
  process.execPath,
  [join(root, 'scripts', 'serve.ts'), join(root, 'dist'), String(PORT)],
  {
    stdio: 'ignore',
  },
);
try {
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  for (const scheme of ['light', 'dark'] as const) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto(`http://127.0.0.1:${String(PORT)}/en/`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `gallery-${scheme}.png`) });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:${String(PORT)}/en/assets/cmp-campfire/`);
  await page.evaluate(async () => {
    const v = document.querySelector('xr-asset-viewer');
    if (!v) return;
    const ready = new Promise((r) => {
      v.addEventListener('xr-ready', r, { once: true });
    });
    await v.open3D();
    await ready;
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, 'asset-3d.png') });
  await browser.close();
} finally {
  server.kill();
}
console.log('readme-shots: docs/img/gallery-light.png, gallery-dark.png, asset-3d.png');
