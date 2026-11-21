# ADR-0002 — AR Quick Look on iOS with a USDZ written by the pipeline

- Status: accepted · Date: 2026-11-21

## Context

Safari on iPhone and iPad exposes no WebXR AR; AR Quick Look opens a USDZ from `<a rel="ar">`. The
sheet suggests three.js's USDZExporter in Node (needs a DOM canvas for textures) or Apple's
`usdzconvert` (macOS only, not usable in local CI on Windows).

## Decision

`scripts/assets/usdz.ts` writes the USDZ directly: one USDA layer (Y up, metres, triangles, vertex
normals, `st` UVs, one UsdPreviewSurface reading the palette PNG) packed in a stored ZIP with every
file aligned to 64 bytes. Pixar's own validators (usd-core 26.11, `UsdValidation`, 30 validators)
plus the Quick Look rules (PNG/JPEG only, layer first) run in `make ci`.

## Consequences

- Deterministic bytes, no browser or macOS needed; the validators caught a real type error
  (`inputs:varname` must be a string) before any device saw the file.
- Real-device check on an iPhone is `needs-miguel` (handoff).
