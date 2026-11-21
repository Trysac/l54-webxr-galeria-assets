/**
 * Automated WebXR sessions with IWER (L54 §7): an emulated Quest 3 enters AR, finds the floor with
 * hit-test, places the model and leaves; enters the VR room, snap-turns and leaves. Events checked.
 */
import { expect, test } from '@playwright/test';
import { events, recordEvents, waitForEvent, withIwer } from './helpers.ts';

test.describe('IWER sessions', () => {
  test.beforeEach(async ({ page }) => {
    await withIwer(page);
    await recordEvents(page);
  });

  test('AR: hit-test reticle, tap to place, exit', async ({ page }) => {
    await page.goto('/en/assets/sie-well/');
    const ar = page.getByRole('button', { name: 'View in your space' });
    await expect(ar).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enter VR' })).toBeVisible();
    await ar.click();
    await waitForEvent(page, 'xr-session-start');
    await expect(page.locator('[data-xr-overlay] [role=status]')).toHaveText(
      'Tap to place the model.',
      { timeout: 15_000 },
    );
    await page.evaluate(() =>
      (window as unknown as { __iwer: { select(): Promise<void> } }).__iwer.select(),
    );
    await waitForEvent(page, 'xr-placed');
    const placed = (await events(page)).find((e) => e.type === 'xr-placed')?.detail as {
      position: number[];
    };
    // 'local' space: the origin is the starting head pose, so the floor is ~1.5 m below it.
    expect(placed.position[1]).toBeLessThan(-1);
    expect(placed.position[2]).toBeLessThan(0);
    await expect(page.locator('[data-xr-overlay] [role=status]')).toContainText('Placed');
    // Two fingers on the overlay: spread to double the size and twist a quarter turn.
    const scale = await page.evaluate(async () => {
      const o = document.querySelector('[data-xr-overlay]');
      if (!o) throw new Error('no overlay');
      const touch = (id: number, x: number, y: number) =>
        new Touch({ identifier: id, target: o, clientX: x, clientY: y });
      const fire = (type: string, a: Touch, b: Touch) => {
        o.dispatchEvent(new TouchEvent(type, { touches: [a, b], bubbles: true }));
      };
      fire('touchstart', touch(1, 100, 300), touch(2, 200, 300));
      fire('touchmove', touch(1, 100, 300), touch(2, 100, 500));
      await new Promise((r) => setTimeout(r, 50));
      const v = document.querySelector('xr-asset-viewer') as unknown as {
        inspect(): { scale: number };
      };
      return v.inspect().scale;
    });
    expect(scale).toBeCloseTo(2, 3);
    // Spreading far beyond the limit stops at 4×.
    const capped = await page.evaluate(async () => {
      const o = document.querySelector('[data-xr-overlay]');
      if (!o) throw new Error('no overlay');
      const touch = (id: number, x: number, y: number) =>
        new Touch({ identifier: id, target: o, clientX: x, clientY: y });
      o.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }));
      o.dispatchEvent(
        new TouchEvent('touchstart', { touches: [touch(1, 0, 0), touch(2, 10, 0)], bubbles: true }),
      );
      o.dispatchEvent(
        new TouchEvent('touchmove', { touches: [touch(1, 0, 0), touch(2, 900, 0)], bubbles: true }),
      );
      await new Promise((r) => setTimeout(r, 50));
      return (
        document.querySelector('xr-asset-viewer') as unknown as { inspect(): { scale: number } }
      ).inspect().scale;
    });
    expect(capped).toBe(4);
    const placedBefore = (await events(page)).filter((e) => e.type === 'xr-placed').length;
    await page.locator('[data-xr-overlay]').getByRole('button', { name: 'Take photo' }).click();
    await waitForEvent(page, 'xr-photo');
    // The photo holds the rendered model (non-transparent pixels), read inside the XR frame.
    const opaque = await page.evaluate(async () => {
      const blob = await new Promise<Blob>((resolve) => {
        document.addEventListener(
          'xr-photo',
          (e) => {
            resolve((e as CustomEvent<{ blob: Blob }>).detail.blob);
          },
          { once: true },
        );
        const btn = [...document.querySelectorAll('[data-xr-overlay] button')].find(
          (b) => b.textContent === 'Take photo',
        );
        (btn as HTMLButtonElement | undefined)?.click();
      });
      const bmp = await createImageBitmap(blob);
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = c.getContext('2d');
      if (!ctx) return 0;
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 0) > 0) n++;
      return n;
    });
    expect(opaque).toBeGreaterThan(100);
    // Tapping the overlay controls did not move the model (beforexrselect cancelled).
    expect((await events(page)).filter((e) => e.type === 'xr-placed').length).toBe(placedBefore);
    await page.locator('[data-xr-overlay]').getByRole('button', { name: 'Exit' }).click();
    await waitForEvent(page, 'xr-session-end');
    await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', '3d');
    await expect(page.locator('[data-xr-overlay]')).toHaveCount(0);
    // Enter AR again from the 3D view: a second session starts and ends cleanly.
    await page.getByRole('button', { name: 'View in your space' }).click();
    await expect
      .poll(async () => (await events(page)).filter((e) => e.type === 'xr-session-start').length)
      .toBe(2);
    await expect(page.locator('[data-xr-overlay]')).toHaveCount(1);
    await page.locator('[data-xr-overlay]').getByRole('button', { name: 'Exit' }).click();
    await expect
      .poll(async () => (await events(page)).filter((e) => e.type === 'xr-session-end').length)
      .toBe(2);
    const types = (await events(page)).map((e) => e.type);
    expect(types).not.toContain('xr-error');
  });

  test('double click loads one engine; reconnecting starts from the poster', async ({ page }) => {
    await page.goto('/en/assets/sie-bench/');
    const btn = page.getByRole('button', { name: 'View in 3D' });
    await btn.dblclick();
    await waitForEvent(page, 'xr-ready');
    expect(
      await page.evaluate(
        () =>
          document.querySelector('xr-asset-viewer')?.shadowRoot?.querySelectorAll('canvas').length,
      ),
    ).toBe(1);
    await page.evaluate(() => {
      const v = document.querySelector('xr-asset-viewer');
      const parent = v?.parentElement;
      if (!v || !parent) return;
      v.remove();
      parent.append(v);
    });
    await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', 'poster');
    await expect(page.getByRole('button', { name: 'View in 3D' })).toBeVisible();
  });

  test('VR with hands: a pinch selects', async ({ page }) => {
    await page.goto('/en/assets/cmp-lantern/');
    await page.getByRole('button', { name: 'Enter VR' }).click();
    await waitForEvent(page, 'xr-session-start');
    await page.waitForTimeout(1500);
    const selects = await page.evaluate(async () => {
      const w = window as unknown as {
        __iwer: {
          device: {
            primaryInputMode: string;
            hands: { right?: { updatePinchValue(v: number): void } };
          };
        };
      };
      const d = w.__iwer.device;
      d.primaryInputMode = 'hand';
      await new Promise((r) => setTimeout(r, 400));
      d.hands.right?.updatePinchValue(1);
      await new Promise((r) => setTimeout(r, 200));
      d.hands.right?.updatePinchValue(0);
      await new Promise((r) => setTimeout(r, 200));
      return (
        document.querySelector('xr-asset-viewer') as unknown as {
          inspect(): { vr: { selects: number } };
        }
      ).inspect().vr.selects;
    });
    expect(selects).toBeGreaterThan(0);
    expect((await events(page)).map((e) => e.type)).not.toContain('xr-error');
  });

  test('VR room: 12 pedestals, snap turn, teleport, exit', async ({ page }) => {
    type Harness = {
      __iwer: {
        stick(x: number): Promise<void>;
        select(): Promise<void>;
        aim(h: string, deg: number): void;
      };
    };
    const vr = () =>
      page.evaluate(
        () =>
          (
            document.querySelector('xr-showroom') as unknown as {
              inspect(): { vr: Record<string, number> };
            }
          ).inspect().vr,
      );
    await page.goto('/en/vr-room/');
    await page.getByRole('button', { name: 'Enter the VR room' }).click();
    await waitForEvent(page, 'xr-session-start');
    const start = (await events(page)).find((e) => e.type === 'xr-session-start')?.detail as {
      mode: string;
    };
    expect(start.mode).toBe('vr');
    await expect.poll(async () => (await vr()).items).toBe(12);
    // Controllers connect a few frames after the session starts.
    await page.waitForTimeout(1500);
    await page.evaluate(() => (window as unknown as Harness).__iwer.stick(1));
    await expect.poll(async () => (await vr()).yaw).toBeCloseTo(-Math.PI / 6, 5);
    // Point the right controller at the floor and pull the trigger: teleport.
    await page.evaluate(() => {
      (window as unknown as Harness).__iwer.aim('right', 60);
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as unknown as Harness).__iwer.select());
    await expect.poll(async () => (await vr()).teleports).toBe(1);
    expect((await vr()).z).toBeLessThan(-0.5);
    // Facing the two pedestals ahead again: sweep the ray until it picks a model up.
    await page.evaluate(() => (window as unknown as Harness).__iwer.stick(-1));
    await expect.poll(async () => (await vr()).yaw).toBeCloseTo(0, 5);
    const grab = await page.evaluate(async () => {
      const h = (
        window as unknown as {
          __iwer: { aim(h: string, p: number, y: number): void; press(): void; release(): void };
        }
      ).__iwer;
      const v = document.querySelector('xr-showroom') as unknown as {
        inspect(): { vr: Record<string, number> };
      };
      for (const yaw of [-30, -25, -20, -15, -10, -5, 5, 10, 15, 20, 25, 30]) {
        for (const pitch of [0, 5, 10, 15, 20]) {
          h.aim('right', pitch, yaw);
          await new Promise((r) => setTimeout(r, 80));
          h.press();
          await new Promise((r) => setTimeout(r, 150));
          h.release();
          await new Promise((r) => setTimeout(r, 80));
          if ((v.inspect().vr.grabs ?? 0) > 0) return { yaw, pitch };
        }
      }
      return null;
    });
    expect(grab, 'the ray picked up a model on a pedestal').not.toBeNull();
    await page.evaluate(() =>
      (
        window as unknown as { __iwer: { device: { activeSession?: { end(): Promise<void> } } } }
      ).__iwer.device.activeSession?.end(),
    );
    await waitForEvent(page, 'xr-session-end');
    expect((await events(page)).map((e) => e.type)).not.toContain('xr-error');
  });
});
