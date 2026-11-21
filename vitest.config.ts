import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'packages/**/*.test.ts'],
    environment: 'node',
    maxWorkers: 2,
    coverage: {
      provider: 'v8',
      // Pure logic only (common sheet §6: ≥ 90 %). The three.js engine and the Lit element are
      // covered by the e2e and IWER suites, the pipeline drivers by `assets:check` in make ci.
      include: [
        'packages/xr-asset-viewer/src/capabilities.ts',
        'packages/xr-asset-viewer/src/measure.ts',
        'packages/xr-asset-viewer/src/orbit.ts',
        'packages/xr-asset-viewer/src/room.ts',
        'packages/xr-asset-viewer/src/i18n.ts',
        'packages/xr-asset-viewer/src/url.ts',
        'packages/xr-asset-viewer/src/session-init.ts',
        'packages/tokens/src/contrast.ts',
        'scripts/assets/zip.ts',
        'scripts/assets/usdz.ts',
        'apps/site/src/lib/**/*.ts',
        'apps/site/src/i18n/**/*.ts',
      ],
      exclude: ['**/*.test.ts'],
      reporter: ['text', 'text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
