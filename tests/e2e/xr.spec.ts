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
    await page.locator('[data-xr-overlay]').getByRole('button', { name: 'Take photo' }).click();
    await waitForEvent(page, 'xr-photo');
    await page.locator('[data-xr-overlay]').getByRole('button', { name: 'Exit' }).click();
    await waitForEvent(page, 'xr-session-end');
    await expect(page.locator('xr-asset-viewer')).toHaveAttribute('data-state', '3d');
    await expect(page.locator('[data-xr-overlay]')).toHaveCount(0);
    const types = (await events(page)).map((e) => e.type);
    expect(types).not.toContain('xr-error');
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
