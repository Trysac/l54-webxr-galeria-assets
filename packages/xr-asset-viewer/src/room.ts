/** VR room maths (pure): pedestal layout, fitting a model on a pedestal, snap turn, teleport. */

export interface Slot {
  x: number;
  z: number;
  /** Yaw that makes the pedestal face the room centre. */
  yaw: number;
}

/**
 * Pedestals on a ring around the start point (0, 0), facing inwards, leaving a gap behind the
 * user's start direction (+Z) so the first thing in view is an asset, not a wall.
 */
export function pedestalLayout(count: number, radius = 3.2): Slot[] {
  if (count <= 0) return [];
  if (count === 1) return [{ x: 0, z: -1.6, yaw: 0 }];
  const span = (Math.PI * 5) / 3; // 300° of the ring
  const start = Math.PI - span / 2;
  return Array.from({ length: count }, (_, i) => {
    const a = start + (span * i) / (count - 1);
    const x = Math.sin(a) * radius;
    const z = Math.cos(a) * radius;
    return { x: round(x), z: round(z), yaw: round(Math.atan2(-x, -z)) };
  });
}

function round(v: number) {
  return Math.round(v * 1e6) / 1e6;
}

export const PEDESTAL_TOP = 0.9;
export const PEDESTAL_SIZE = 0.9;

/**
 * Uniform scale that fits a model (metres) on a pedestal: footprint at most 85 % of the top and
 * height at most 1.6 m; never enlarges (assets keep their real size when they fit).
 */
export function fitOnPedestal(size: { x: number; y: number; z: number }): number {
  const foot = Math.max(size.x, size.z);
  const s = Math.min((PEDESTAL_SIZE * 0.85) / Math.max(foot, 1e-6), 1.6 / Math.max(size.y, 1e-6));
  return Math.min(1, round(s));
}

export const SNAP_ANGLE = Math.PI / 6;
const ARM = 0.7;
const RELEASE = 0.3;

/**
 * Snap turn from a thumbstick X axis: one 30° step per push; the stick must come back towards the
 * centre before the next step (hysteresis), so holding it does not spin the user.
 */
export function snapTurn(armed: boolean, axisX: number): { armed: boolean; turn: number } {
  if (armed && Math.abs(axisX) > ARM)
    return { armed: false, turn: axisX > 0 ? -SNAP_ANGLE : SNAP_ANGLE };
  if (!armed && Math.abs(axisX) < RELEASE) return { armed: true, turn: 0 };
  return { armed, turn: 0 };
}

/**
 * Where a ray hits the floor (y = 0) inside the room radius, or null. Used for teleport.
 * `origin` and `dir` are in the room's reference space.
 */
export function floorHit(
  origin: [number, number, number],
  dir: [number, number, number],
  roomRadius = 5,
): [number, number, number] | null {
  if (dir[1] >= -1e-6) return null;
  const t = -origin[1] / dir[1];
  if (t <= 0 || t > 20) return null;
  const x = origin[0] + dir[0] * t;
  const z = origin[2] + dir[2] * t;
  if (Math.hypot(x, z) > roomRadius) return null;
  return [round(x), 0, round(z)];
}
