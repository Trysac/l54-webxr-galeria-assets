# Component: detection, 3D, Quick Look

Objective: <xr-asset-viewer> with lazy three.js (L54 §2, §5).
Branch: `main`
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 L54 §3 capability order
- S2 L54 §5 attributes and events

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | Capability detection and buttons | S1 | inline | done | 761635e |
| T2 | 3D orbit with keyboard and reduced motion | S2 | inline | done | 761635e |
| T3 | Quick Look link | S1 | inline | done | 761635e |
| T4 | npm build | S2 | inline | done | 581724a |
