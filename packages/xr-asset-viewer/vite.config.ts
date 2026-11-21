import { defineConfig } from 'vite';

/**
 * npm build of the component: ES module entry without three.js; the engine chunk (three.js,
 * GLTFLoader, meshopt decoder) is split out and imported on first use. lit and three stay
 * external for npm consumers, who dedupe them with their own copies.
 */
export default defineConfig({
  root: import.meta.dirname,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'xr-asset-viewer.js' },
    rollupOptions: {
      external: [/^lit/, /^three/],
    },
  },
});
