# ADR-0003 — The 12 assets come from the L35 Low-Poly Sampler; xr-asset.v1 additions

- Status: accepted (revisable-por-miguel) · Date: 2026-11-21

## Context

L54 §2 asks for 4 assets per R5 family (L35 environments, L36 props, L37 characters). Only L35
exists (v1.0.0, CC0). The sheet's fallback is 12 CC0 Kenney assets; using our own assets keeps the
showcase coherent and avoids third-party credits.

## Decision

12 variant-a assets from the three L35 kits: nature (NAT), highland village (SIE) and camp (CMP),
4 each, copied as LOD0 glb into `assets/source/` with their SHA-256 and the L35 tag. `xr-asset.v1`
keeps every field of L54 §4 and adds `kit`, `source` (file, repo, tag, sha256) and
`stats.bytes_source`. Marker: `revisable-por-miguel`.

## Consequences

When L36 and L37 ship, they replace 8 of the 12 by editing `scripts/assets/catalog.ts` only.
