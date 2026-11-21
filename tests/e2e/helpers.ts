import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const IWER = join(import.meta.dirname, '..', '..', '.cache', 'iwer', 'iwer.js');

/** Installs the emulated Quest 3 (IWER) before any page script. */
export async function withIwer(page: Page): Promise<void> {
  await page.addInitScript({ path: IWER });
}

/** Records the component events on window.__events for later assertions. */
export async function recordEvents(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __events: { type: string; detail: unknown }[] };
    w.__events = [];
    for (const type of [
      'xr-ready',
      'xr-session-start',
      'xr-session-end',
      'xr-placed',
      'xr-photo',
      'xr-error',
    ]) {
      document.addEventListener(type, (e) => {
        const d = (e as CustomEvent).detail as Record<string, unknown> | undefined;
        w.__events.push({ type, detail: d && 'blob' in d ? { size: (d.blob as Blob).size } : d });
      });
    }
  });
}

export function events(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __events: { type: string; detail: unknown }[] }).__events,
  );
}

export async function waitForEvent(page: Page, type: string, timeout = 20_000) {
  await expect
    .poll(async () => (await events(page)).some((e) => e.type === type), { timeout })
    .toBe(true);
}

/** axe-core with WCAG 2.2 A/AA tags: no serious or critical violation (common sheet §6). */
export async function checkA11y(page: Page, state: string): Promise<void> {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${state}: ${v.id} (${v.nodes.length})`)).toEqual([]);
}
