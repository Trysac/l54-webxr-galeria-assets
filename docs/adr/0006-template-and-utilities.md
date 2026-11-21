# ADR-0006 — Reuse of the L51 template; utilities inline; local gates; Cloudflare

- Status: accepted · Date: 2026-11-21

## Context

The common sheet expects a shared `web-showcase-template` (L51 epic 0) and the utilities u277
(tokens), u177 (component audit), u137 (web vitals), u389 (accessibility statement) and u082
(llms.txt). The protocol replaces GitHub Actions with local gates and GitHub Pages with Cloudflare
Pages.

## Decision

Copied from L51 and renamed: DTCG tokens with the contrast test (accent turquoise), the task runner,
the dist gate, the static server, the devlog report, ESLint/Prettier/knip/html-validate configs.
u277 is `packages/tokens/build.ts`; u177 is axe on every route and state; u389 is the
accessibility page; u082 is `llms.txt.ts`; u137 is not shipped (no telemetry; Lighthouse measures
the vitals locally). `make ci`/`e2e`/`eval` run on the laptop with a pre-push hook; `make deploy`
uses the pinned wrangler.

## Consequences

The second web piece reached a green `ci` in under two hours of work; the template is still a copy,
not a package (a portfolio-level follow-up).
