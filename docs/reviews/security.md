# Security review — resolutions

Reviewer: independent agent, read-only, built output inspected. Verdict: nothing critical or high.
Verified: hashed meta CSP on every page (no `'unsafe-*'` except `'wasm-unsafe-eval'`), `_headers`,
no `innerHTML`/`eval`, JSON-LD escaped, no `camera-access` feature requested, localStorage limited to
theme and language, external links with `rel="noopener noreferrer"`, IWER absent from `dist/`,
pinned dependencies and wrangler, secrets ignored.

| ID   | Sev    | Finding                                                                     | Resolution                                                                                                                               |
| ---- | ------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| SR-1 | Medium | Docs claimed the photo included the overlay; the gallery never saved it     | Fixed: wording says "rendered 3D canvas only" (SECURITY.md, privacy page, threat model); the gallery saves the photo as a local download |
| SR-2 | Medium | SECURITY.md linked a missing review file                                    | Fixed: this file                                                                                                                         |
| SR-3 | Low    | `worker-src blob:` not needed (the meshopt decoder runs on the main thread) | Fixed: `worker-src 'self'`; ADR 0004 corrected                                                                                           |
| SR-4 | Low    | URL schemes not checked in `src`/`poster`/`usdz` and catalog entries        | Fixed: `url.ts` allow-list (http, https, blob, relative) and catalog shape check; unit tests                                             |
| SR-5 | Low    | Python tools pinned without hashes; no Dependabot                           | Accepted: dev-only tools, nothing ships; no GitHub automation by protocol §3.4. Recorded in SECURITY.md and the threat model             |
| SR-6 | Info   | `serve.ts` comment overstated the headers it mirrors                        | Fixed: comment                                                                                                                           |
| SR-7 | Info   | gitleaks allowlist regexes unanchored                                       | Fixed: anchored                                                                                                                          |
