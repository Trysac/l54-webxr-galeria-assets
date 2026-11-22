# Journal — L54 · XR Showroom

## 2026-11-21

phase: F6
phase_goal: "v1.0.0 built and validated; waiting on Miguel for devices, deploy and npm"

- 02:34 Private repository created (line L34 → L35 → L54, authorised by Miguel). The template is L51
  (épica 0 lives there): tokens, task runner, dist gate, server and configs copied and renamed.
  Ports 25400–25499. Gestor notified.
- 02:40 Assets: L36 and L37 do not exist yet, so the 12 assets are 4 per kit of the L35 Low-Poly
  Sampler v1.0.0 (ADR 0003). Pipeline with gltf-transform: quantize + meshopt and the palette as
  lossless WebP (4.5 KB instead of 15.6 KB) instead of KTX2 (ADR 0004). Result −64.9 %, short of
  the hoped-for ≥ 70 % because the texture dominates such small models; reported as measured.
- 02:46 USDZ written by our own writer; Pixar's validators (usd-core 26.11) failed all 12 on a
  token/string type at once (E002), fixed in one line. 12/12 pass.
- 02:55 Component (Lit + lazy three.js) and the Astro site; first build 40 pages. Posters are
  rendered by the component itself in headless Chromium; looking at them showed six wrong alt texts
  (E004).
- 03:05–03:20 IWER harness: an emulated Quest 3 with a synthetic floor for hit-test. The tests found
  two real VR bugs (double snap turn, lost trigger after a turn: E007, E008) and led to moving the
  room instead of the user (ADR 0005). AR place/photo, VR teleport, snap turn and grab now pass.
- 03:20–03:35 Gates: dist gate (CSP, HTML, budgets, lazy three.js), Lighthouse 99–100 on mobile,
  strict ESLint and types (the `lang` getter clash, E013). First green `make ci` in 0.9 min.
- 03:36 Evaluation: first frame 1,269 ms on slow 4G (target 1,500), WebKit and iPhone flows pass;
  Firefox is blocked by Windows on this laptop (E015, needs-miguel).
- 03:45 Docs, ADRs, handoff; three independent reviews launched.
- 03:45–04:15 Three independent reviews. The code review found what an emulator cannot: sessions
  requested after an await lose the user activation on phones, the AR photo read a buffer the
  session never fills, overlay taps also placed the model (E017). All fixed; the photo test now
  checks real pixels (E019), and the extended e2e caught a double click that opened AR (E018).
  Security: wording of the photo, URL allow-list, narrower CSP. Architecture: showcase config, link
  check, 16 visual captures, versions ADR, no links to the private repo. Final: `make ci` 1.5 min
  with the IWER sessions, 36 e2e on four profiles, first frame 1,280 ms, Lighthouse 99–100.

## 2026-11-22

- v1.0.2: gallery (`SITE_URL=https://xr.josemiguelgomez.dev pnpm build`, check:dist ok) deployed to Cloudflare Pages at https://xr.josemiguelgomez.dev; checked HTTP 200 on the domain, the gallery renders, no console errors.
- v1.0.3: Cloudflare Web Analytics enabled (cookieless, Miguel's decision). The Astro CSP in `apps/site/astro.config.ts` allows the injected beacon (`script-src https://static.cloudflareinsights.com`) and its reports (`connect-src https://cloudflareinsights.com`), pinned in `scripts/check-dist.ts`. `pnpm ci` green after creating the missing `.tools/venv` from `requirements-tools.txt`; `SITE_URL=https://xr.josemiguelgomez.dev pnpm build` rebuilt and redeployed.
