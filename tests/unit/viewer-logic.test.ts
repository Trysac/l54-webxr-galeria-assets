import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  detectCapabilities,
  type XRLike,
} from '../../packages/xr-asset-viewer/src/capabilities.ts';
import {
  applyGesture,
  clampScale,
  DEFAULT_LIMITS,
  formatLength,
  formatSize,
  parseLimits,
  parseRealSize,
  twoFinger,
} from '../../packages/xr-asset-viewer/src/measure.ts';
import {
  applyDrag,
  applyKey,
  applyWheel,
  autoRotate,
  cameraPosition,
  initialOrbit,
  MAX_PITCH,
  MAX_ZOOM,
  MIN_PITCH,
  MIN_ZOOM,
} from '../../packages/xr-asset-viewer/src/orbit.ts';
import {
  fitOnPedestal,
  floorHit,
  pedestalLayout,
  snapTurn,
  SNAP_ANGLE,
} from '../../packages/xr-asset-viewer/src/room.ts';
import { pickLang, STRINGS, tr } from '../../packages/xr-asset-viewer/src/i18n.ts';

const xr = (ar: boolean, vr: boolean): XRLike => ({
  isSessionSupported: (m) => Promise.resolve(m === 'immersive-ar' ? ar : vr),
});

describe('capability detection (L54 §3 order)', () => {
  it('offers AR, then VR, then 3D on a Quest-like browser', async () => {
    const c = await detectCapabilities({ xr: xr(true, true), quickLook: false });
    expect(c.modes).toEqual(['ar', 'vr', '3d']);
  });
  it('falls back to Quick Look when there is no WebXR AR', async () => {
    const c = await detectCapabilities({ xr: undefined, quickLook: true });
    expect(c.modes).toEqual(['quick-look', '3d']);
  });
  it('never offers Quick Look when WebXR AR works', async () => {
    const c = await detectCapabilities({ xr: xr(true, false), quickLook: true });
    expect(c.modes).toEqual(['ar', '3d']);
  });
  it('treats a throwing isSessionSupported as unsupported', async () => {
    const broken: XRLike = { isSessionSupported: () => Promise.reject(new Error('SecurityError')) };
    expect((await detectCapabilities({ xr: broken })).modes).toEqual(['3d']);
  });
  it('offers nothing but the poster without WebGL', async () => {
    const c = await detectCapabilities({ xr: xr(true, true), quickLook: true, webgl: false });
    expect(c.modes).toEqual(['quick-look']);
    expect(c.ar || c.vr).toBe(false);
  });
});

describe('scale, size and gestures', () => {
  it('clamps scale to 0.25×–4× by default', () => {
    expect(clampScale(10)).toBe(4);
    expect(clampScale(0.01)).toBe(0.25);
    expect(clampScale(Number.NaN)).toBe(1);
    expect(DEFAULT_LIMITS).toEqual({ min: 0.25, max: 4 });
  });
  it('parses limits defensively', () => {
    expect(parseLimits('0.5', '2')).toEqual({ min: 0.5, max: 2 });
    expect(parseLimits('3', '1')).toEqual({ min: 1, max: 3 });
    expect(parseLimits('x', '-1')).toEqual({ min: 0.25, max: 4 });
    expect(parseLimits(null, undefined)).toEqual({ min: 0.25, max: 4 });
  });
  it('parses real-size and rejects malformed values', () => {
    expect(parseRealSize('1.2 0.5 2')).toEqual({ x: 1.2, y: 0.5, z: 2 });
    expect(parseRealSize('1 2')).toBeNull();
    expect(parseRealSize('1 0 2')).toBeNull();
    expect(parseRealSize('')).toBeNull();
  });
  it('formats lengths per locale', () => {
    expect(formatLength(0.45, 'en')).toBe('45 cm');
    expect(formatLength(1.5, 'en')).toBe('1.50 m');
    expect(formatLength(1.5, 'es')).toBe('1,50 m');
    expect(formatSize({ x: 2, y: 1, z: 0.5 }, 2, 'en')).toBe('4.00 m × 1.00 m × 2.00 m');
  });
  it('pinch doubles the scale and a twist turns the model', () => {
    const start = twoFinger({ x: 0, y: 0 }, { x: 100, y: 0 });
    const now = twoFinger({ x: 0, y: 0 }, { x: 0, y: 200 });
    const r = applyGesture(start, now, 1, 0);
    expect(r.scale).toBeCloseTo(2);
    expect(r.yaw).toBeCloseTo(-Math.PI / 2);
  });
  it('gesture scale always stays within the limits (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.1, max: 1000, noNaN: true }),
        fc.double({ min: 0.1, max: 1000, noNaN: true }),
        (a, b) => {
          const r = applyGesture({ distance: a, angle: 0 }, { distance: b, angle: 3 }, 1, 0);
          return r.scale >= 0.25 && r.scale <= 4 && Math.abs(r.yaw) <= Math.PI;
        },
      ),
    );
  });
  it('a zero-distance start keeps the scale', () => {
    expect(
      applyGesture({ distance: 0, angle: 0 }, { distance: 5, angle: -3.5 }, 1.5, 0).scale,
    ).toBe(1.5);
  });
});

