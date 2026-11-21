/**
 * The xr-asset.v1 files written by the pipeline (apps/site/src/content/assets/*.json) and the
 * pipeline report, bundled at build time with Vite's import.meta.glob and validated with the
 * shared zod schema.
 */
import report from '../../../../assets/report.json';
import { xrAsset, type XRAsset } from './schema.ts';

const files = import.meta.glob<unknown>('../content/assets/*.json', { eager: true, import: 'default' });

const KIT_ORDER = { NAT: 0, SIE: 1, CMP: 2 } as const;

export function parseAssets(raw: unknown[]): XRAsset[] {
  return raw
    .map((r) => xrAsset.parse(r))
    .sort((a, b) => KIT_ORDER[a.kit] - KIT_ORDER[b.kit] || a.id.localeCompare(b.id));
}

export function loadAssets(): XRAsset[] {
  return parseAssets(Object.values(files));
}

export interface PipelineReport {
  totals: {
    assets: number;
    bytes_source: number;
    bytes: number;
    reduction_pct: number;
    gzip_reduction_pct: number;
    usdz_bytes: number;
  };
}

export function loadReport(): PipelineReport {
  return report as PipelineReport;
}
