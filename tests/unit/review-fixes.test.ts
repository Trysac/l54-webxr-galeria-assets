import { describe, expect, it } from 'vitest';
import { parseCatalog, safeUrl } from '../../packages/xr-asset-viewer/src/url.ts';
import { arInit, VR_INIT } from '../../packages/xr-asset-viewer/src/session-init.ts';
import { normalMatrix } from '../../scripts/assets/build.ts';

describe('URL allow-list (security review SR-4)', () => {
  it('keeps http(s), blob and relative URLs', () => {
    expect(safeUrl('/assets/a.glb')).toBe('/assets/a.glb');
    expect(safeUrl('a.glb')).toBe('a.glb');
    expect(safeUrl('https://cdn.example/a.glb')).toBe('https://cdn.example/a.glb');
    expect(safeUrl('blob:https://x/1')).toBe('blob:https://x/1');
  });
  it('drops javascript:, data: and empty values', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl(' JavaScript:alert(1)')).toBe('');
    expect(safeUrl('data:text/html,x')).toBe('');
    expect(safeUrl('')).toBe('');
    expect(safeUrl(null)).toBe('');
    expect(safeUrl('http://[bad')).toBe('');
  });
  it('validates the room catalog shape and resolves entries against it', () => {
    const base = 'https://site.example/assets/room.json';
    expect(parseCatalog([{ src: 'a.glb', label: 'A' }], base)).toEqual([
      { src: 'https://site.example/assets/a.glb', label: 'A' },
    ]);
    expect(parseCatalog([{ src: 'b.glb' }], base)[0]?.label).toBe('');
    expect(() => parseCatalog({ src: 'a.glb' }, base)).toThrow(/array/);
    expect(() => parseCatalog([{ src: 'javascript:1' }], base)).toThrow(/safe src/);
    expect(() => parseCatalog([null], base)).toThrow(/safe src/);
  });
});

describe('session options (code review CR-2)', () => {
  it('AR needs hit-test and offers the overlay on the given root', () => {
    const root = {} as HTMLElement;
    const init = arInit(root);
    expect(init.requiredFeatures).toEqual(['hit-test']);
    expect(init.optionalFeatures).toContain('dom-overlay');
    expect(init.domOverlay?.root).toBe(root);
    expect(VR_INIT.optionalFeatures).toContain('hand-tracking');
  });
});

describe('USDZ normal matrix (code review CR-14)', () => {
  const col = (sx: number, sy: number, sz: number) => [
    sx,
    0,
    0,
    0,
    0,
    sy,
    0,
    0,
    0,
    0,
    sz,
    0,
    0,
    0,
    0,
    1,
  ];
  it('identity stays identity', () => {
    const { det, n } = normalMatrix(col(1, 1, 1));
    expect(det).toBe(1);
    [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => {
      expect(n[i]).toBeCloseTo(v);
    });
  });
  it('non-uniform scale divides normals by the scale', () => {
    const { det, n } = normalMatrix(col(2, 1, 1));
    expect(det).toBe(2);
    expect(n[0]).toBeCloseTo(0.5);
    expect(n[4]).toBeCloseTo(1);
  });
  it('a mirror has a negative determinant (winding is flipped)', () => {
    expect(normalMatrix(col(-1, 1, 1)).det).toBe(-1);
    expect(normalMatrix(col(0, 1, 1)).n.every((v) => v === 0)).toBe(true);
  });
});
