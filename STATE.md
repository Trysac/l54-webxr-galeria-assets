# XR Showroom — state

Last update: 2026-11-21 (v1.0.1: UI/UX audit fixes, see docs/reviews/ux-audit-2026-11-21.md; private repository)
Phase: F6 — v1.0.0 built and validated; waiting on Miguel for devices, deploy and npm

## Waiting on Miguel
- Real-device AR (Android ARCore), VR (Quest) and Quick Look (iPhone) passes, with fps (since 2026-11-21; ref odd/tasks/b4-tests.md T5)
- Cloudflare token + domain to deploy the gallery (since 2026-11-21; ref odd/tasks/b5-release.md T4)
- npm publication of @trysac/xr-asset-viewer (since 2026-11-21; ref odd/tasks/b5-release.md T5)
- English review, Firefox e2e run, Resonar release text, video clips (since 2026-11-21; ref odd/tasks/b5-release.md T6, T7, T8)
- Repository visibility (stays private by rule) (since 2026-11-21; ref odd/tasks/b5-release.md T9)

## Blocked
none

## Next step
- Miguel: docs/handoff/miguel-checklist.md (devices first, then deploy and npm).

## Blocks
| Block | Content | Status | Verify |
|---|---|---|---|
| B0 | Repository, template reuse from L51, gates, devlog | done | `make doctor` |
| B1 | Asset pipeline, budgets, validators, USDZ | done | `pnpm assets:check` |
| B2 | Component: capabilities, 3D view, Quick Look | done | `pnpm test` |
| B3 | AR and VR sessions | done | `make e2e` |
| B4 | IWER, e2e, a11y, visual and performance tests | done (real devices needs-miguel) | `make e2e` |
| B5 | Site EN/ES, docs, reviews, release v1.0.0 | done | `make ci` |
