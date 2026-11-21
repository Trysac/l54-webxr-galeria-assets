# XR Showroom

Pon assets low-poly en tu sala (RA) o recórrelos en RV desde un enlace, sin instalar ninguna app.

[English](README.md) · Licencia: código MIT, modelos CC0 · Estado: v1.0.1, repositorio privado ·
Validación local: `make ci` / `make e2e` / `make eval` (sin GitHub Actions, protocolo §3.4)

<img src="docs/img/gallery-light.png" alt="Galería, tema claro" width="49%"> <img src="docs/img/gallery-dark.png" alt="Galería, tema oscuro" width="49%">

<img src="docs/img/mobile-light.png" alt="Móvil, tema claro" width="24%"> <img src="docs/img/mobile-dark.png" alt="Móvil, tema oscuro" width="24%">

## Qué hace

Una galería bilingüe (ES/EN) de 12 assets low-poly CC0 del
[Low-Poly Sampler (L35)](https://github.com/Trysac/l35-blender-assets-as-code). Cada página de
asset ofrece solo lo que el dispositivo admite:

| Dispositivo                   | Modo                                                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chrome en Android con ARCore  | **RA** (`immersive-ar`): retícula con hit-test, toca para colocar o mover, dos dedos para girar o escalar (0,25×–4×), anclas y estimación de luz si existen, sombra de contacto, foto del lienzo |
| Navegador de Meta Quest       | **RV** (`immersive-vr`): sala neutra con cada asset en un pedestal, teletransporte, giro por pasos, selección por rayo, coger con mandos o con un pellizco                                       |
| Safari en iPhone y iPad       | **RA con Quick Look** usando un USDZ que genera el pipeline                                                                                                                                      |
| Cualquier navegador con WebGL | **Vista 3D**: arrastre, rueda o teclado (flechas giran, + y − acercan, Inicio vuelve); la autorrotación se detiene con movimiento reducido                                                       |
| Sin WebGL o sin JavaScript    | Póster y datos, siempre presentes                                                                                                                                                                |

Todo vive en un web component, `<xr-asset-viewer>`, que la tienda L55 reutiliza para su botón
"Ver en tu espacio". three.js solo se descarga cuando el visitante abre el visor.

## Por qué existe / en qué se diferencia

Las demos oficiales de three.js y `<model-viewer>` muestran una escena. Este repositorio es la
cadena completa para assets propios: pipeline con presupuestos y validadores, galería curada,
componente reutilizable y **pruebas automatizadas de sesiones de RA y RV** en un Quest 3 emulado,
algo poco común en repositorios públicos.

## Medido (generado desde `evidence/metrics.json`, `assets/report.json` y `.cache/dist-report.json`)

|                                |                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pipeline de assets             | 12 glb: 323.520 → 113.404 bytes (−64,9 %, −60,7 % con gzip); validador de Khronos con 0 errores y 0 avisos                                                                                                          |
| USDZ                           | 12/12 pasan los 30 validadores de Pixar USD y las reglas de Quick Look                                                                                                                                              |
| Primer fotograma del visor 3D  | mediana de 1.280 ms con 4G lenta simulada (objetivo < 1.500 ms)                                                                                                                                                     |
| JavaScript                     | 12 KB gzip al llegar; 174 KB al abrir el visor (presupuesto 180 KB)                                                                                                                                                 |
| Lighthouse móvil, mediana de 3 | 99–100 rendimiento, 100 accesibilidad, 100 buenas prácticas, 100 SEO en 5 rutas                                                                                                                                     |
| Pruebas                        | 80 unitarias (98 % de la lógica pura); 36 e2e en Chromium, Pixel 7, WebKit e iPhone 14, incluidas las sesiones RA/RV con IWER y 16 capturas visuales; axe con 0 problemas graves en todas las rutas, claro y oscuro |

Aún sin medir: fps en un Quest real y en un Android de gama media, y la prueba en dispositivos
reales de RA y Quick Look (pendientes de Miguel). Hasta entonces, **la RV está probada solo en
emulador**.

## Inicio rápido

```sh
corepack pnpm install          # pnpm descarga Node 24 solo para este proyecto
corepack pnpm dev              # http://127.0.0.1:25400
make ci                        # validación local completa, cerca de 1 minuto
```

`make setup` instala además los navegadores de Playwright, las herramientas de Python
(`.tools/venv`: usd-core, pyyaml, jsonschema) y el hook pre-push. `make doctor` explica lo que falte.

## Usar el componente (5 líneas)

```html
<script type="module" src="/js/xr-asset-viewer.js"></script>
<xr-asset-viewer
  src="/assets/sie-well.glb"
  poster="/assets/sie-well.avif"
  usdz="/assets/sie-well.usdz"
  real-size="1.92 2.5 1.522"
  vr
  alt="Pozo de piedra redondo con techo a dos aguas"
></xr-asset-viewer>
```

Atributos, eventos y temas: [docs/component.md](docs/component.md). El paquete
`@trysac/xr-asset-viewer` se compila en `packages/xr-asset-viewer/dist/`; la publicación en npm
está pendiente (cuenta de Miguel).

## Personalizar

- Assets: `scripts/assets/catalog.ts` (id, kit, archivo fuente, nombres y texto alternativo ES/EN),
  el glb en `assets/source/`, luego `make assets posters`.
- Aspecto: `packages/tokens/tokens.json` y `pnpm tokens`; el componente sigue a la página con las
  propiedades `--xr-*`.
- Presupuestos: `apps/site/src/lib/schema.ts` (por asset) y `scripts/check-dist.ts` (por página).

Decisiones en [docs/adr/](docs/adr/), revisiones en [docs/reviews/](docs/reviews/), pendientes de
Miguel en [docs/handoff/miguel-checklist.md](docs/handoff/miguel-checklist.md).

## Construido con la fábrica

Hecho por la fábrica de agentes de Trysac (Claude Code) a partir de la ficha L54; cada sesión,
error y validación está en [`devlog/`](devlog/) y resumido en
[docs/development-report.md](docs/development-report.md).
