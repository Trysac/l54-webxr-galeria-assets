# ADR-0007 — Code MIT, models CC0; repository private; npm publication pending

- Status: accepted (revisable-por-miguel) · Date: 2026-11-21

## Context

Wave 2 sets code MIT and models CC0. Miguel's rule keeps every portfolio repository private during
development. Publishing `@trysac/xr-asset-viewer` on npm needs his account.

## Decision

`LICENSE` (MIT) for code, `LICENSE-ASSETS` (CC0 1.0) for models, USDZ, posters and Open Graph
cards. The repository stays private; `portfolio.yaml` has no repo link and `draft: true`. The
package builds and packs locally (`packages/xr-asset-viewer/dist/`); `npm publish` is a handoff
item. Marker: `revisable-por-miguel`.

## Consequences

The site and the component can be shared without exposing the repository.
