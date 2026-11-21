# ADR-0004 — Meshopt and lossless WebP instead of KTX2; CSP additions

- Status: accepted · Date: 2026-11-21

## Context

The sheet lists KTX2/ETC1S textures (Basis transcoder in a worker, wasm) and meshopt geometry. Our
models use one 256 × 256 palette texture sampled with NEAREST: ETC1S would shift the palette
colours, and the transcoder alone outweighs every texture in the gallery.

## Decision

Geometry: KHR_mesh_quantization + EXT_meshopt_compression (decoder self-hosted inside three.js).
Texture: EXT_texture_webp, lossless (the same pixels, 4.5 KB instead of 15.6 KB PNG). CSP stays
strict and hashed; it adds only `'wasm-unsafe-eval'` to `script-src` (the meshopt decoder is
WebAssembly, decoded on the main thread, so `worker-src` stays `'self'`) and `blob:` to `img-src`
and `connect-src` (GLTFLoader unpacks embedded images through blob URLs and ImageBitmapLoader
fetches them). No `simplify` step: the models have 68–336 triangles and simplification would merge
palette seams for no visible gain. `frame-ancestors` is set by `_headers` on Cloudflare Pages.

## Consequences

glb files shrink by 65 % (61 % after gzip on the wire), below the ≥ 70 % hoped for in L54 §11
because the texture dominates such small models; the figure is reported as measured.
