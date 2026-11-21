/**
 * <xr-showroom catalog="assets/room.json" src poster alt>: the VR room with every asset on a
 * pedestal. Outside VR it behaves like <xr-asset-viewer> showing `src` (the room's first asset),
 * so the page always has a working 3D view and the static poster.
 */
import { html, nothing } from 'lit';
import type { RoomItem } from './engine.ts';
import { XRAssetViewer } from './viewer.ts';

type XRSystemLike = { requestSession(mode: string, init?: XRSessionInit): Promise<XRSession> };

export class XRShowroom extends XRAssetViewer {
  static override properties = { ...XRAssetViewer.properties, catalog: { type: String } };
  declare catalog: string;

  constructor() {
    super();
    this.catalog = '';
    this.vr = true;
  }

  /** Reads the room list (`[{src, label}]`), resolving paths against the catalog URL. */
  async items(): Promise<RoomItem[]> {
    if (!this.catalog) return [{ src: this.src, label: this.alt }];
    const url = new URL(this.catalog, document.baseURI);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`catalog ${String(res.status)}`);
    const list = (await res.json()) as RoomItem[];
    return list.map((i) => ({ src: new URL(i.src, url).toString(), label: i.label }));
  }

  override async enterVR(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystemLike }).xr;
    const e = await this.ensureEngine();
    if (!e || !xr) return;
    try {
      await e.startVR(xr, await this.items());
    } catch (err) {
      this.dispatchEvent(
        new CustomEvent('xr-error', {
          detail: { message: err instanceof Error ? err.message : String(err) },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  protected override renderButtons() {
    const c = this.caps;
    if (!c) return nothing;
    return html`
      ${
        c.vr
          ? html`<button
              type="button"
              class="primary"
              data-mode="vr"
              @click=${() => void this.enterVR()}
            >
              ${this.t('room')}
            </button>`
          : nothing
      }
      ${
        c.webgl && this.view !== '3d'
          ? html`<button type="button" data-mode="3d" @click=${() => void this.open3D()}>
              ${this.t('view3d')}
            </button>`
          : nothing
      }
    `;
  }
}

if (!customElements.get('xr-showroom')) customElements.define('xr-showroom', XRShowroom);

declare global {
  interface HTMLElementTagNameMap {
    'xr-showroom': XRShowroom;
  }
}
