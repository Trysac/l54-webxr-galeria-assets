# Miguel checklist (L54 · XR Showroom)

Everything below needs Miguel's devices, accounts or decisions. The factory left exact commands.

1. **Real Android with ARCore** (Chrome): open an asset page, _View in your space_: reticle on the
   floor, place, move, two-finger turn and scale, photo. Note fps if possible (target 60 on a
   mid-range phone).
2. **Meta Quest** (Quest browser): _/en/vr-room/_, _Enter the VR room_: teleport, snap turn, grab with
   controllers and with hands. Note fps (target 72 with 12 assets). Until done, the README says
   "VR tested on an emulator only" (L54 §7, sheet §13).
3. **iPhone or iPad** (Safari): _View in AR_ opens Quick Look with the right size and colours.
4. **Cloudflare**: token + domain, then `make deploy` (docs/deploy.md). Subdomain proposed: `xr`
   (ADR 0006).
5. **npm**: publish `@trysac/xr-asset-viewer` from `packages/xr-asset-viewer/` after
   `pnpm build:component` (`npm publish --access public`), then point L55 to the published version.
6. **Repository visibility**: stays private by your rule (ADR 0007); `portfolio.yaml` has
   `draft: true` and no repo link.
7. **English review** of the UI texts and alt descriptions (common sheet §15).
8. **Firefox run**: `E2E_ENGINES=all make e2e` on a machine where Playwright's Firefox can start (it
   is blocked by Windows on this laptop).
9. **Resonar** `project-release.v1`: `make release VERSION=1.0.0` wrote
   `evidence/2026-11-21/project-release.json`; confirm the texts and the URL once deployed.
10. **Video**: 20 s vertical AR clip and a VR clip for the README and LinkedIn (phase F7).
