# Tests: IWER, e2e, a11y, visual, performance

Objective: Automated XR sessions and the common test layers (L54 §7, common §6).
Branch: `main`
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 L54 §7 IWER sessions
- S2 Common §6 layers

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | IWER harness with floor SEM | S1 | inline | done | 581724a |
| T2 | Unit tests ≥ 90 % | S2 | inline | done | 581724a |
| T3 | e2e + axe + keyboard + visual | S2 | inline | done | 581724a |
| T4 | Lighthouse and first-frame eval | S2 | inline | done | 2b8c5c4 |
| T5 | Real devices: Android AR, Quest VR, iPhone Quick Look, fps | S1 | user | needs-miguel (handoff items 1-3) |  |
