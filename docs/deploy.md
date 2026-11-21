# Deploy (Cloudflare Pages)

The site is static (`dist/`). Target: `https://xr.<PORTFOLIO_DOMAIN>` on Cloudflare Pages, project
`xr-showroom` (protocol §7; the sheet's GitHub Pages is replaced).

1. Miguel creates the Pages project and an API token with _Pages: Edit_ for it.
2. `.env` (from `.env.example`): `PORTFOLIO_DOMAIN`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
   optionally `PROJECT_SUBDOMAIN` (default `xr`).
3. `make deploy`: builds with the real `SITE_URL`, re-runs the dist gate and uploads with the
   wrangler pinned in `package.json` (never `npx` of an unpinned version).
4. Add the custom domain in the Pages project. `dist/_headers` sets HSTS, `frame-ancestors 'none'`,
   `Permissions-Policy` (camera, microphone and geolocation off; `xr-spatial-tracking` self) and the
   USDZ content type Quick Look needs.

WebXR needs HTTPS, which Pages provides. Monthly cost: USD 0.
