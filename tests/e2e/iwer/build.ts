/** Bundles tests/e2e/iwer/entry.ts into .cache/iwer.js (IIFE) for page.addInitScript. */
import { join } from 'node:path';
import { build } from 'vite';

const root = join(import.meta.dirname, '..', '..', '..');
await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    outDir: join(root, '.cache', 'iwer'),
    emptyOutDir: true,
    lib: {
      entry: join(import.meta.dirname, 'entry.ts'),
      formats: ['iife'],
      name: 'IWERHarness',
      fileName: () => 'iwer.js',
    },
    minify: false,
  },
});
console.log('built .cache/iwer/iwer.js');
