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
  type Texture,
  type XRTargetRaySpace,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { applyGesture, clampScale, twoFinger, type ScaleLimits, type TwoFinger } from './measure.ts';
import {
  applyDrag,
  applyKey,
  applyWheel,
  autoRotate,
  cameraPosition,
  initialOrbit,
  type OrbitState,
} from './orbit.ts';
import { fitOnPedestal, floorHit, pedestalLayout, PEDESTAL_SIZE, PEDESTAL_TOP, snapTurn } from './room.ts';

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

type XRSystemLike = { requestSession(mode: string, init?: XRSessionInit): Promise<XRSession> };

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

/** Loads a glb, puts its base centre at the origin and keeps the palette texture crisp. */
async function loadModel(src: string): Promise<Loaded> {
  const gltf = await loader.loadAsync(src);
  const root = new Group();
  root.add(gltf.scene);
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const map = (m as MeshStandardMaterial).map as Texture | null;
      if (map) map.colorSpace = SRGBColorSpace;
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
  private readonly sun = new DirectionalLight(0xffffff, 2.2);
  private readonly sky = new HemisphereLight(0xffffff, 0x8a8170, 1.4);
  private session: XRSession | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly background = new Color();

  private constructor(opts: EngineOptions) {
    this.opts = opts;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.xr.enabled = true;
    const canvas = this.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label);
    canvas.dataset.engine = 'three';
    opts.host.append(canvas);
    this.sun.position.set(2, 4, 3);
    this.scene.add(this.sky, this.sun, this.stage);
    this.stage.add(this.shadow);
  }

  static async create(opts: EngineOptions, src: string): Promise<Engine> {
    const e = new Engine(opts);
    await e.setModel(src);
    e.start3D();
    return e;
  }

  get scale(): number {
    return this.stage.scale.x;
  }

  async setModel(src: string): Promise<void> {
    const loaded = await loadModel(src);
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
      this.orbit = applyDrag(this.orbit, ev.clientX - this.drag.x, ev.clientY - this.drag.y, canvas.clientWidth);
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

  // ---------------------------------------------------------------- AR
  async startAR(xr: XRSystemLike, overlay: HTMLElement): Promise<void> {
    const session = await xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['anchors', 'light-estimation', 'dom-overlay', 'local-floor'],
      domOverlay: { root: overlay },
    });
    this.session = session;
    this.renderer.xr.setReferenceSpaceType('local');
    await this.renderer.xr.setSession(session);
    this.opts.emit({ type: 'xr-session-start', mode: 'ar' });
    this.opts.emit({ type: 'ar-status', status: 'searching' });

    const reticle = new Mesh(
      new RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0xffffff }),
    );
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    this.scene.add(reticle);
    const placed = { done: false };
    this.stage.visible = false;
    this.stage.position.set(0, 0, 0);
    this.stage.rotation.set(0, 0, 0);

    const viewer = await session.requestReferenceSpace('viewer');
    const source = await session.requestHitTestSource?.({ space: viewer });
    let lastHit: XRHitTestResult | null = null;
    let anchor: XRAnchor | null = null;
    let probe: XRLightProbe | null = null;
    try {
      probe = (await session.requestLightProbe?.()) ?? null;
    } catch {
      probe = null; // light-estimation not granted
    }

    const place = () => {
      if (!lastHit) return;
      reticle.matrix.decompose(this.stage.position, new Quaternion(), new Vector3());
      this.stage.visible = true;
      placed.done = true;
      anchor?.delete();
      anchor = null;
      void lastHit.createAnchor?.()
        .then((a) => {
          anchor = a;
        })
        .catch(() => undefined);
      const p = this.stage.position;
      this.opts.emit({ type: 'xr-placed', position: [p.x, p.y, p.z] });
      this.opts.emit({ type: 'ar-status', status: 'placed' });
    };
    session.addEventListener('select', place);

    // Two-finger rotate and scale on the DOM overlay.
    let gesture: { start: TwoFinger; scale: number; yaw: number } | null = null;
    const pts = (ev: TouchEvent) => {
      const a = ev.touches[0];
      const b = ev.touches[1];
      return a && b ? twoFinger({ x: a.clientX, y: a.clientY }, { x: b.clientX, y: b.clientY }) : null;
    };
    const onTouch = (ev: TouchEvent) => {
      const tf = pts(ev);
      if (!tf) {
        gesture = null;
        return;
      }
      if (!gesture) {
        gesture = { start: tf, scale: this.stage.scale.x, yaw: this.stage.rotation.y };
        return;
      }
      const r = applyGesture(gesture.start, tf, gesture.scale, gesture.yaw, this.opts.limits);
      this.setScale(r.scale);
      this.stage.rotation.y = r.yaw;
    };
    overlay.addEventListener('touchstart', onTouch);
    overlay.addEventListener('touchmove', onTouch);
    overlay.addEventListener('touchend', onTouch);

    this.renderer.setAnimationLoop((_t, frame) => {
      const ref = this.renderer.xr.getReferenceSpace();
      if (frame && ref && source) {
        const hits = frame.getHitTestResults(source);
        lastHit = hits[0] ?? null;
        const pose = lastHit?.getPose(ref);
        reticle.visible = !!pose;
        if (pose) {
          reticle.matrix.fromArray(pose.transform.matrix);
          if (!placed.done) this.opts.emit({ type: 'ar-status', status: 'ready' });
        }
        if (anchor) {
          const ap = frame.getPose(anchor.anchorSpace, ref);
          if (ap) new Matrix4().fromArray(ap.transform.matrix).decompose(this.stage.position, new Quaternion(), new Vector3());
        }
        if (probe) {
          const est = frame.getLightEstimate?.(probe);
          if (est) {
            const d = est.primaryLightDirection;
            const c = est.primaryLightIntensity;
            this.sun.position.set(d.x, d.y, d.z).multiplyScalar(5);
            this.sun.intensity = Math.min(4, Math.max(0.5, (c.x + c.y + c.z) / 3));
          }
        }
      }
      this.renderer.render(this.scene, this.camera);
      this.opts.emit({ type: 'frame' });
    });

    session.addEventListener('end', () => {
      overlay.removeEventListener('touchstart', onTouch);
      overlay.removeEventListener('touchmove', onTouch);
      overlay.removeEventListener('touchend', onTouch);
      source?.cancel();
      anchor?.delete();
      this.scene.remove(reticle);
      this.afterSession('ar');
    });
  }

  setScale(s: number): void {
    const v = clampScale(s, this.opts.limits);
    this.stage.scale.setScalar(v);
    this.opts.emit({ type: 'scale', scale: v });
  }

  /** PNG of the current canvas: rendered content and the overlay, never the camera feed (L54 §8). */
  async photo(): Promise<Blob> {
    this.renderer.render(this.scene, this.camera);
    const blob = await new Promise<Blob | null>((r) => {
      this.renderer.domElement.toBlob(r, 'image/png');
    });
    if (!blob) throw new Error('canvas capture failed');
    this.opts.emit({ type: 'xr-photo', blob });
    return blob;
  }

  // ---------------------------------------------------------------- VR
  async startVR(xr: XRSystemLike, items: RoomItem[]): Promise<void> {
    const session = await xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    this.session = session;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    await this.renderer.xr.setSession(session);
    this.opts.emit({ type: 'xr-session-start', mode: 'vr' });

    const room = await buildRoom(items, this.model);
    this.stage.visible = false;
    this.scene.add(room.group);
    this.scene.background = this.background.set(0xdfe7e6);

    const base = this.renderer.xr.getReferenceSpace();
    const user = { x: 0, z: 0, yaw: 0, armed: true };
    const moveUser = () => {
      if (!base) return;
      const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -user.yaw);
      const p = new Vector3(-user.x, 0, -user.z).applyQuaternion(q);
      const offset = base.getOffsetReferenceSpace(
        new XRRigidTransform({ x: p.x, y: 0, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w }),
      );
      this.renderer.xr.setReferenceSpace(offset);
    };

    const ray = new Raycaster();
    const tmp = new Matrix4();
    const controllers: { ctl: XRTargetRaySpace; grabbed: Object3D | null; line: Line }[] = [];
    for (const i of [0, 1]) {
      const ctl = this.renderer.xr.getController(i);
      const line = new Line(
        new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 0, -1)]),
        new LineBasicMaterial({ color: 0x0b7a75 }),
      );
      line.scale.z = 4;
      ctl.add(line);
      this.scene.add(ctl);
      const entry = { ctl, grabbed: null as Object3D | null, line };
      controllers.push(entry);
      const aim = () => {
        tmp.identity().extractRotation(ctl.matrixWorld);
        ray.ray.origin.setFromMatrixPosition(ctl.matrixWorld);
        ray.ray.direction.set(0, 0, -1).applyMatrix4(tmp);
      };
      ctl.addEventListener('selectstart', () => {
        aim();
        const hit = ray.intersectObjects(room.pickable, true)[0];
        if (hit) {
          let o: Object3D | null = hit.object;
          while (o && !room.pickable.includes(o)) o = o.parent;
          if (o) {
            entry.grabbed = o;
            ctl.attach(o);
          }
          return;
        }
        const o = ray.ray.origin;
        const d = ray.ray.direction;
        const target = floorHit([o.x, o.y, o.z], [d.x, d.y, d.z]);
        if (target) {
          user.x = target[0];
          user.z = target[2];
          moveUser();
        }
      });
      ctl.addEventListener('selectend', () => {
        const g = entry.grabbed;
        if (!g) return;
        entry.grabbed = null;
        room.group.attach(g);
        const home = room.homes.get(g);
        if (home) {
          g.position.copy(home.position);
          g.quaternion.copy(home.quaternion);
        }
      });
    }

    this.renderer.setAnimationLoop((_t, frame) => {
      if (frame) {
        for (const src of session.inputSources) {
          const axes = src.gamepad?.axes;
          const x = axes && axes.length >= 4 ? (axes[2] ?? 0) : (axes?.[0] ?? 0);
          const r = snapTurn(user.armed, x);
          user.armed = r.armed;
          if (r.turn) {
            user.yaw += r.turn;
            moveUser();
          }
        }
      }
      this.renderer.render(this.scene, this.camera);
      this.opts.emit({ type: 'frame' });
    });

    session.addEventListener('end', () => {
      for (const c of controllers) this.scene.remove(c.ctl);
      this.scene.remove(room.group);
      this.scene.background = null;
      this.afterSession('vr');
    });
  }

  private afterSession(mode: 'ar' | 'vr'): void {
    this.session = null;
    this.stage.visible = true;
    this.stage.position.set(0, 0, 0);
    this.stage.rotation.set(0, 0, 0);
    this.setScale(1);
    this.last = 0;
    this.resize();
    this.renderer.setAnimationLoop((t) => {
      this.frame3D(t);
    });
    this.opts.emit({ type: 'xr-session-end', mode });
  }

  async endSession(): Promise<void> {
    await this.session?.end();
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

interface Room {
  group: Group;
  pickable: Object3D[];
  homes: Map<Object3D, { position: Vector3; quaternion: Quaternion }>;
}

/** Neutral room: floor disc, pedestals on a ring, one model per pedestal (fitted, never enlarged). */
async function buildRoom(items: RoomItem[], current: Loaded | null): Promise<Room> {
  const group = new Group();
  const floor = new Mesh(new CircleGeometry(5.5, 48).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0xc9d3d1 }));
  group.add(floor);
  const plinth = new CylinderGeometry(PEDESTAL_SIZE / 2, PEDESTAL_SIZE / 2, PEDESTAL_TOP, 24);
  const plinthMat = new MeshStandardMaterial({ color: 0xf4f6f5 });
  const slots = pedestalLayout(items.length);
  const pickable: Object3D[] = [];
  const homes = new Map<Object3D, { position: Vector3; quaternion: Quaternion }>();
  const models = await Promise.all(
    items.map((it, i) => (i === 0 && current && items.length === 1 ? Promise.resolve(current) : loadModel(it.src))),
  );
  models.forEach((m, i) => {
    const s = slots[i];
    if (!s) return;
    const ped = new Mesh(plinth, plinthMat);
    ped.position.set(s.x, PEDESTAL_TOP / 2, s.z);
    group.add(ped);
    const holder = new Group();
    const root = m.root.clone();
    holder.add(root);
    holder.scale.setScalar(fitOnPedestal({ x: m.size.x, y: m.size.y, z: m.size.z }));
    holder.position.set(s.x, PEDESTAL_TOP, s.z);
    holder.rotation.y = s.yaw;
    holder.name = items[i]?.label ?? '';
    group.add(holder);
    pickable.push(holder);
    homes.set(holder, { position: holder.position.clone(), quaternion: holder.quaternion.clone() });
  });
  return { group, pickable, homes };
}
