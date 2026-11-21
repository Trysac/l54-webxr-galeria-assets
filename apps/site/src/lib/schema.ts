/**
 * xr-asset.v1 (L54 §4) with two documented additions (ADR 0003): `kit` and `source` (provenance:
 * the L35 file and tag the asset was optimised from), plus `stats.bytes_source`. Shared by the
 * pipeline (writer), the Astro content collection (reader) and the tests.
 */
import { z } from 'zod';

const i18n = z.object({ es: z.string().min(1), en: z.string().min(1) });

/** L54 §3 budgets per asset; the pipeline and CI fail when one is exceeded. */
export const BUDGET = {
  triangles: 15_000,
  bytes: 1_500_000,
  materials: 2,
  textures: 3,
} as const;

export const xrAsset = z.object({
  schema: z.literal('xr-asset.v1'),
  id: z.string().regex(/^[a-z0-9-]+$/),
  family: z.enum(['L35', 'L36', 'L37']),
  kit: z.enum(['NAT', 'SIE', 'CMP']),
  name: i18n,
  alt: i18n,
  files: z.object({
    glb: z.string().regex(/^assets\/[a-z0-9-]+\.glb$/),
    usdz: z.string().regex(/^assets\/[a-z0-9-]+\.usdz$/),
    poster: z.string().regex(/^assets\/[a-z0-9-]+\.avif$/),
  }),
  stats: z.object({
    triangles: z.number().int().positive().max(BUDGET.triangles),
    bytes: z.number().int().positive().max(BUDGET.bytes),
    bytes_source: z.number().int().positive(),
    textures: z.number().int().min(0).max(BUDGET.textures),
    materials: z.number().int().min(1).max(BUDGET.materials),
  }),
  real_size_m: z.object({
    x: z.number().positive(),
    y: z.number().positive(),
    z: z.number().positive(),
  }),
  license: z.string().min(1),
  pack_url: z.url(),
  source: z.object({
    file: z.string(),
    repo: z.url(),
    tag: z.string(),
    sha256: z.string().length(64),
  }),
});

export type XRAsset = z.infer<typeof xrAsset>;
