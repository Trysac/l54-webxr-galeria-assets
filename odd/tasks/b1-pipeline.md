# Asset pipeline

Objective: Optimised glb, USDZ and xr-asset.v1 with budgets and validators (L54 §3, §4).
Branch: `main`
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 L54 §3 pipeline and budgets
- S2 L54 §4 xr-asset.v1

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | 12 L35 sources with SHA-256 | S1 | inline | done | 761635e |
| T2 | gltf-transform, Khronos validator, budgets | S1 | inline | done | 761635e |
| T3 | USDZ writer + USD validators | S1 | inline | done | 761635e |
| T4 | Posters and OG cards rendered by the component | S1 | inline | done | 761635e |
| T5 | KTX2 textures | S1 | inline | dropped (ADR 0004: palette textures) |  |
