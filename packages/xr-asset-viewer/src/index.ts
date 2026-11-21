/**
 * @trysac/xr-asset-viewer — registers <xr-asset-viewer> and <xr-showroom>. three.js is not in this
 * entry: it loads with `import()` the first time a viewer opens (L54 §5).
 */
export { XRAssetViewer, env } from './viewer.ts';
export { XRShowroom } from './showroom.ts';
export { detectCapabilities, type Capabilities, type Mode } from './capabilities.ts';
export { clampScale, parseRealSize, formatSize, DEFAULT_LIMITS } from './measure.ts';
