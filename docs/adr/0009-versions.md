# ADR-0009 — Toolchain versions newer than the sheet

- Status: accepted · Date: 2026-11-21

## Context

The common sheet (§3) names Astro 5, Node 22, TypeScript 5, three.js r17x and Vitest 3, "to be
checked when the work starts" (wave 2 rule: record the versions actually used).

## Decision

Same versions as the L51 template, so the three web pieces stay comparable: Node 24.22.3 (downloaded
by pnpm 10.34.9 for this project only, `devEngines`), Astro 7.4.13, TypeScript 6.0.3 (what
`@astrojs/check` 0.9 supports), Vite 8.3.8, Vitest 5.1.1, Playwright 1.65.1, Lit 3.3.3, three.js
0.187.0, gltf-transform 4.5.1, meshoptimizer 1.3.0, IWER 2.8.0, usd-core 26.11, Lighthouse 13.6.0,
wrangler 4.166.0. All pinned exactly in `package.json`, `pnpm-lock.yaml` and
`requirements-tools.txt`.

## Consequences

Upgrades are explicit commits; `pnpm audit` in `make ci` flags known vulnerabilities.
