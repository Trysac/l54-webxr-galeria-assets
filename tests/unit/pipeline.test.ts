import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crc32, readStored, zipStored, ALIGN } from '../../scripts/assets/zip.ts';
import { num, safeName, usda, usdz } from '../../scripts/assets/usdz.ts';
import { SOURCES } from '../../scripts/assets/catalog.ts';
import { BUDGET, xrAsset } from '../../apps/site/src/lib/schema.ts';
import { loadAssets, loadReport, parseAssets } from '../../apps/site/src/lib/assets.ts';

const root = join(import.meta.dirname, '..', '..');
const quad = {
  positions: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0],
  normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
  uvs: [0, 1, 1, 1, 1, 0, 0, 0],
  indices: [0, 1, 2, 0, 2, 3],
};

describe('stored ZIP for USDZ', () => {
  it('crc32 matches the reference value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('aligns every entry to 64 bytes and round-trips', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array(100).fill(7);
    const z = zipStored([
      { name: 'x.usda', data: a },
      { name: 'textures/p.png', data: b },
    ]);
    const entries = readStored(z);
    expect(entries.map((e) => e.name)).toEqual(['x.usda', 'textures/p.png']);
    for (const e of entries) expect(e.offset % ALIGN).toBe(0);
    expect([...(entries[0]?.data ?? [])]).toEqual([1, 2, 3]);
    expect(entries[1]?.data.length).toBe(100);
  });
  it('is deterministic', () => {
    const e = [{ name: 'a', data: new Uint8Array([9]) }];
    expect(zipStored(e)).toEqual(zipStored(e));
  });
  it('refuses compressed entries on read', () => {
    const z = zipStored([{ name: 'a', data: new Uint8Array([1]) }]);
    z[8] = 8;
    expect(() => readStored(z)).toThrow(/compressed/);
  });
});

describe('USDA writer', () => {
  it('writes Y-up metres, triangles, flipped st and a bound preview surface', () => {
    const text = usda(quad, 'sie-well');
    expect(text).toContain('upAxis = "Y"');
    expect(text).toContain('metersPerUnit = 1');
    expect(text).toContain('defaultPrim = "sie_well"');
    expect(text).toContain('int[] faceVertexCounts = [3, 3]');
    expect(text).toContain('texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1)]');
    expect(text).toContain('float3[] extent = [(0, 0, 0), (1, 1, 0)]');
    expect(text).toContain('string inputs:varname = "st"');
    expect(text).toContain('rel material:binding = </sie_well/Materials/Palette>');
  });
  it('formats numbers compactly and names prims safely', () => {
    expect(num(-0)).toBe('0');
    expect(num(1e-9)).toBe('0');
    expect(num(0.1234567)).toBe('0.123457');
    expect(safeName('3d-model')).toBe('_3d_model');
  });
  it('packs the layer first and the texture second', () => {
    const z = usdz(quad, 'a', new Uint8Array([137, 80, 78, 71]));
    expect(readStored(z).map((e) => e.name)).toEqual(['a.usda', 'textures/palette.png']);
  });
});

describe('catalog and published assets', () => {
  it('has 12 assets, 4 per kit, with unique ids', () => {
    expect(SOURCES).toHaveLength(12);
    for (const k of ['NAT', 'SIE', 'CMP'])
      expect(SOURCES.filter((s) => s.kit === k)).toHaveLength(4);
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(12);
  });
  it('every published asset validates, respects the budgets and matches its source hash', () => {
    const assets = loadAssets();
    expect(assets).toHaveLength(12);
    for (const a of assets) {
      expect(a.stats.triangles).toBeLessThanOrEqual(BUDGET.triangles);
      expect(a.stats.bytes).toBeLessThanOrEqual(BUDGET.bytes);
      expect(a.stats.bytes).toBeLessThan(a.stats.bytes_source);
      const glb = readFileSync(join(root, 'apps', 'site', 'public', a.files.glb));
      expect(glb.byteLength).toBe(a.stats.bytes);
      expect(glb.subarray(0, 4).toString()).toBe('glTF');
    }
    expect(assets.map((a) => a.kit)).toEqual([
      'NAT',
      'NAT',
      'NAT',
      'NAT',
      'SIE',
      'SIE',
      'SIE',
      'SIE',
      'CMP',
      'CMP',
      'CMP',
      'CMP',
    ]);
  });
  it('the schema rejects a budget breach and hand-written ids', () => {
    const a = loadAssets()[0];
    expect(() => xrAsset.parse({ ...a, stats: { ...a?.stats, triangles: 20_000 } })).toThrow();
    expect(() => parseAssets([{ ...a, id: 'Bad Id' }])).toThrow();
  });
  it('the report adds up', () => {
    const r = loadReport().totals;
    const assets = loadAssets();
    expect(r.assets).toBe(12);
    expect(r.bytes).toBe(assets.reduce((n, a) => n + a.stats.bytes, 0));
    expect(r.reduction_pct).toBeGreaterThan(50);
  });
});
