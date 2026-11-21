/**
 * Orbit camera state for the 3D mode (pure maths, no three.js): pointer drag, wheel, keyboard
 * (arrows rotate, +/- zoom, Home resets) and auto-rotation that respects reduced motion.
 */
export interface OrbitState {
  /** Radians around +Y; 0 looks at the model from +Z. */
  yaw: number;
  /** Radians above the horizon, clamped to [MIN_PITCH, MAX_PITCH]. */
  pitch: number;
  /** Camera distance as a multiple of the model's bounding radius. */
  zoom: number;
}

export const MIN_PITCH = -0.1;
export const MAX_PITCH = 1.4;
export const MIN_ZOOM = 1.2;
export const MAX_ZOOM = 6;
export const KEY_STEP = Math.PI / 12;
export const ZOOM_STEP = 1.15;

export function initialOrbit(): OrbitState {
  return { yaw: Math.PI / 5, pitch: 0.42, zoom: 2.6 };
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function wrap(a: number) {
  const t = 2 * Math.PI;
  return ((a % t) + t) % t;
}

export function normalise(s: OrbitState): OrbitState {
  return {
    yaw: wrap(s.yaw),
    pitch: clamp(s.pitch, MIN_PITCH, MAX_PITCH),
    zoom: clamp(s.zoom, MIN_ZOOM, MAX_ZOOM),
  };
}

/** Returns the new state, or null when the key is not an orbit key (let it bubble). */
export function applyKey(s: OrbitState, key: string): OrbitState | null {
  switch (key) {
    case 'ArrowLeft':
      return normalise({ ...s, yaw: s.yaw - KEY_STEP });
    case 'ArrowRight':
      return normalise({ ...s, yaw: s.yaw + KEY_STEP });
    case 'ArrowUp':
      return normalise({ ...s, pitch: s.pitch + KEY_STEP / 2 });
    case 'ArrowDown':
      return normalise({ ...s, pitch: s.pitch - KEY_STEP / 2 });
    case '+':
    case '=':
      return normalise({ ...s, zoom: s.zoom / ZOOM_STEP });
    case '-':
    case '_':
      return normalise({ ...s, zoom: s.zoom * ZOOM_STEP });
    case 'Home':
      return initialOrbit();
    default:
      return null;
  }
}

/** Drag in CSS pixels; a full-width drag turns the model once. */
export function applyDrag(s: OrbitState, dx: number, dy: number, width: number): OrbitState {
  const k = (2 * Math.PI) / Math.max(1, width);
  return normalise({ ...s, yaw: s.yaw - dx * k, pitch: s.pitch + dy * k * 0.5 });
}

export function applyWheel(s: OrbitState, deltaY: number): OrbitState {
  return normalise({ ...s, zoom: s.zoom * Math.exp(deltaY * 0.001) });
}

/** Auto-rotation step: 0 when the user prefers reduced motion. */
export function autoRotate(s: OrbitState, seconds: number, reducedMotion: boolean): OrbitState {
  return reducedMotion ? s : normalise({ ...s, yaw: s.yaw + seconds * 0.35 });
}

/** Camera position around a target for a model of bounding `radius`. */
export function cameraPosition(
  s: OrbitState,
  target: [number, number, number],
  radius: number,
): [number, number, number] {
  const d = s.zoom * Math.max(radius, 0.05);
  return [
    target[0] + d * Math.cos(s.pitch) * Math.sin(s.yaw),
    target[1] + d * Math.sin(s.pitch),
    target[2] + d * Math.cos(s.pitch) * Math.cos(s.yaw),
  ];
}
