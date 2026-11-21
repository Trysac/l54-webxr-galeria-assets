# Contributing

- Node 24 through `corepack pnpm` (pnpm downloads it for this project), Python tools in
  `.tools/venv` (`make setup`). Ports 25400–25499 on 127.0.0.1 only.
- Conventional Commits in English; `main` only, merged after `make ci` is green (pre-push hook).
- Numbers on pages come from the pipeline JSON or `evidence/`; never type them.
- New asset: `scripts/assets/catalog.ts` + glb in `assets/source/`, then `make assets posters`.
- Every session, error and validation run goes to `devlog/` (schema `devlog.v1`).
