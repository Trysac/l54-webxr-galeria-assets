# Changelog

## [1.0.0] — 2026-11-21

### Added

- `<xr-asset-viewer>` and `<xr-showroom>` (Lit 3, lazy three.js r187): capability detection, 3D
  orbit with keyboard, WebXR AR (hit-test, place and move, two-finger turn and scale, anchors,
  light estimation, contact shadow, photo), WebXR VR room (teleport, snap turn, grab with
  controllers or hands), AR Quick Look link.
- Asset pipeline: 12 CC0 assets from L35 v1.0.0, gltf-transform (quantize, meshopt, lossless WebP),
  Khronos validator, own USDZ writer checked with the Pixar USD validators, posters rendered by the
  component.
- Bilingual Astro site: gallery with kit filter, asset pages, VR room, component docs, how it is
  made, licences, privacy, accessibility; sitemap, robots, llms.txt, Open Graph cards.
- Local gates: `make ci`, `make e2e` (Playwright, axe, IWER sessions), `make eval` (first frame on
  slow 4G, Lighthouse), devlog and development report.

### Changed after the independent reviews

- XR sessions are requested inside the click (user activation); the AR photo is read inside the XR
  frame; overlay controls and gestures no longer place the model; sessions always clean up.
- URL allow-list for the element's attributes and the room catalog; `worker-src 'self'`.
- `showcase.config.ts`, external link check, 16 visual captures, IWER sessions in `make ci`.
