# Architecture

```mermaid
flowchart LR
  BL[L35 Low-Poly Sampler\nv1.0.0 glb] --> GT[scripts/assets\ngltf-transform + validator]
  GT --> GLB[(glb + USDZ + AVIF)]
  GT --> J[(xr-asset.v1 JSON)]
  subgraph pkg[packages/xr-asset-viewer]
    CAP[capabilities] --> AR[AR session\nhit-test, anchors, light]
    CAP --> VR[VR room\nteleport, snap turn, grab]
    CAP --> V3[3D orbit]
    CAP --> QL[Quick Look link]
  end
  GLB & J --> SITE[apps/site Astro\nEN/ES, static]
  pkg --> SITE
  pkg -->|npm| L55[L55 shop]
  SITE --> CF[Cloudflare Pages\nxr.PORTFOLIO_DOMAIN]
```

- **Pure core, thin adapters.** Capability detection, gesture and orbit maths, room layout,
  snap turn, USDA writing and the ZIP format are pure functions with unit tests. three.js, WebXR
  and the DOM are confined to `engine.ts` and the elements, covered by e2e and IWER sessions.
- **Lazy engine.** `viewer.ts` imports `engine.ts` with `import()`; Vite splits three.js into that
  chunk. `check-dist.ts` fails the build if a viewer page stops loading it lazily.
- **Static everything.** The site is prerendered; numbers on pages come from the pipeline JSON and
  `evidence/`; there is no server or tracking.
- **Locomotion moves the room** (ADR 0005); **XR input from session events**, per handedness.

Ports: 25400 dev, 25401 e2e server, 25402 Lighthouse, 25403 posters, 25404 eval, 25405 README
shots, 25409 Lighthouse debugging port.
