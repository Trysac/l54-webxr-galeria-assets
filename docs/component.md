# `<xr-asset-viewer>` and `<xr-showroom>`

```html
<script type="module" src="/js/xr-asset-viewer.js"></script>
<xr-asset-viewer
  src="/assets/sie-well.glb"
  poster="/assets/sie-well.avif"
  usdz="/assets/sie-well.usdz"
  real-size="1.92 2.5 1.522"
  vr
  alt="Round stone well with a small gable roof"
></xr-asset-viewer>
```

The element shows the poster and the data first. three.js (WebGLRenderer, GLTFLoader, meshopt
decoder) is imported the first time the visitor opens the 3D view or an immersive session, so a page
that never opens it pays 11 KB gzip of JavaScript, not 173 KB.

## Attributes

| Attribute                        | Meaning                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `src`                            | GLB of the model (required)                                                  |
| `poster`                         | Image shown before three.js loads and when WebGL is missing                  |
| `usdz`                           | USDZ for AR Quick Look on iOS; without it there is no AR button on iPhone    |
| `alt`                            | Description of the model for screen readers (also the canvas label)          |
| `real-size`                      | `"x y z"` in metres; the element prints width × depth × height, scaled in AR |
| `min-scale`, `max-scale`         | AR scale limits, 0.25 and 4 by default                                       |
| `ar-label`                       | Text of the AR button                                                        |
| `vr`                             | Offer VR when the browser supports it (one pedestal with this model)         |
| `lang` (or the closest `[lang]`) | UI language, English or Spanish                                              |

`<xr-showroom catalog="/assets/room.json">` takes the same attributes and opens the VR room with
every model of the catalog (`[{ "src": "a.glb", "label": "…" }]`, paths relative to the catalog).

## Modes and order (L54 §3)

`immersive-ar` → `immersive-vr` → Quick Look (`relList.supports('ar')`) → 3D. Only supported modes
get a button; a broken `isSessionSupported` counts as unsupported; without WebGL only the poster and
the data remain.

## Events (bubbling, composed)

| Event                                | `detail`                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `xr-ready`                           | 3D view loaded                                                           |
| `xr-session-start`, `xr-session-end` | `{ mode: 'ar' \| 'vr' }`                                                 |
| `xr-placed`                          | `{ position: [x, y, z] }` in the session's local space, metres           |
| `xr-photo`                           | `{ blob }`: PNG of the canvas (model and overlay, never the camera feed) |
| `xr-error`                           | `{ message }`                                                            |

Methods: `open3D()`, `enterAR()`, `enterVR()`, `exit()`, and `inspect()` (read-only snapshot used by
the tests: state, scale, orbit, VR rig counters, capabilities).

## Keyboard and accessibility

The canvas is focusable (`role="img"` with the alt text). Arrow keys turn, `+`/`-` zoom, `Home`
resets. The instructions for AR and VR are written out before entering a session. Auto-rotation
stops with `prefers-reduced-motion`.

## Theming

Custom properties on the element: `--xr-accent`, `--xr-on-accent`, `--xr-surface`, `--xr-text`,
`--xr-muted`, `--xr-focus`, `--xr-radius`, `--xr-aspect`. The AR overlay is built with the CSSOM,
so the host page needs no `'unsafe-inline'`.

## CSP the host needs

`script-src 'self' 'wasm-unsafe-eval'` (meshopt decoder), `img-src … blob:`,
`connect-src 'self' blob:`, `worker-src 'self' blob:` (ADR 0004).

## Package

`pnpm build:component` writes `packages/xr-asset-viewer/dist/` (ES module, lit and three as
dependencies). Publication as `@trysac/xr-asset-viewer` waits for Miguel's npm account.
