/** Scale limits, real-size parsing, unit formatting and two-finger gesture maths (pure). */

export interface ScaleLimits {
  min: number;
  max: number;
}

/** L54 §2: scaling is capped between 0.25× and 4× unless the page narrows it. */
export const DEFAULT_LIMITS: ScaleLimits = { min: 0.25, max: 4 };

export function parseLimits(min: string | null | undefined, max: string | null | undefined) {
  const lo = Number(min ?? DEFAULT_LIMITS.min);
  const hi = Number(max ?? DEFAULT_LIMITS.max);
  const okLo = Number.isFinite(lo) && lo > 0 ? lo : DEFAULT_LIMITS.min;
  const okHi = Number.isFinite(hi) && hi > 0 ? hi : DEFAULT_LIMITS.max;
  return okLo <= okHi ? { min: okLo, max: okHi } : { min: okHi, max: okLo };
}

export function clampScale(scale: number, limits: ScaleLimits = DEFAULT_LIMITS): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(limits.max, Math.max(limits.min, scale));
}

export interface Size3 {
  x: number;
  y: number;
  z: number;
}

/** Parses the `real-size` attribute ("x y z" in metres). Returns null when malformed. */
export function parseRealSize(value: string | null | undefined): Size3 | null {
  if (!value) return null;
  const parts = value.trim().split(/\s+/).map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  const [x, y, z] = parts as [number, number, number];
  return { x, y, z };
}

/** "1.20 m" / "45 cm" with the locale's decimal separator. */
export function formatLength(metres: number, locale: string): string {
  if (metres < 1) {
    const cm = Math.round(metres * 100);
    return `${new Intl.NumberFormat(locale).format(cm)} cm`;
  }
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(metres)} m`;
}

/** "1.20 m × 0.45 m × 2.00 m" (width × depth × height) scaled by the current factor. */
export function formatSize(size: Size3, scale: number, locale: string): string {
  return [size.x, size.z, size.y].map((v) => formatLength(v * scale, locale)).join(' × ');
}

export interface Point {
  x: number;
  y: number;
}

export interface TwoFinger {
  distance: number;
  angle: number;
}

export function twoFinger(a: Point, b: Point): TwoFinger {
  return { distance: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

/**
 * New scale and yaw from a pinch/rotate gesture that started at `start` with the object at
 * `startScale`/`startYaw`. Screen angles grow clockwise, so a clockwise twist turns the object
 * clockwise seen from above (negative yaw around +Y).
 */
export function applyGesture(
  start: TwoFinger,
  now: TwoFinger,
  startScale: number,
  startYaw: number,
  limits: ScaleLimits = DEFAULT_LIMITS,
): { scale: number; yaw: number } {
  const ratio = start.distance > 0 ? now.distance / start.distance : 1;
  let delta = now.angle - start.angle;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  return { scale: clampScale(startScale * ratio, limits), yaw: startYaw - delta };
}
