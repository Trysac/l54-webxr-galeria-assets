/**
 * Gallery, viewer and fallbacks (common sheet §6 and L54 §7). @flow runs on every engine with
 * E2E_ENGINES=all, @mobile on the phone profiles.
 */
import { expect, test, type Page } from '@playwright/test';
import { checkA11y, recordEvents, waitForEvent } from './helpers.ts';

const ROUTES = [
  '',
  'vr-room/',
  'component/',
  'about/',
  'licenses/',
  'privacy/',
  'accessibility/',
  'assets/sie-well/',
];

async function inspect(page: Page) {
  return page.evaluate(() =>
    (
      document.querySelector('xr-asset-viewer') as unknown as {
        inspect(): {
          state: string;
          orbit: { yaw: number; zoom: number } | null;
          caps: { modes: string[] } | null;
        };
      }
    ).inspect(),
  );
}

test('gallery: 12 assets, kit filter and live count @flow', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No app');
  const cards = page.locator('.grid > li');
  await expect(cards).toHaveCount(12);
  await page
    .getByRole('group', { name: 'Filter by kit' })
    .getByRole('button', { name: 'Camp' })
    .click();
  await expect(page.locator('.grid > li:visible')).toHaveCount(4);
  await expect(page.getByRole('status').filter({ hasText: 'assets shown' })).toHaveText(
    '4 assets shown',
  );
  await expect(page.getByRole('button', { name: 'Camp' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'All' }).click();
  await expect(page.locator('.grid > li:visible')).toHaveCount(12);
  await page.getByRole('link', { name: 'Well' }).first().click();
  await expect(page).toHaveURL(/\/en\/assets\/sie-well\/$/);
});

test('language switch and theme toggle are remembered @flow', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('link', { name: /ES/ }).click();
  await expect(page).toHaveURL(/\/es\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.getByRole('button', { name: 'Cambiar tema claro u oscuro' }).click();
  const theme = await page.locator('html').getAttribute('data-theme');
  await page.goto('/');
  await expect(page).toHaveURL(/\/es\/$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme ?? '');
});

test('root page picks the browser language', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'es-PE' });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:25401/');
  await expect(page).toHaveURL(/\/es\/$/);
  await ctx.close();
});

test('3D viewer: lazy three.js, keyboard orbit and zoom @flow', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(r.url());
  });
  await recordEvents(page);
  await page.goto('/en/assets/sie-well/');
  await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', 'poster');
  expect(scripts.some((u) => u.includes('engine'))).toBe(false);
  await page.getByRole('button', { name: 'View in 3D' }).click();
  await waitForEvent(page, 'xr-ready');
  expect(scripts.some((u) => u.includes('engine'))).toBe(true);
  const canvas = page.getByRole('img', { name: /3D view of/ });
  await expect(canvas).toBeFocused();
  const before = (await inspect(page)).orbit;
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('+');
  const after = (await inspect(page)).orbit;
  expect(after?.zoom).toBeLessThan(before?.zoom ?? 0);
  await page.keyboard.press('Home');
  expect((await inspect(page)).orbit).toEqual({ yaw: Math.PI / 5, pitch: 0.42, zoom: 2.6 });
});

test('without XR only the 3D button is offered; help text explains it', async ({ page }) => {
  await page.goto('/en/assets/cmp-tent/');
  await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-modes', /3d/);
  const modes = (await inspect(page)).caps?.modes ?? [];
  expect(modes).not.toContain('ar');
  await expect(page.getByRole('button', { name: 'View in your space' })).toHaveCount(0);
  await expect(page.getByText('This browser offers no AR or VR here.')).toBeVisible();
});

test('without WebGL the poster and data remain, no button can fail', async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- re-bound with .call below
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.startsWith('webgl')) return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  await page.goto('/en/assets/nat-stump/');
  await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-modes', '');
  await expect(page.getByRole('button', { name: 'View in 3D' })).toHaveCount(0);
  await expect(
    page.locator('xr-asset-viewer').getByRole('img', { name: /stump/i }).first(),
  ).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: /KB/ }).first()).toBeVisible();
});

