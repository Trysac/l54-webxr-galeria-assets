/**
 * three.js engine behind <xr-asset-viewer> and <xr-showroom>. Loaded with `import()` on first use,
 * so a page that never opens the viewer never downloads three.js (L54 §5).
 *
 *  - 3D: orbit camera (orbit.ts) driven by pointer, wheel and keyboard; auto-rotation unless the
 *    user prefers reduced motion or has interacted.
 *  - AR (`immersive-ar`): hit-test reticle, tap to place or move, two-finger rotate/scale through
 *    the DOM overlay, anchors and light estimation when available, contact shadow, photo.
 *  - VR (`immersive-vr`): neutral room with pedestals, teleport and snap turn, ray selection and
 *    grab with controllers or hands (pinch fires the same select events).
 */
import {
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  Box3,
  Matrix4,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  applyGesture,
  clampScale,
  twoFinger,
  type ScaleLimits,
  type TwoFinger,
} from './measure.ts';
import {
  applyDrag,
  applyKey,
  applyWheel,
  autoRotate,
  cameraPosition,
  initialOrbit,
  type OrbitState,
} from './orbit.ts';
import {
  fitOnPedestal,
  floorHit,
  pedestalLayout,
  PEDESTAL_SIZE,
  PEDESTAL_TOP,
  snapTurn,
} from './room.ts';

export type EngineEvent =
  | { type: 'xr-session-start'; mode: 'ar' | 'vr' }
  | { type: 'xr-session-end'; mode: 'ar' | 'vr' }
  | { type: 'xr-placed'; position: [number, number, number] }
  | { type: 'xr-photo'; blob: Blob }
  | { type: 'ar-status'; status: 'searching' | 'ready' | 'placed' }
  | { type: 'scale'; scale: number }
  | { type: 'frame' };

export interface EngineOptions {
  host: HTMLElement;
  label: string;
  reducedMotion: boolean;
  limits: ScaleLimits;
  emit: (e: EngineEvent) => void;
}

export interface RoomItem {
  src: string;
  label: string;
}

interface Loaded {
  root: Group;
  size: Vector3;
  radius: number;
}

/** WebXR Lighting Estimation (not in the DOM typings yet). */
interface LightEstimate {
  primaryLightDirection: DOMPointReadOnly;
  primaryLightIntensity: DOMPointReadOnly;
}
type LightSession = XRSession & { requestLightProbe?: () => Promise<object> };
type LightFrame = XRFrame & { getLightEstimate?: (probe: object) => LightEstimate | null };

/** Teleport targets must stay on the floor disc (radius 5.5 m) with a margin. */
const ROOM_RADIUS = 5;
const SUN_POSITION = new Vector3(2, 4, 3);
const SUN_INTENSITY = 2.2;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

/** Loads a glb, puts its base centre at the origin and keeps the palette texture crisp. */
async function loadModel(src: string): Promise<Loaded> {
  const gltf = await loader.loadAsync(src);
  const root = new Group();
  root.add(gltf.scene);
  gltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const mats: unknown[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m instanceof MeshStandardMaterial && m.map) m.map.colorSpace = SRGBColorSpace;
    }
  });
  const box = new Box3().setFromObject(gltf.scene);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  gltf.scene.position.set(-centre.x, -box.min.y, -centre.z);
  return { root, size, radius: Math.max(size.length() / 2, 0.05) };
}

