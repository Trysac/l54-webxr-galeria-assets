/**
 * Test-only bundle (never shipped): installs IWER, Meta's WebXR emulation runtime, as an emulated
 * Quest 3 before the page scripts run, plus a minimal synthetic environment: an infinite floor at
 * y = 0 that answers hit-test rays. Built into .cache/iwer.js by tests/e2e/iwer/build.ts and
 * injected with page.addInitScript. Exposes window.__iwer for the specs to drive the device.
 */
import { metaQuest3, XRDevice } from 'iwer';

type Mat4 = Float32Array | number[];

/** Floor-only environment: the hit point of a ray with the plane y = 0, Y-up pose. */
class FloorSEM {
  version = 'floor-1';
  planesVisible = false;
  boundingBoxesVisible = false;
  meshesVisible = false;
  private readonly canvas = document.createElement('canvas');
  get environmentCanvas() {
    return this.canvas;
  }
  get trackedPlanes() {
    return new Set<never>();
  }
  get trackedMeshes() {
    return new Set<never>();
  }
  render(): void {
    /* nothing to draw */
  }
  loadEnvironment(): void {
    /* single built-in floor */
  }
  loadDefaultEnvironment(): Promise<void> {
    return Promise.resolve();
  }
  deleteAll(): void {
    /* nothing tracked */
  }
  computeDepthBuffer(): null {
    return null;
  }
  computeHitTestResults(ray: Mat4): Mat4[] {
    const o = [ray[12] ?? 0, ray[13] ?? 0, ray[14] ?? 0];
    const d = [-(ray[8] ?? 0), -(ray[9] ?? 0), -(ray[10] ?? 0)];
    const dy = d[1] ?? 0;
    if (dy >= -1e-6) return [];
    const t = -(o[1] ?? 0) / dy;
    if (t <= 0) return [];
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    m[12] = (o[0] ?? 0) + (d[0] ?? 0) * t;
    m[13] = 0;
    m[14] = (o[2] ?? 0) + (d[2] ?? 0) * t;
    return [m];
  }
}

const w = window as unknown as { __iwerOff?: boolean; __iwer?: unknown };
if (!w.__iwerOff) {
  const device = new XRDevice(metaQuest3);
  device.installRuntime({ forceInstall: true });
  device.installSEM(FloorSEM);
  // Look 40° down so the viewer's hit-test ray meets the floor.
  const a = (-40 * Math.PI) / 180;
  device.quaternion.set(Math.sin(a / 2), 0, 0, Math.cos(a / 2));
  device.position.set(0, 1.5, 0);
  w.__iwer = {
    device,
    /** Press and release a controller trigger over a few frames (fires select). */
    async select(hand: 'left' | 'right' = 'right') {
      const c = device.controllers[hand];
      if (!c) throw new Error(`no ${hand} controller`);
      c.updateButtonValue('trigger', 1);
      await new Promise((r) => setTimeout(r, 150));
      c.updateButtonValue('trigger', 0);
      await new Promise((r) => setTimeout(r, 150));
    },
    /** Push a thumbstick sideways, then release it. */
    async stick(x: number, hand: 'left' | 'right' = 'right') {
      const c = device.controllers[hand];
      if (!c) throw new Error(`no ${hand} controller`);
      c.updateAxes('thumbstick', x, 0);
      await new Promise((r) => setTimeout(r, 150));
      c.updateAxes('thumbstick', 0, 0);
      await new Promise((r) => setTimeout(r, 150));
    },
    /** Point a controller: degrees of pitch down, then degrees of yaw to the right. */
    aim(hand: 'left' | 'right', pitchDeg: number, yawDeg = 0) {
      const c = device.controllers[hand];
      if (!c) return;
      const p = (-pitchDeg * Math.PI) / 180;
      const y = (-yawDeg * Math.PI) / 180;
      // q = qYaw · qPitch (pitch about X in the controller frame, then yaw about world Y)
      const [px, pw] = [Math.sin(p / 2), Math.cos(p / 2)];
      const [yy, yw] = [Math.sin(y / 2), Math.cos(y / 2)];
      c.quaternion.set(yw * px, yy * pw, -yy * px, yw * pw);
    },
    /** Hold the trigger (grab) until release() is called. */
    press(hand: 'left' | 'right' = 'right') {
      device.controllers[hand]?.updateButtonValue('trigger', 1);
    },
    release(hand: 'left' | 'right' = 'right') {
      device.controllers[hand]?.updateButtonValue('trigger', 0);
    },
  };
}
