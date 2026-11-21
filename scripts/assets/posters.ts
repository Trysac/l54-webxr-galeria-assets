/**
 * Posters and Open Graph cards (L54 §3): every asset is rendered by the real component in headless
 * Chromium (reduced motion, so the camera is the fixed initial orbit), read back from the canvas
 * and encoded with sharp: 800×800 AVIF poster (transparent background) and a 1200×630 PNG card.
 * Needs a built site: `pnpm build:site` first (scripts/build-all.ts does it in order).
 *
 *   node scripts/assets/posters.ts        renders into apps/site/public/assets and public/og
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { SOURCES } from './catalog.ts';

const root = join(import.meta.dirname, '..', '..');
const OUT = join(root, 'apps', 'site', 'public', 'assets');
const OG = join(root, 'apps', 'site', 'public', 'og');
const PORT = 25403;
const BG = { r: 232, g: 240, b: 238, alpha: 1 }; // surface-2 (light)

async function main() {
  mkdirSync(OUT, { recursive: true });
  mkdirSync(OG, { recursive: true });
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
    const page = await browser.newPage({
      viewport: { width: 1280, height: 1400 },
      deviceScaleFactor: 1,
    });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    const posters: Buffer[] = [];
    for (const s of SOURCES) {
      await page.goto(`http://127.0.0.1:${String(PORT)}/en/assets/${s.id}/`);
      const png = await page.evaluate(async () => {
        const v = document.querySelector('xr-asset-viewer');
        if (!v) throw new Error('no viewer');
        v.style.width = '800px';
        v.style.maxWidth = 'none';
        await customElements.whenDefined('xr-asset-viewer');
        const ready = new Promise((r) => {
          v.addEventListener('xr-ready', r, { once: true });
        });
        await v.open3D();
        await ready;
        // Two frames at the final size before reading the canvas back.
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await new Promise((r) => setTimeout(r, 300));
        const canvas = v.shadowRoot?.querySelector('canvas');
        if (!canvas) throw new Error('no canvas');
        return canvas.toDataURL('image/png');
      });
      const buf = Buffer.from(png.split(',')[1] ?? '', 'base64');
      const img = sharp(buf).resize(800, 800, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      });
      writeFileSync(
        join(OUT, `${s.id}.avif`),
        await img.clone().avif({ quality: 60, effort: 6 }).toBuffer(),
      );
      const poster = await img.clone().png().toBuffer();
      posters.push(poster);
      const card = await sharp({
        create: { width: 1200, height: 630, channels: 4, background: BG },
      })
        .composite([{ input: await sharp(poster).resize(600, 600).toBuffer(), left: 300, top: 15 }])
        .png()
        .toBuffer();
      writeFileSync(join(OG, `${s.id}.png`), card);
      console.log(`poster ${s.id}`);
    }
    // Site card: six posters in a row of 200 px tiles over two lines.
    const tiles = await Promise.all(
      posters.slice(0, 12).map((p) => sharp(p).resize(200, 200).toBuffer()),
    );
    const site = await sharp({ create: { width: 1200, height: 630, channels: 4, background: BG } })
      .composite(
        tiles.map((t, i) => ({
          input: t,
          left: (i % 6) * 200,
          top: 100 + Math.floor(i / 6) * 230,
        })),
      )
      .png()
      .toBuffer();
    writeFileSync(join(OG, 'site.png'), site);
    await browser.close();
  } finally {
    server.kill();
  }
}

await main();
