import { defineConfig, devices } from '@playwright/test';

/**
 * E2E against dist/ served on 127.0.0.1:25401 (one worker, protocol §3.0.3). WebGL runs on
 * SwiftShader. XR sessions use IWER (tests/e2e/iwer). E2E_ENGINES=all adds Firefox, WebKit and the
 * iPhone 14 profile for the @flow and @mobile specs (common sheet §6).
 */
const all = process.env.E2E_ENGINES === 'all';
const gl = { launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } };
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.005 } },
  snapshotPathTemplate: 'tests/e2e/__screenshots__/{testFilePath}/{arg}-{projectName}{ext}',
  reporter: [['list'], ['json', { outputFile: '.cache/playwright.json' }]],
  use: { baseURL: 'http://127.0.0.1:25401', locale: 'en-GB', timezoneId: 'America/Lima' },
  webServer: {
    command: 'node scripts/serve.ts dist 25401',
    url: 'http://127.0.0.1:25401/en/',
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...gl } },
    { name: 'pixel7', use: { ...devices['Pixel 7'], ...gl }, grep: /@mobile/ },
    ...(all
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@flow/ },
          { name: 'webkit', use: { ...devices['Desktop Safari'] }, grep: /@flow/ },
          { name: 'iphone14', use: { ...devices['iPhone 14'] }, grep: /@mobile/ },
        ]
      : []),
  ],
});