test('iOS: Quick Look link to the USDZ with rel=ar', async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- re-bound with .call below
    const orig = DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports = function (this: DOMTokenList, token: string) {
      return token === 'ar' ? true : orig.call(this, token);
    };
  });
  await page.goto('/en/assets/sie-cantaro/');
  const ql = page.getByRole('link', { name: 'View in AR' });
  await expect(ql).toHaveAttribute('rel', 'ar');
  await expect(ql).toHaveAttribute('href', '/assets/sie-cantaro.usdz');
  const res = await page.request.get('/assets/sie-cantaro.usdz');
  expect(res.headers()['content-type']).toBe('model/vnd.usdz+zip');
});

test('keyboard only: skip link, navigation and viewer without traps @flow', async ({
  page,
  browserName,
}) => {
  // Safari's default keeps links out of the Tab order (users turn on "Tab to links" or use
  // Option+Tab); Playwright's WebKit on Windows offers neither, so this flow runs on Chromium.
  test.skip(browserName === 'webkit', 'WebKit keeps links out of the Tab order by default');
  const tab = 'Tab';
  await page.goto('/en/assets/sie-bench/');
  await page.keyboard.press(tab);
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(tab);
    const name = await page.evaluate(() => {
      const a = document.activeElement;
      const inner = a?.shadowRoot?.activeElement ?? a;
      return inner?.textContent.trim() ?? '';
    });
    if (name === 'View in 3D') break;
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', '3d', {
    timeout: 20_000,
  });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press(tab);
  const outside = await page.evaluate(() => document.activeElement?.tagName ?? '');
  expect(outside).not.toBe('BODY');
});

test('no serious or critical axe violation on any route, light and dark', async ({ page }) => {
  test.setTimeout(120_000);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const locale of ['en', 'es']) {
      for (const r of ROUTES) {
        await page.goto(`/${locale}/${r}`);
        await checkA11y(page, `${scheme} /${locale}/${r}`);
      }
    }
  }
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Nature' }).click();
  await checkA11y(page, 'filter applied');
  await page.goto('/en/assets/sie-well/');
  await page.getByRole('button', { name: 'View in 3D' }).click();
  await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', '3d', {
    timeout: 20_000,
  });
  await checkA11y(page, 'viewer open');
  await page.goto('/en/no-such-page/');
  await checkA11y(page, '404');
});

test('phone layout: no horizontal scroll, viewer fits @mobile', async ({ page }) => {
  for (const r of ['/en/', '/es/assets/sie-well/', '/en/component/', '/en/about/']) {
    await page.goto(r);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, r).toBeLessThanOrEqual(0);
  }
});

for (const locale of ['en', 'es'] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`gallery looks the same: ${locale}, ${scheme} (visual)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/${locale}/`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`gallery-${locale}-${scheme}.png`, {
        maxDiffPixelRatio: 0.001,
      });
    });
  }
}

// L54 §7: the 3D mode of every asset, 0.5 % tolerance (the default in playwright.config.ts).
const ASSET_IDS = [
  'nat-bush-flowering',
  'nat-rock-medium',
  'nat-stump',
  'nat-tree-pine',
  'sie-bench',
  'sie-cantaro',
  'sie-well',
  'sie-wheelbarrow',
  'cmp-campfire',
  'cmp-lantern',
  'cmp-map-table',
  'cmp-tent',
];
for (const id of ASSET_IDS) {
  test(`3D view renders the same picture: ${id} (visual)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await recordEvents(page);
    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.goto(`/en/assets/${id}/`);
    await page.getByRole('button', { name: 'View in 3D' }).click();
    await waitForEvent(page, 'xr-ready');
    await page.waitForTimeout(500);
    await expect(page.getByRole('img', { name: /3D view of/ })).toHaveScreenshot(`${id}-3d.png`);
  });
}

test('SEO files and 404', async ({ page, request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap.match(/<url>/g)?.length).toBe(2 * (7 + 12));
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap:');
  expect(await (await request.get('/llms.txt')).text()).toContain('# XR Showroom');
  const res = await page.goto('/en/no-such-page/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});