/** Soft round contact shadow drawn on a canvas once (no shadow maps: cheap on phones and Quest). */
function contactShadow(): Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.42)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const m = new Mesh(
    new CircleGeometry(0.5, 32),
    new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.01, 200);
  private readonly opts: EngineOptions;
  private model: Loaded | null = null;
  private readonly stage = new Group();
  private readonly shadow = contactShadow();
  private orbit: OrbitState = initialOrbit();
  private interacted = false;
  private last = 0;
  private drag: { x: number; y: number } | null = null;
  private readonly sun = new DirectionalLight(0xffffff, SUN_INTENSITY);
  private readonly sky = new HemisphereLight(0xffffff, 0x8a8170, 1.4);
  private session: XRSession | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly background = new Color();

  private constructor(opts: EngineOptions) {
    this.opts = opts;
    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.xr.enabled = true;
    const canvas = this.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label);
    canvas.dataset.engine = 'three';
    opts.host.append(canvas);
    this.sun.position.copy(SUN_POSITION);
    this.scene.add(this.sky, this.sun, this.stage);
    this.stage.add(this.shadow);
  }

  static async create(opts: EngineOptions, src: string): Promise<Engine> {
    const e = new Engine(opts);
    try {
      await e.setModel(src);
    } catch (err) {
      e.dispose(); // no leaked WebGL context or canvas after a failed load (code review CR-5)
      throw err;
    }
    e.start3D();
    return e;
  }

  /** Loaded models by URL, shared by the 3D view and the VR room; freed in dispose(). */
  private readonly cache = new Map<string, Promise<Loaded>>();

  private load(src: string): Promise<Loaded> {
    let p = this.cache.get(src);
    if (!p) {
      p = loadModel(src);
      p.catch(() => this.cache.delete(src));
      this.cache.set(src, p);
    }
    return p;
  }

  private modelToken = 0;

  get scale(): number {
    return this.stage.scale.x;
  }

  /** Shows `src`; a newer call wins even if an older download finishes later (code review CR-7). */
  async setModel(src: string): Promise<void> {
    const token = ++this.modelToken;
    const loaded = await this.load(src);
    if (this.modelToken > token) return; // a newer setModel call won
    if (this.model) this.stage.remove(this.model.root);
    this.model = loaded;
    this.stage.add(loaded.root);
    const foot = Math.max(loaded.size.x, loaded.size.z);
    this.shadow.scale.setScalar(foot * 1.25);
  }

  // ---------------------------------------------------------------- 3D
  private start3D(): void {
    const canvas = this.renderer.domElement;
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.opts.host);
    this.resize();
    canvas.addEventListener('pointerdown', (ev) => {
      this.drag = { x: ev.clientX, y: ev.clientY };
      this.interacted = true;
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!this.drag) return;
      this.orbit = applyDrag(
        this.orbit,
        ev.clientX - this.drag.x,
        ev.clientY - this.drag.y,
        canvas.clientWidth,
      );
      this.drag = { x: ev.clientX, y: ev.clientY };
    });
    const end = () => {
      this.drag = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener(
      'wheel',
      (ev) => {
        ev.preventDefault();
        this.interacted = true;
        this.orbit = applyWheel(this.orbit, ev.deltaY);
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (ev) => {
      const next = applyKey(this.orbit, ev.key);
      if (!next) return;
      ev.preventDefault();
      this.interacted = true;
      this.orbit = next;
    });
    this.renderer.setAnimationLoop((t) => {
      this.frame3D(t);
    });
  }

  private resize(): void {
    if (this.session) return;
    const w = Math.max(1, this.opts.host.clientWidth);
    const h = Math.max(1, this.opts.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame3D(t: number): void {
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0;
    this.last = t;
    if (!this.interacted) this.orbit = autoRotate(this.orbit, dt, this.opts.reducedMotion);
    const m = this.model;
    const radius = m?.radius ?? 1;
    const h = (m?.size.y ?? 1) / 2;
    const [x, y, z] = cameraPosition(this.orbit, [0, h, 0], radius);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, h, 0);
    this.renderer.render(this.scene, this.camera);
    this.opts.emit({ type: 'frame' });
  }

  /** Current orbit (read by tests through the element). */
  get orbitState(): OrbitState {
    return { ...this.orbit };
  }

  /** VR rig state (room point under the head, yaw, counters), read by tests through the element. */
  readonly vr = { x: 0, z: 0, yaw: 0, armed: true, selects: 0, teleports: 0, grabs: 0, items: 0 };

  get inSession(): boolean {
    return this.session !== null;
  }

  /**
   * Registers the session and its single `end` handler before any other await, so a session that
   * ends (or fails) during setup always returns the viewer to 3D (code review CR-4).
   */
  private begin(
    session: XRSession,
    mode: 'ar' | 'vr',
  ): { ended: () => boolean; onEnd: (f: () => void) => void } {
    this.session = session;
    let done = false;
    const cleanups: (() => void)[] = [];
    session.addEventListener(
      'end',
      () => {
        done = true;
        for (const c of cleanups.reverse()) c();
        this.afterSession(mode);
      },
      { once: true },
    );
    return { ended: () => done, onEnd: (f) => cleanups.push(f) };
  }

  private async fail(session: XRSession, err: unknown): Promise<never> {
    await session.end().catch(() => undefined);
    throw err instanceof Error ? err : new Error(String(err));
  }

  // ---------------------------------------------------------------- AR
  /** Runs an immersive-ar session the element already requested (inside the user's click). */
  async startAR(session: XRSession, overlay: HTMLElement): Promise<void> {
    const life = this.begin(session, 'ar');
    try {
      this.renderer.xr.setReferenceSpaceType('local');
      await this.renderer.xr.setSession(session);
      if (life.ended()) return;
      this.opts.emit({ type: 'xr-session-start', mode: 'ar' });
      this.opts.emit({ type: 'ar-status', status: 'searching' });

      const reticle = new Mesh(
        new RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: 0xffffff }),
      );
      reticle.matrixAutoUpdate = false;
      reticle.visible = false;
      this.scene.add(reticle);
      life.onEnd(() => {
        this.scene.remove(reticle);
        reticle.geometry.dispose();
        reticle.material.dispose();
      });
      const placed = { done: false };
      this.stage.visible = false;
      this.stage.position.set(0, 0, 0);
      this.stage.rotation.set(0, 0, 0);

      const viewer = await session.requestReferenceSpace('viewer');
      const source = await session.requestHitTestSource?.({ space: viewer });
      if (life.ended()) {
        source?.cancel();
        return;
      }
      life.onEnd(() => source?.cancel());
      let probe: { probeSpace?: XRSpace } | null = null;
      try {
        probe = (await (session as LightSession).requestLightProbe?.()) ?? null;
      } catch {
        probe = null; // light-estimation not granted
      }

      let lastHit: XRHitTestResult | null = null;
      let anchor: XRAnchor | null = null;
      let generation = 0; // anchors resolving after a newer placement (or the end) are deleted (CR-12)
      life.onEnd(() => {
        generation++;
        anchor?.delete();
        anchor = null;
      });
      const place = () => {
        if (!lastHit) return;
        reticle.matrix.decompose(this.stage.position, new Quaternion(), new Vector3());
        this.stage.visible = true;
        placed.done = true;
        const g = ++generation;
        anchor?.delete();
        anchor = null;
        void lastHit
          .createAnchor?.()
          .then((a) => {
            if (g === generation && !life.ended()) anchor = a;
            else a.delete();
          })
          .catch(() => undefined);
        const p = this.stage.position;
        this.opts.emit({ type: 'xr-placed', position: [p.x, p.y, p.z] });
        this.opts.emit({ type: 'ar-status', status: 'placed' });
      };
      session.addEventListener('select', place);
      life.onEnd(() => {
        session.removeEventListener('select', place);
      });

      // Two-finger rotate and scale on the DOM overlay.
      let gesture: { start: TwoFinger; scale: number; yaw: number } | null = null;
      let fingers = 0;
      const onTouch = (ev: TouchEvent) => {
        fingers = ev.touches.length;
        const a = ev.touches[0];
        const b = ev.touches[1];
        if (!a || !b || ev.type === 'touchcancel') {
          gesture = null;
          return;
        }
        const tf = twoFinger({ x: a.clientX, y: a.clientY }, { x: b.clientX, y: b.clientY });
        if (!gesture) {
          gesture = { start: tf, scale: this.stage.scale.x, yaw: this.stage.rotation.y };
          return;
        }
        const r = applyGesture(gesture.start, tf, gesture.scale, gesture.yaw, this.opts.limits);
        this.setScale(r.scale);
        this.stage.rotation.y = r.yaw;
      };
      // Taps on the overlay controls and multi-touch gestures must not also place the model
      // (DOM Overlays: cancel `beforexrselect`, code review CR-3).
      const onBeforeSelect = (ev: Event) => {
        const t = ev.target instanceof Element ? ev.target : null;
        if (gesture || fingers >= 2 || t?.closest('[data-xr-controls]')) ev.preventDefault();
      };
      const touchTypes = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
      for (const t of touchTypes) overlay.addEventListener(t, onTouch);
      overlay.addEventListener('beforexrselect', onBeforeSelect);
      life.onEnd(() => {
        for (const t of touchTypes) overlay.removeEventListener(t, onTouch);
        overlay.removeEventListener('beforexrselect', onBeforeSelect);
      });

      const q = new Quaternion();
      this.renderer.setAnimationLoop((_t, frame) => {
        const ref = this.renderer.xr.getReferenceSpace();
        if (ref && source) {
          lastHit = frame.getHitTestResults(source)[0] ?? null;
          const pose = lastHit?.getPose(ref);
          reticle.visible = !!pose;
          if (pose) {
            reticle.matrix.fromArray(pose.transform.matrix);
            if (!placed.done) this.opts.emit({ type: 'ar-status', status: 'ready' });
          }
          if (anchor) {
            const ap = frame.getPose(anchor.anchorSpace, ref);
            if (ap)
              new Matrix4()
                .fromArray(ap.transform.matrix)
                .decompose(this.stage.position, new Quaternion(), new Vector3());
          }
          if (probe) {
            const est = (frame as LightFrame).getLightEstimate?.(probe);
            if (est) {
              // The direction is expressed in the probe space: rotate it into the reference space.
              const ps = probe.probeSpace ? frame.getPose(probe.probeSpace, ref) : undefined;
              const o = ps?.transform.orientation;
              if (o) q.set(o.x, o.y, o.z, o.w);
              else q.identity();
              const d = est.primaryLightDirection;
              const c = est.primaryLightIntensity;
              this.sun.position.set(d.x, d.y, d.z).applyQuaternion(q).multiplyScalar(5);
              this.sun.intensity = Math.min(4, Math.max(0.5, (c.x + c.y + c.z) / 3));
            }
          }
        }
        this.renderer.render(this.scene, this.camera);
        this.flushPhoto();
        this.opts.emit({ type: 'frame' });
      });
    } catch (err) {
      return this.fail(session, err);
    }
  }

  setScale(s: number): void {
    const v = clampScale(s, this.opts.limits);
    this.stage.scale.setScalar(v);
    this.opts.emit({ type: 'scale', scale: v });
  }

  private pendingPhoto: ((b: Blob | null) => void)[] = [];

  /**
   * PNG of the rendered 3D view only: never the camera feed (the page never receives it) and never
   * the DOM controls (L54 §8). In a session the pixels are read inside the next XR frame, where the
   * session's framebuffer is valid (code review CR-1).
   */
  async photo(): Promise<Blob> {
    const blob = await new Promise<Blob | null>((resolve) => {
      if (this.session) {
        this.pendingPhoto.push(resolve);
        return;
      }
      this.renderer.render(this.scene, this.camera);
      this.renderer.domElement.toBlob(resolve, 'image/png');
    });
    if (!blob) throw new Error('canvas capture failed');
    this.opts.emit({ type: 'xr-photo', blob });
    return blob;
  }

  private flushPhoto(): void {
    if (!this.pendingPhoto.length) return;
    const waiting = this.pendingPhoto.splice(0);
    // The session's framebuffer (XRWebGLLayer) is valid only now, inside the XR frame callback.
    // Bind it through three's state cache so the next frame's bindings stay consistent.
    const gl = this.renderer.getContext();
    const layer = this.session?.renderState.baseLayer;
    const w = layer ? layer.framebufferWidth : gl.drawingBufferWidth;
    const h = layer ? layer.framebufferHeight : gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    const state = this.renderer.state;
    state.bindFramebuffer(gl.FRAMEBUFFER, layer?.framebuffer ?? null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) {
      for (const r of waiting) r(null);
      return;
    }
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(img, 0, 0);
    c.toBlob((b) => {
      for (const r of waiting) r(b);
    }, 'image/png');
  }

  // ---------------------------------------------------------------- VR
  /** Runs an immersive-vr session the element already requested (inside the user's click). */
  async startVR(session: XRSession, items: RoomItem[] | Promise<RoomItem[]>): Promise<void> {
    const life = this.begin(session, 'vr');
    try {
      this.renderer.xr.setReferenceSpaceType('local-floor');
      await this.renderer.xr.setSession(session);
      if (life.ended()) return;
      this.opts.emit({ type: 'xr-session-start', mode: 'vr' });

      const list = await items;
      const room = await this.buildRoom(list);
      if (life.ended()) return;
      this.stage.visible = false;
      this.scene.add(room.group);
      this.scene.background = this.background.set(0xdfe7e6);
      life.onEnd(() => {
        this.scene.remove(room.group);
        this.scene.background = null;
      });

      // Locomotion moves the room, not the reference space (ADR 0005). (user.x, user.z) is the
      // room point under the user's head; the head's own offset from the origin is kept, so a user
      // who walked away from the start lands exactly on the target (code review CR-11).
      const user = this.vr;
      Object.assign(user, {
        x: 0,
        z: 0,
        yaw: 0,
        armed: true,
        selects: 0,
        teleports: 0,
        grabs: 0,
        items: list.length,
      });
      const world = room.group;
      const up = new Vector3(0, 1, 0);
      const head = () => {
        const p = this.renderer.xr.getCamera().position;
        return new Vector3(p.x, 0, p.z);
      };
      const placeRoom = () => {
        const h = head();
        world.rotation.set(0, -user.yaw, 0);
        world.position.copy(h.sub(new Vector3(user.x, 0, user.z).applyAxisAngle(up, -user.yaw)));
        world.updateMatrixWorld(true);
      };
      const underHead = () => world.worldToLocal(head());

      const ray = new Raycaster();
      const tmp = new Matrix4();
      interface Pointer {
        group: Group;
        grabbed: Object3D | null;
      }
      const pointers = new Map<XRHandedness, Pointer>();
      life.onEnd(() => {
        for (const p of pointers.values()) this.scene.remove(p.group);
      });
      const pointer = (hand: XRHandedness): Pointer => {
        let p = pointers.get(hand);
        if (!p) {
          const group = new Group();
          group.matrixAutoUpdate = false;
          const line = new Line(
            new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 0, -1)]),
            new LineBasicMaterial({ color: 0x0b7a75 }),
          );
          line.scale.z = 4;
          group.add(line);
          this.scene.add(group);
          p = { group, grabbed: null };
          pointers.set(hand, p);
        }
        return p;
      };
      // Pointers follow each input source by handedness, read from the frame (not three.js's
      // controller slots, which lose their source when a runtime replaces it: found with IWER).
      const follow = (src: XRInputSource, frame: XRFrame) => {
        const ref = this.renderer.xr.getReferenceSpace();
        const pose = ref ? frame.getPose(src.targetRaySpace, ref) : undefined;
        if (!pose) return null;
        const p = pointer(src.handedness);
        p.group.matrix.fromArray(pose.transform.matrix);
        p.group.matrixWorld.copy(p.group.matrix);
        return p;
      };

      const onSelectStart = (ev: XRInputSourceEvent) => {
        user.selects++;
        const p = follow(ev.inputSource, ev.frame);
        if (!p) return;
        tmp.identity().extractRotation(p.group.matrixWorld);
        ray.ray.origin.setFromMatrixPosition(p.group.matrixWorld);
        ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp);
        const hit = ray.intersectObjects(room.pickable, true)[0];
        if (hit) {
          let o: Object3D | null = hit.object;
          while (o && !room.pickable.includes(o)) o = o.parent;
          if (o) {
            p.grabbed = o;
            user.grabs++;
            p.group.attach(o);
          }
          return;
        }
        const o = ray.ray.origin;
        const d = ray.ray.direction;
        const hitFloor = floorHit([o.x, o.y, o.z], [d.x, d.y, d.z], 50);
        if (!hitFloor) return;
        const local = world.worldToLocal(new Vector3(hitFloor[0], 0, hitFloor[2]));
        if (Math.hypot(local.x, local.z) > ROOM_RADIUS) return;
        user.x = local.x;
        user.z = local.z;
        user.teleports++;
        placeRoom();
      };
      const onSelectEnd = (ev: XRInputSourceEvent) => {
        const p = pointers.get(ev.inputSource.handedness);
        const g = p?.grabbed;
        if (!p || !g) return;
        p.grabbed = null;
        world.attach(g);
        const home = room.homes.get(g);
        if (home) {
          g.position.copy(home.position);
          g.quaternion.copy(home.quaternion);
        }
      };
      session.addEventListener('selectstart', onSelectStart);
      session.addEventListener('selectend', onSelectEnd);
      life.onEnd(() => {
        session.removeEventListener('selectstart', onSelectStart);
        session.removeEventListener('selectend', onSelectEnd);
      });

      // Snap-turn hysteresis per hand: one stick at rest must not re-arm the other (found by IWER).
      // The turn pivots on the head: the room point under it stays under it.
      const armed = new Map<XRHandedness, boolean>();
      this.renderer.setAnimationLoop((_t, frame) => {
        for (const src of session.inputSources) {
          follow(src, frame);
          const axes = src.gamepad?.axes;
          if (!axes) continue;
          const x = axes.length >= 4 ? (axes[2] ?? 0) : (axes[0] ?? 0);
          const r = snapTurn(armed.get(src.handedness) ?? true, x);
          armed.set(src.handedness, r.armed);
          user.armed = r.armed;
          if (r.turn) {
            const here = underHead();
            user.x = here.x;
            user.z = here.z;
            user.yaw += r.turn;
            placeRoom();
          }
        }
        this.renderer.render(this.scene, this.camera);
        this.flushPhoto();
        this.opts.emit({ type: 'frame' });
      });
    } catch (err) {
      return this.fail(session, err);
    }
  }

  private afterSession(mode: 'ar' | 'vr'): void {
    this.session = null;
    for (const r of this.pendingPhoto.splice(0)) r(null);
    this.stage.visible = true;
    this.stage.position.set(0, 0, 0);
    this.stage.rotation.set(0, 0, 0);
    // Light estimation moved the sun: restore the studio light (code review CR-9).
    this.sun.position.copy(SUN_POSITION);
    this.sun.intensity = SUN_INTENSITY;
    this.setScale(1);
    this.last = 0;
    this.resize();
    if (!this.disposed)
      this.renderer.setAnimationLoop((t) => {
        this.frame3D(t);
      });
    this.opts.emit({ type: 'xr-session-end', mode });
  }

  async endSession(): Promise<void> {
    await this.session?.end().catch(() => undefined);
  }

  private disposed = false;

  dispose(): void {
    this.disposed = true;
    void this.endSession();
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    for (const p of this.cache.values()) void p.then(disposeTree, () => undefined);
    this.cache.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** Neutral room: floor disc, pedestals on a ring, one model per pedestal (fitted, never enlarged). */
  private async buildRoom(items: RoomItem[]): Promise<Room> {
    const group = new Group();
    const floor = new Mesh(
      new CircleGeometry(5.5, 48).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ color: 0xc9d3d1 }),
    );
    group.add(floor);
    const plinth = new CylinderGeometry(PEDESTAL_SIZE / 2, PEDESTAL_SIZE / 2, PEDESTAL_TOP, 24);
    const plinthMat = new MeshStandardMaterial({ color: 0xf4f6f5 });
    const slots = pedestalLayout(items.length);
    const pickable: Object3D[] = [];
    const homes = new Map<Object3D, { position: Vector3; quaternion: Quaternion }>();
    // Models come from the per-engine cache: entering VR again loads nothing (code review CR-10).
    const models = await Promise.all(items.map((it) => this.load(it.src)));
    models.forEach((m, i) => {
      const s = slots[i];
      if (!s) return;
      const ped = new Mesh(plinth, plinthMat);
      ped.position.set(s.x, PEDESTAL_TOP / 2, s.z);
      group.add(ped);
      const holder = new Group();
      holder.add(m.root.clone());
      holder.scale.setScalar(fitOnPedestal({ x: m.size.x, y: m.size.y, z: m.size.z }));
      holder.position.set(s.x, PEDESTAL_TOP, s.z);
      holder.rotation.y = s.yaw;
      holder.name = items[i]?.label ?? '';
      group.add(holder);
      pickable.push(holder);
      homes.set(holder, {
        position: holder.position.clone(),
        quaternion: holder.quaternion.clone(),
      });
    });
    return { group, pickable, homes };
  }
}

interface Room {
  group: Group;
  pickable: Object3D[];
  homes: Map<Object3D, { position: Vector3; quaternion: Quaternion }>;
}

/** Frees the GPU resources of a loaded model (geometries, materials, textures). */
function disposeTree(m: Loaded): void {
  m.root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    (o.geometry as BufferGeometry).dispose();
    const mats: unknown[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (mat instanceof MeshStandardMaterial) {
        mat.map?.dispose();
        mat.dispose();
      }
    }
  });
}
