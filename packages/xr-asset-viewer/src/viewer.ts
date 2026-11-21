/**
 * <xr-asset-viewer src poster usdz alt real-size min-scale max-scale ar-label vr>
 *
 * Shows the poster first; three.js is imported only when the user opens the 3D view or an
 * immersive session. Only the modes the device really supports get a button (capabilities.ts).
 * Events (bubbling, composed): xr-ready, xr-session-start, xr-session-end ({mode}), xr-placed
 * ({position}), xr-photo ({blob}), xr-error ({message}).
 */
import { html, LitElement, nothing, type PropertyValues } from 'lit';
import {
  browserEnv,
  detectCapabilities,
  type Capabilities,
  type CapabilityEnv,
} from './capabilities.ts';
import type { Engine, EngineEvent } from './engine.ts';
import { pickLang, tr, type Key, type Lang } from './i18n.ts';
import { formatSize, parseLimits, parseRealSize } from './measure.ts';
import { arInit, VR_INIT } from './session-init.ts';
import { styles } from './styles.ts';
import { safeUrl, type CatalogItem } from './url.ts';

type State = 'poster' | 'loading' | '3d' | 'ar' | 'vr' | 'error';

/** Lets tests and hosts replace the environment probe (e.g. to force the poster-only path). */
export const env: { probe: () => CapabilityEnv } = { probe: browserEnv };

export class XRAssetViewer extends LitElement {
  static override styles = styles;
  static override properties = {
    src: { type: String },
    poster: { type: String },
    usdz: { type: String },
    alt: { type: String },
    realSize: { type: String, attribute: 'real-size' },
    minScale: { type: String, attribute: 'min-scale' },
    maxScale: { type: String, attribute: 'max-scale' },
    arLabel: { type: String, attribute: 'ar-label' },
    vr: { type: Boolean },
    caps: { state: true },
    view: { state: true },
    status: { state: true },
    scale: { state: true },
  };

  declare src: string;
  declare poster: string;
  declare usdz: string;
  declare alt: string;
  declare realSize: string;
  declare minScale: string | null;
  declare maxScale: string | null;
  declare arLabel: string;
  declare vr: boolean;
  declare caps: Capabilities | null;
  declare view: State;
  declare status: Key | null;
  declare scale: number;
  protected engine: Engine | null = null;
  private loadingEngine: Promise<Engine | null> | null = null;
  private overlay: HTMLDivElement | null = null;
  private busy = false;

  constructor() {
    super();
    // Reactive properties are declared, not class fields, so Lit's accessors are not shadowed.
    this.src = '';
    this.poster = '';
    this.usdz = '';
    this.alt = '';
    this.realSize = '';
    this.minScale = null;
    this.maxScale = null;
    this.arLabel = '';
    this.vr = false;
    this.caps = null;
    this.view = 'poster';
    this.status = null;
    this.scale = 1;
  }

  protected get uiLang(): Lang {
    return pickLang(this.closest('[lang]')?.getAttribute('lang') ?? document.documentElement.lang);
  }

  protected t(key: Key, vars?: Record<string, string>) {
    return tr(this.uiLang, key, vars);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void detectCapabilities(env.probe()).then((c) => {
      this.caps = c;
      this.dataset.modes = c.modes.join(' ');
    });
  }

