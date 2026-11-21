import { defineConfig, devices } from '@playwright/test';

/** E2E against dist/ served on 127.0.0.1:25103 (one worker, protocol §3.0.3). E2E_ENGINES=all adds Firefox/WebKit. */
const all = process.env.E2E_ENGINES === 'all';
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 45_000,
  reporter: [['list'], ['json', { outputFile: '.cache/playwright.json' }]],
  use: { baseURL: 'http://127.0.0.1:25103', locale: 'es-PE', timezoneId: 'America/Lima' },
  webServer: {
    command: 'node scripts/serve.ts dist 25103',
    url: 'http://127.0.0.1:25103/es/',
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel7', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
    ...(all
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@flow/ },
          { name: 'webkit', use: { ...devices['Desktop Safari'] }, grep: /@flow/ },
          { name: 'iphone14', use: { ...devices['iPhone 14'] }, grep: /@mobile/ },
        ]
      : []),
  ],
});
