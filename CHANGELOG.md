# Changelog

## [1.0.3] — 2026-11-22

### Fixed

- The gallery CSP (`apps/site/astro.config.ts`) allows Cloudflare Web Analytics, the cookieless beacon that Cloudflare
  Pages injects into every page: `script-src` adds `https://static.cloudflareinsights.com` and `connect-src` adds
  `https://cloudflareinsights.com`. Nothing else is loosened; `scripts/check-dist.ts` pins both hosts.

## [1.0.2] — 2026-11-22

### Added

- The gallery is live on Cloudflare Pages: https://xr.josemiguelgomez.dev (built with `SITE_URL` set to that origin; `check:dist` ok).
- `portfolio.yaml` `links.demo` points to it.

## [1.0.1] — 2026-11-21

UI/UX audit ([report](docs/reviews/ux-audit-2026-11-21.md)).

### Fixed

- The component code sample can take keyboard focus and has a name (axe `scrollable-region-focusable`).
- Every standalone link is at least 44 × 44 px (brand, nav, skip link, hero, footer, VR room list).
- The mobile header uses two rows instead of four.
- The 404 page carries the site header and says what happened in both languages.

### Changed

- README opens with light and dark captures for desktop and mobile.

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
