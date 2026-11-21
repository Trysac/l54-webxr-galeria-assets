import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'packages/**/*.test.ts'],
    environment: 'node',
    maxWorkers: 2,
    coverage: {
      provider: 'v8',
      // Pure code only; Astro-bound helpers (site, paths, search-index, evidence) are covered by build + e2e.
      include: [
        'packages/audit/score.ts',
        'packages/audit/schema.ts',
        'apps/site/src/lib/**/*.ts',
        'packages/tokens/src/**/*.ts',
      ],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