  /** Ends any session and frees WebGL; a reconnected element starts again from the poster (CR-6). */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine?.dispose();
    this.engine = null;
    this.loadingEngine = null;
    this.hideOverlay();
    this.busy = false;
    this.view = 'poster';
    this.status = null;
    this.scale = 1;
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('view')) this.dataset.state = this.view;
    if (changed.has('src') && changed.get('src') !== undefined && this.engine) {
      const src = safeUrl(this.src);
      if (src) {
        this.engine.setModel(src).catch((err: unknown) => {
          this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
        });
      }
    }
  }

  protected fire(name: string, detail: unknown = {}) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  protected onEngine = (e: EngineEvent): void => {
    switch (e.type) {
      case 'xr-session-start':
        this.view = e.mode;
        this.fire('xr-session-start', { mode: e.mode });
        break;
      case 'xr-session-end':
        this.view = '3d';
        this.status = null;
        this.busy = false;
        this.hideOverlay();
        this.fire('xr-session-end', { mode: e.mode });
        break;
      case 'xr-placed':
        this.fire('xr-placed', { position: e.position });
        break;
      case 'xr-photo':
        this.fire('xr-photo', { blob: e.blob });
        break;
      case 'ar-status':
        if (this.status !== e.status) {
          this.status = e.status;
          this.setOverlayText(this.t(e.status));
        }
        break;
      case 'scale':
        this.scale = e.scale;
        break;
      case 'frame':
        break;
    }
  };

  /**
   * Imports three.js and builds the engine once. Concurrent callers share the same in-flight load,
   * so a double click never creates two WebGL contexts (code review CR-5).
   */
  protected ensureEngine(): Promise<Engine | null> {
    if (this.engine) return Promise.resolve(this.engine);
    this.loadingEngine ??= this.createEngine();
    return this.loadingEngine;
  }

  private async createEngine(): Promise<Engine | null> {
    const host = this.renderRoot.querySelector<HTMLElement>('.canvas');
    const src = safeUrl(this.src);
    if (!host || !src) {
      this.loadingEngine = null;
      return null;
    }
    this.view = 'loading';
    try {
      const { Engine } = await import('./engine.ts');
      const engine = await Engine.create(
        {
          host,
          label: this.t('viewerLabel', { name: this.alt }),
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          limits: parseLimits(this.minScale, this.maxScale),
          emit: this.onEngine,
        },
        src,
      );
      if (!this.isConnected) {
        engine.dispose();
        return null;
      }
      this.engine = engine;
      if (safeUrl(this.src) !== src) void engine.setModel(safeUrl(this.src)).catch(() => undefined);
      this.view = '3d';
      this.fire('xr-ready');
      return engine;
    } catch (err) {
      this.loadingEngine = null;
      this.view = 'error';
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async open3D(): Promise<void> {
    const e = await this.ensureEngine();
    if (e) this.renderRoot.querySelector('canvas')?.focus();
  }

  /**
   * The session is requested first, synchronously inside the click, while the user activation is
   * still valid; three.js and the model load afterwards (code review CR-2).
   */
  async enterAR(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || this.busy) return;
    this.busy = true;
    const overlay = this.showOverlay();
    let session: XRSession;
    try {
      session = await xr.requestSession('immersive-ar', arInit(overlay));
    } catch (err) {
      this.busy = false;
      this.hideOverlay();
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
      return;
    }
    const e = await this.ensureEngine();
    if (!e) {
      this.busy = false;
      this.hideOverlay();
      await session.end().catch(() => undefined);
      return;
    }
    try {
      await e.startAR(session, overlay);
    } catch (err) {
      this.busy = false;
      this.hideOverlay();
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
    }
  }

  /** Room contents; the showroom overrides it with its catalog. */
  protected roomItems(): Promise<CatalogItem[]> {
    return Promise.resolve([{ src: safeUrl(this.src), label: this.alt }]);
  }

  async enterVR(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || this.busy) return;
    this.busy = true;
    let session: XRSession;
    try {
      session = await xr.requestSession('immersive-vr', VR_INIT);
    } catch (err) {
      this.busy = false;
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
      return;
    }
    const e = await this.ensureEngine();
    if (!e) {
      this.busy = false;
      await session.end().catch(() => undefined);
      return;
    }
    try {
      await e.startVR(session, this.roomItems());
    } catch (err) {
      this.busy = false;
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
    }
  }

  /** Ends the running immersive session, if any. */
  async exit(): Promise<void> {
    await this.engine?.endSession();
  }

  /** Diagnostic snapshot for tests and hosts (no side effects). */
  inspect() {
    return {
      state: this.view,
      scale: this.scale,
      orbit: this.engine?.orbitState ?? null,
      vr: this.engine ? { ...this.engine.vr } : null,
      caps: this.caps,
    };
  }

  /**
   * DOM overlay for AR, in the light DOM (dom-overlay needs a document element), built with the
   * CSSOM so the page CSP needs no inline styles. The root fills the screen (the browser makes it
   * fullscreen anyway) and stays transparent; the tinted panel with the controls sits at the
   * bottom and is marked `data-xr-controls`, so its taps do not place the model (CR-3). One
   * overlay at a time (CR-8).
   */
  private showOverlay(): HTMLDivElement {
    this.hideOverlay();
    const o = document.createElement('div');
    o.dataset.xrOverlay = '';
    Object.assign(o.style, {
      position: 'fixed',
      inset: '0',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      background: 'transparent',
      color: '#ffffff',
      font: '16px/1.4 system-ui, sans-serif',
      zIndex: '2147483647',
    });
    const panel = document.createElement('div');
    panel.dataset.xrControls = '';
    Object.assign(panel.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      padding: '16px',
      background: 'rgba(0,0,0,0.55)',
    });
    const p = document.createElement('p');
    p.setAttribute('role', 'status');
    p.style.margin = '0';
    p.textContent = this.t('searching');
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', gap: '8px' });
    const mk = (label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      Object.assign(b.style, {
        font: 'inherit',
        minHeight: '44px',
        padding: '8px 16px',
        borderRadius: '999px',
        border: '2px solid #ffffff',
        background: 'transparent',
        color: '#ffffff',
      });
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        fn();
      });
      return b;
    };
    row.append(
      mk(this.t('photo'), () => void this.engine?.photo().catch(() => undefined)),
      mk(this.t('exit'), () => void this.exit()),
    );
    panel.append(p, row);
    o.append(panel);
    document.body.append(o);
    this.overlay = o;
    return o;
  }

  private setOverlayText(text: string) {
    const p = this.overlay?.querySelector('p');
    if (p) p.textContent = text;
  }

  private hideOverlay() {
    this.overlay?.remove();
    this.overlay = null;
  }

  protected renderButtons() {
    const c = this.caps;
    if (!c) return nothing;
    // While loading, the 3D button stays where it is, disabled: removing it would slide the next
    // button under the pointer and a double click would open AR (found by the e2e tests).
    const showButton = ['poster', 'error', 'loading'].includes(this.view);
    const loading = this.view === 'loading';
    return html`
      ${
        c.webgl && showButton
          ? html`<button
              type="button"
              class="primary"
              data-mode="3d"
              ?disabled=${loading}
              aria-busy=${loading ? 'true' : 'false'}
              @click=${() => void this.open3D()}
            >
              ${this.t('view3d')}
            </button>`
          : nothing
      }
      ${
        c.ar
          ? html`<button type="button" data-mode="ar" @click=${() => void this.enterAR()}>
              ${this.arLabel || this.t('ar')}
            </button>`
          : nothing
      }
      ${
        c.quickLook && safeUrl(this.usdz)
          ? html`<a class="ql" rel="ar" data-mode="quick-look" href=${safeUrl(this.usdz)}
              ><img src=${safeUrl(this.poster)} alt="" />${this.arLabel || this.t('quickLook')}</a
            >`
          : nothing
      }
      ${
        c.vr && this.vr
          ? html`<button type="button" data-mode="vr" @click=${() => void this.enterVR()}>
              ${this.t('vr')}
            </button>`
          : nothing
      }
    `;
  }

  protected renderHelp() {
    const c = this.caps;
    if (!c) return nothing;
    const lines: Key[] = [];
    if (c.webgl) lines.push('help3d');
    if (c.ar) lines.push('helpAr');
    if (c.quickLook && this.usdz) lines.push('helpQuickLook');
    if (c.vr && this.vr) lines.push('helpVr');
    if (!c.ar && !c.vr && !c.quickLook) lines.push('noXr');
    return lines.map((k) => html`<p class="help">${this.t(k)}</p>`);
  }

  protected override render() {
    const size = parseRealSize(this.realSize);
    const showPoster = this.view === 'poster' || this.view === 'loading' || this.view === 'error';
    return html`
      <figure part="frame">
        <div class="stage" part="stage">
          ${showPoster && safeUrl(this.poster) ? html`<img src=${safeUrl(this.poster)} alt=${this.alt} />` : nothing}
          <div class="canvas"></div>
          ${this.view === 'loading' ? html`<p class="status" role="status">${this.t('loading')}</p>` : nothing}
          ${this.view === 'error' ? html`<p class="status" role="alert">${this.t('error')}</p>` : nothing}
        </div>
        <div class="bar" role="group" aria-label=${this.t('modes')}>${this.renderButtons()}</div>
        ${this.renderHelp()}
        ${
          size
            ? html`<p class="size">
                ${this.t('size')}:
                ${formatSize(size, this.scale, this.uiLang)}${
                  this.scale !== 1 ? html` · ${this.t('scale')} ${this.scale.toFixed(2)}×` : nothing
                }
              </p>`
            : nothing
        }
      </figure>
    `;
  }
}

if (!customElements.get('xr-asset-viewer')) customElements.define('xr-asset-viewer', XRAssetViewer);

declare global {
  interface HTMLElementTagNameMap {
    'xr-asset-viewer': XRAssetViewer;
  }
}
