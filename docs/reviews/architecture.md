# Architecture and spec review — resolutions

Reviewer: independent agent, read-only, against the protocol, the wave 2 instructions, the common
sheet and the L54 sheet. Verdict: product conforming; closure items pending at review time.

| ID    | Sev    | Finding                                                       | Resolution                                                                                              |
| ----- | ------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| AR-1  | Medium | `showcase.config.ts` (common §5) not committed                | Fixed: zod-validated config read by i18n and the layout                                                 |
| AR-2  | Medium | Tracking claimed reviews done; README linked missing docs     | Fixed: `docs/reviews/`, development report, devlog sessions and phases, tracking updated with commits   |
| AR-3  | Medium | No external link check (lychee role)                          | Fixed: `scripts/check-links.ts` in `make ci` (skipped offline)                                          |
| AR-4  | Medium | One visual capture only                                       | Fixed: 3D capture of each of the 12 assets (0.5 %) and the gallery per locale and theme (0.1 %)         |
| AR-5  | Medium | AR test lacked move/rotate; no hand test; ADR 0008 overstated | Fixed: two-finger scale and rotate with the 4× cap, hand-pinch select in VR; ADR 0008 matches the tests |
| AR-6  | Low    | Toolchain newer than the sheet, no ADR                        | Fixed: ADR 0009                                                                                         |
| AR-7  | Low    | `simplify` skipped and reduction below target without ADR     | Fixed: ADR 0004 covers both                                                                             |
| AR-8  | Low    | Public site linked the private repository                     | Fixed: repository links hidden while `repoPublic` is false (showcase config)                            |
| AR-9  | Low    | `status: production-ready` before deploy                      | Fixed: `beta` until deploy and the real-device pass                                                     |
| AR-10 | Low    | No WebKit/iPhone evidence                                     | Fixed: `make e2e` runs WebKit and iPhone 14 by default; Firefox needs-miguel (blocked on this laptop)   |
| AR-11 | Low    | ADR 0001 file name differs from the sheet                     | Fixed: `0001-three-sin-motor.md`                                                                        |
| AR-12 | Low    | project-release and factory metrics not final                 | Fixed: regenerated after the devlog, committed with the tag                                             |
| AR-13 | Info   | No instancing in the VR room; fps unmeasured                  | Accepted for 12 low-poly models; fps on Quest is a handoff item                                         |
| AR-14 | Info   | `engine.ts` is large                                          | Accepted for v1; split AR, VR and 3D after the real-device pass (roadmap)                               |
