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
import { styles } from './styles.ts';

type State = 'poster' | 'loading' | '3d' | 'ar' | 'vr' | 'error';
type XRSystemLike = Parameters<Engine['startAR']>[0];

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
  private overlay: HTMLDivElement | null = null;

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

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine?.dispose();
    this.engine = null;
    this.overlay?.remove();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('view')) this.dataset.state = this.view;
    if (changed.has('src') && this.engine && this.src) void this.engine.setModel(this.src);
  }

  private fire(name: string, detail: unknown = {}) {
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

  /** Imports three.js and builds the engine once; later calls reuse it. */
  protected async ensureEngine(): Promise<Engine | null> {
    if (this.engine) return this.engine;
    const host = this.renderRoot.querySelector<HTMLElement>('.canvas');
    if (!host || !this.src) return null;
    this.view = 'loading';
    try {
      const { Engine } = await import('./engine.ts');
      this.engine = await Engine.create(
        {
          host,
          label: this.t('viewerLabel', { name: this.alt }),
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          limits: parseLimits(this.minScale, this.maxScale),
          emit: this.onEngine,
        },
        this.src,
      );
      this.view = '3d';
      this.fire('xr-ready');
      return this.engine;
    } catch (err) {
      this.view = 'error';
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
      return null;
    }
  }

  async open3D(): Promise<void> {
    const e = await this.ensureEngine();
    if (e) this.renderRoot.querySelector('canvas')?.focus();
  }

  async enterAR(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystemLike }).xr;
    const e = await this.ensureEngine();
    if (!e || !xr) return;
    const overlay = this.showOverlay();
    try {
      await e.startAR(xr, overlay);
    } catch (err) {
      this.hideOverlay();
      this.fire('xr-error', { message: err instanceof Error ? err.message : String(err) });
    }
  }

  async enterVR(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystemLike }).xr;
    const e = await this.ensureEngine();
    if (!e || !xr) return;
    try {
      await e.startVR(xr, [{ src: this.src, label: this.alt }]);
    } catch (err) {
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

  /** DOM overlay for AR, in the light DOM (dom-overlay needs a document element). Built with the
   * CSSOM, so the page CSP needs no inline styles. */
  private showOverlay(): HTMLDivElement {
    const o = document.createElement('div');
    o.dataset.xrOverlay = '';
    Object.assign(o.style, {
      position: 'fixed',
      inset: 'auto 0 0 0',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      padding: '16px',
      background: 'rgba(0,0,0,0.55)',
      color: '#ffffff',
      font: '16px/1.4 system-ui, sans-serif',
      zIndex: '2147483647',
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
      mk(this.t('photo'), () => void this.engine?.photo()),
      mk(this.t('exit'), () => void this.exit()),
    );
    o.append(p, row);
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
    const loaded = this.view === '3d';
    return html`
      ${
        c.webgl && !loaded
          ? html`<button
              type="button"
              class="primary"
              data-mode="3d"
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
        c.quickLook && this.usdz
          ? html`<a class="ql" rel="ar" data-mode="quick-look" href=${this.usdz}
              ><img src=${this.poster} alt="" />${this.arLabel || this.t('quickLook')}</a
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
          ${showPoster && this.poster ? html`<img src=${this.poster} alt=${this.alt} />` : nothing}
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
