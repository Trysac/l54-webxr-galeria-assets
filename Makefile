# XR Showroom (l54-webxr-galeria-assets). Thin wrapper over the pnpm scripts: every validation
# target runs scripts/task.ts, which appends its line to devlog/ci.jsonl. There is no `up`: the
# site is static and needs no containers (odd/tasks/docker-phase.md). Ports: 25400-25499.
SHELL := /bin/sh
.DEFAULT_GOAL := help
PNPM ?= corepack pnpm
PY ?= .tools/venv/Scripts/python
export COREPACK_ENABLE_DOWNLOAD_PROMPT = 0

.PHONY: help setup install dev build assets posters ci e2e eval load lighthouse doctor deploy report release

help: ## List targets
	@grep -hE '^[a-zA-Z_ -]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  %-12s %s\n", $$1, $$2}'

setup: install ## Dependencies, Playwright browsers, Python tools (.tools/venv) and the pre-push hook
	$(PNPM) setup:hooks
	$(PNPM) exec playwright install chromium firefox webkit
	python -m venv .tools/venv && $(PY) -m pip install -q -r requirements-tools.txt

install: ## Install dependencies (pnpm downloads Node 24 for this project only)
	$(PNPM) install --frozen-lockfile

dev: ## Site dev server on http://127.0.0.1:25400
	$(PNPM) dev

build: ## Site into dist/ and the component package into packages/xr-asset-viewer/dist/
	$(PNPM) build

assets: ## Asset pipeline: optimised glb, USDZ and xr-asset.v1 JSON from assets/source/
	$(PNPM) assets:build

posters: ## Render posters and Open Graph cards with the component (needs a built site)
	$(PNPM) build:site && $(PNPM) assets:posters

ci: ## Full local validation (< 10 min); logs to devlog/ci.jsonl
	$(PNPM) run ci

e2e: ## Playwright + axe + IWER XR sessions (E2E_ENGINES=all adds Firefox, WebKit and iPhone)
	$(PNPM) e2e

eval: ## First frame on slow 4G, Lighthouse, pipeline figures into evidence/
	$(PNPM) eval

load lighthouse: ## Lighthouse mobile, 3 runs per route, median, with the gates
	node scripts/task.ts load

doctor: ## Explain what is missing (toolchain, browsers, Python tools, deploy settings)
	node scripts/doctor.mjs

report: ## Regenerate docs/development-report.md from devlog/
	$(PNPM) devlog:report

release: ## Write evidence/<date>/project-release.json: make release VERSION=1.0.0
	$(PNPM) release $(VERSION)

deploy: ## Build with the real URL and deploy to Cloudflare Pages (stops if settings are missing)
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; $(PNPM) deploy
