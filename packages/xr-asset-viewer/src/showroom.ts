/**
 * <xr-showroom catalog="assets/room.json" src poster alt>: the VR room with every asset on a
 * pedestal. Outside VR it behaves like <xr-asset-viewer> showing `src` (the room's first asset),
 * so the page always has a working 3D view and the static poster.
 */
import { html, nothing } from 'lit';
import { parseCatalog, safeUrl, type CatalogItem } from './url.ts';
import { XRAssetViewer } from './viewer.ts';

export class XRShowroom extends XRAssetViewer {
  static override properties = { ...XRAssetViewer.properties, catalog: { type: String } };
  declare catalog: string;

  constructor() {
    super();
    this.catalog = '';
    this.vr = true;
  }

  /** The room list (`[{src, label}]`) from the catalog, URLs checked and resolved against it. */
  protected override async roomItems(): Promise<CatalogItem[]> {
    const base = safeUrl(this.catalog);
    if (!base) return super.roomItems();
    const url = new URL(base, document.baseURI);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`catalog ${String(res.status)}`);
    return parseCatalog(await res.json(), url.toString());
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
