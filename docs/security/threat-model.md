# Threat model (STRIDE)

**Assets:** visitors of the gallery and of host pages that embed the component; integrity of the
published models and package.

| STRIDE          | Threat                                                           | Mitigation                                                                                                  | Status         |
| --------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------- |
| Tampering       | Injected script in a page                                        | hashed CSP, no inline handlers, `textContent`/Lit templates only, JSON-LD escaped                           | done           |
| Tampering       | Malicious glb or USDZ                                            | only committed sources, Khronos validator 0/0, USD validators, budgets                                      | done           |
| Info disclosure | Camera image leaks in AR                                         | WebXR never exposes it (no camera-access feature requested); the photo is the 3D canvas only, saved locally | done           |
| Tampering       | Host page passes a `javascript:` or hostile URL to the component | scheme allow-list (http, https, blob, relative); catalog shape checked; hosts must pass trusted URLs        | done           |
| Info disclosure | Tracking                                                         | no cookies, analytics or third-party requests; only theme and language in localStorage                      | done           |
| DoS             | Huge models freeze phones                                        | per-asset budgets (15k triangles, 1.5 MB), viewer JS budget 180 KB                                          | done           |
| Clickjacking    | Gallery framed                                                   | `frame-ancestors 'none'` in `_headers` (a meta CSP cannot set it)                                           | done on deploy |
| Supply chain    | npm dependencies                                                 | lockfile, `pnpm audit`, pinned wrangler, self-hosted decoders                                               | done           |
| Supply chain    | Python tools (usd-core, pyyaml, jsonschema)                      | pinned versions, dev-only, nothing ships; no hashes, no Dependabot (no GitHub automation)                   | accepted       |
| Elevation       | `'wasm-unsafe-eval'`                                             | allows WebAssembly compilation only, not `eval`; needed by the meshopt decoder                              | accepted       |

Not applicable: no server, accounts, payments or model calls.
