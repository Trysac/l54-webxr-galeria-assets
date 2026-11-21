# XR Showroom (l54-webxr-galeria-assets)

WebXR gallery of the L35 low-poly assets: 3D, AR, Quick Look and a VR room from one web component.
This file is context for coding agents, not a security boundary.

Tracking: follow seguimiento-v2 (Trysac/00c-mirador/standard/seguimiento-v2.md). Keep
mirador.yaml, STATE.md and odd/tasks/*.md in that shape and update them with the state. Anything
that needs Miguel is `needs-miguel`.

## Hard rules

- Numbers shown come from `assets/report.json`, the xr-asset.v1 JSON or `evidence/`; never typed.
- three.js stays out of the element's entry (`import()` only); `check-dist.ts` enforces it.
- CSP stays hashed: no `'unsafe-inline'`; only the additions of ADR 0004.
- Edit files with the editor, not shell heredocs (backslash escapes get rewritten: E005 in L35).
- No Docker. Validation is local: `make ci` (or `pnpm run ci`), `make e2e`, `make eval`.
- Every session, error and validation goes to `devlog/` (schema `devlog.v1`).
- Code, docs and commits in English, Conventional Commits, no co-author trailers.

## Commands

`pnpm dev` (25400) · `pnpm build` · `pnpm run ci` · `pnpm e2e` · `pnpm eval` · `pnpm assets:build`
· `pnpm assets:posters` · `pnpm devlog:report` · `make doctor`.