describe('orbit camera', () => {
  it('keys rotate, zoom and reset; other keys are ignored', () => {
    const s = initialOrbit();
    expect(applyKey(s, 'ArrowRight')?.yaw).toBeGreaterThan(s.yaw);
    expect(applyKey(s, 'ArrowLeft')?.yaw).toBeLessThan(s.yaw);
    expect(applyKey(s, 'ArrowUp')?.pitch).toBeGreaterThan(s.pitch);
    expect(applyKey(s, 'ArrowDown')?.pitch).toBeLessThan(s.pitch);
    expect(applyKey(s, '+')?.zoom).toBeLessThan(s.zoom);
    expect(applyKey(s, '=')?.zoom).toBeLessThan(s.zoom);
    expect(applyKey(s, '-')?.zoom).toBeGreaterThan(s.zoom);
    expect(applyKey(s, '_')?.zoom).toBeGreaterThan(s.zoom);
    expect(applyKey({ yaw: 1, pitch: 1, zoom: 5 }, 'Home')).toEqual(initialOrbit());
    expect(applyKey(s, 'Tab')).toBeNull();
  });
  it('drag, wheel and keys keep pitch and zoom in range (property)', () => {
    const keys = ['ArrowUp', 'ArrowDown', '+', '-', 'ArrowLeft'];
    fc.assert(
      fc.property(
        fc.array(
          fc.tuple(
            fc.integer({ min: 0, max: 4 }),
            fc.double({ min: -5000, max: 5000, noNaN: true }),
          ),
          { maxLength: 40 },
        ),
        (ops) => {
          let s = initialOrbit();
          for (const [k, v] of ops) {
            s = applyKey(s, keys[k] ?? '+') ?? s;
            s = applyDrag(s, v, -v, 800);
            s = applyWheel(s, v);
          }
          return (
            s.pitch >= MIN_PITCH &&
            s.pitch <= MAX_PITCH &&
            s.zoom >= MIN_ZOOM &&
            s.zoom <= MAX_ZOOM &&
            s.yaw >= 0 &&
            s.yaw < 2 * Math.PI
          );
        },
      ),
    );
  });
  it('auto-rotation stops with reduced motion', () => {
    const s = initialOrbit();
    expect(autoRotate(s, 1, true)).toBe(s);
    expect(autoRotate(s, 1, false).yaw).toBeCloseTo(s.yaw + 0.35);
  });
  it('places the camera at zoom × radius from the target', () => {
    const [x, y, z] = cameraPosition({ yaw: 0, pitch: 0, zoom: 2 }, [0, 1, 0], 3);
    expect([x, y, z]).toEqual([0, 1, 6]);
    const tiny = cameraPosition({ yaw: 0, pitch: 0, zoom: 2 }, [0, 0, 0], 0);
    expect(tiny[2]).toBeCloseTo(0.1);
  });
});

describe('VR room', () => {
  it('lays pedestals on a ring facing the centre, leaving the start view open', () => {
    expect(pedestalLayout(0)).toEqual([]);
    expect(pedestalLayout(1)).toEqual([{ x: 0, z: -1.6, yaw: 0 }]);
    const slots = pedestalLayout(12);
    expect(slots).toHaveLength(12);
    for (const s of slots) {
      expect(Math.hypot(s.x, s.z)).toBeCloseTo(3.2, 5);
      // facing the centre: the forward vector (sin yaw, cos yaw)·(-1) points to the origin
      expect(-Math.sin(s.yaw) * 3.2).toBeCloseTo(s.x, 4);
    }
    const min = Math.min(...slots.map((s) => Math.hypot(s.x, s.z - 3.2)));
    expect(min).toBeGreaterThan(1.5);
  });
  it('fits models on a pedestal without enlarging them', () => {
    expect(fitOnPedestal({ x: 0.3, y: 0.5, z: 0.3 })).toBe(1);
    expect(fitOnPedestal({ x: 4, y: 6, z: 4 })).toBeCloseTo((0.9 * 0.85) / 4, 5);
    expect(fitOnPedestal({ x: 0.2, y: 6.4, z: 0.2 })).toBeCloseTo(0.25, 5);
  });
  it('snap turn fires once per push (hysteresis)', () => {
    let st = { armed: true, turn: 0 };
    st = snapTurn(st.armed, 0.9);
    expect(st.turn).toBe(-SNAP_ANGLE);
    st = snapTurn(st.armed, 0.95);
    expect(st.turn).toBe(0);
    st = snapTurn(st.armed, 0.1);
    expect(st.armed).toBe(true);
    expect(snapTurn(true, -0.8).turn).toBe(SNAP_ANGLE);
    expect(snapTurn(false, 0.5)).toEqual({ armed: false, turn: 0 });
  });
  it('teleports only to floor points inside the room', () => {
    expect(floorHit([0, 1.5, 0], [0, -1, -1])).toEqual([0, 0, -1.5]);
    expect(floorHit([0, 1.5, 0], [0, 0.2, -1])).toBeNull();
    expect(floorHit([0, 1.5, 0], [0, -0.01, -1])).toBeNull();
    expect(floorHit([0, 1.5, 0], [1, -0.2, 0], 5)).toBeNull();
  });
});

describe('component strings', () => {
  it('EN and ES have the same keys and no empty value', () => {
    expect(Object.keys(STRINGS.es).sort()).toEqual(Object.keys(STRINGS.en).sort());
    for (const v of [...Object.values(STRINGS.en), ...Object.values(STRINGS.es)])
      expect(v.length).toBeGreaterThan(0);
  });
  it('picks the language and interpolates', () => {
    expect(pickLang('es-PE')).toBe('es');
    expect(pickLang('EN')).toBe('en');
    expect(pickLang(undefined)).toBe('en');
    expect(tr('es', 'viewerLabel', { name: 'Pozo' })).toContain('Pozo');
    expect(tr('en', 'viewerLabel')).toContain('3D view of .');
  });
});
