# Asset pipeline

`make assets` (`node scripts/assets/build.ts`) turns the 12 source glb files into what the site
serves. `make ci` re-runs it in memory with `--check` and fails if any committed output differs or
a budget is exceeded.

```mermaid
flowchart LR
  SRC[assets/source/*.glb\nL35 v1.0.0 LOD0] --> GT[gltf-transform\ndedup · prune · weld\nquantize · meshopt\npalette → lossless WebP]
  GT --> V{Khronos validator\n0 errors, 0 warnings}
  V --> GLB[(apps/site/public/assets/*.glb)]
  SRC --> USD[usdz.ts\nUSDA + palette PNG\nstored ZIP, 64-byte aligned]
  USD --> UV{USD validators\n+ Quick Look rules}
  UV --> USDZ[(*.usdz)]
  GLB --> J[(content/assets/*.json\nxr-asset.v1 with stats)]
  GLB --> P[posters.ts\nthe component in headless Chromium]
  P --> AVIF[(*.avif posters, og/*.png)]
```

## Steps

1. **Source.** The LOD0 glb of each asset, exported by L35 v1.0.0 (Blender 4.5 LTS). The SHA-256 of
   every source file is written into its xr-asset.v1 record.
2. **Optimise** (gltf-transform 4.5): `dedup`, `prune`, `weld`, `quantize` (positions 14 bits,
   normals 8, UVs 16; KHR_mesh_quantization), `meshopt` (EXT_meshopt_compression, level high) and
   `textureCompress` to lossless WebP with a 1024 px cap. No `simplify`: the models are already
   between 68 and 336 triangles and simplification would merge palette seams.
3. **Validate.** Khronos glTF validator on every output: any error or warning stops the build.
4. **USDZ.** Written by `usdz.ts` from the source mesh (world transforms applied, `st` flipped),
   then checked by `check_usdz.py` with every Pixar USD validator and the Quick Look rules.
5. **Stats.** Triangles, bytes, textures and materials are measured on the output and written into
   `apps/site/src/content/assets/<id>.json`; nothing is typed by hand.
6. **Posters.** `make posters` renders each asset with the real component (reduced motion, fixed
   orbit) and encodes 800 × 800 AVIF posters with a transparent background and 1200 × 630 cards.

## Budgets (L54 §3)

| Per asset  | Limit  | Largest in the pack |
| ---------- | ------ | ------------------- |
| Triangles  | 15,000 | 336                 |
| glTF bytes | 1.5 MB | 14.3 KB             |
| Materials  | 2      | 1                   |
| Textures   | 3      | 1                   |

## Results

`assets/report.json` (bytes before and after, gzip sizes, validator counts per asset). Totals:
323,520 → 113,404 bytes (−64.9 %), 60.7 % less after gzip. The expected ≥ 70 % reduction (L54 §11)
is not reached because one 256 × 256 palette texture dominates such small models (ADR 0004).
