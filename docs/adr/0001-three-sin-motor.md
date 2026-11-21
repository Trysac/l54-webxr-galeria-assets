# ADR-0001 — three.js inside a Lit web component, no game engine

- Status: accepted · Date: 2026-11-21 · File name as in the L54 sheet (§10)

## Context

L54 needs AR, VR and a 3D view of single low-poly models in the browser, embeddable in other sites
(L55's "View in your space"). Unity or Unreal WebGL builds weigh tens of megabytes; `<model-viewer>`
covers 3D and AR but not a VR room, hand input or our pipeline budgets.

## Decision

`<xr-asset-viewer>` and `<xr-showroom>` are Lit 3 custom elements. The element renders the poster,
the data and only the buttons the device supports (capability order of L54 §3). three.js (r187,
WebGLRenderer, GLTFLoader, meshopt decoder) lives in one chunk loaded with `import()` the first time
a viewer opens. Pure logic (capabilities, gestures, orbit, room layout, snap turn) sits in modules
without three.js and is unit-tested.

## Consequences

- Arrival cost on a viewer page: 12 KB gzip of JavaScript; opened: 174 KB (budget 180 KB).
- The component builds as an npm package (lit and three as dependencies, 11 KB of own code).
- No physics, no scene editor: out of scope for v1.
