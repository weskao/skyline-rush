# Shortcuts for the common skyline-rush commands. Run from the repo root.
PNPM := pnpm

# Blender release used to edit and save the .blend masters: the newest one on the owner's machine. Raise it here
# (or override: `make blender-check BLENDER_VERSION=5.4`) when Blender updates. A master is re-saved in this release
# only when it actually changes; untouched masters keep their version and converge over time, never in a bulk re-save.
BLENDER_VERSION ?= 5.3
BLEND_BASE ?= origin/develop
.DEFAULT_GOAL := dev

.PHONY: build desktop desktop-mac help setup dev dev-diag dev-unlocked dev-feature test-unlocked phone phone-diag phone-unlocked perf perf-modes perf-phone run verify deploy publish-github publish-vercel deploy-netlify stop-old-dev reclaim-dev-port garage-art garage-qa garage-perf garage-perf-compare blender-version blender-check

# Dev servers run inside local Auth/Firestore emulators: Google sign-in uses fake accounts and never
# touches production saves. VITE_FIREBASE_EMULATOR points the page at them; Ctrl+C stops both.
# firebase-tools needs Java 21+, which need not be the JDK first on PATH (Android tooling often pins 17).
JAVA21_HOME := $(shell /usr/libexec/java_home -v 21+ 2>/dev/null)
WITH_EMULATORS := $(if $(JAVA21_HOME),PATH="$(JAVA21_HOME)/bin:$$PATH" )VITE_FIREBASE_EMULATOR=1 pnpm dlx firebase-tools@15.34.1 emulators:exec --project skyline-rush-weskao --only auth,firestore

# A second emulator run dies on port 9099 ("port taken"), so stop the earlier run first. Its
# emulators:exec process and every child (Vite would be orphaned otherwise) are stopped, then ports re-checked.
stop-old-dev:
	@pid=$$(lsof -nP -tiTCP:9099 -sTCP:LISTEN 2>/dev/null | head -1); \
	if [ -n "$$pid" ]; then \
	  echo "Stopping earlier dev run (pid $$pid, started $$(ps -o etime= -p $$pid | xargs) ago)"; \
	  all=$$pid; q=$$pid; \
	  while [ -n "$$q" ]; do q=$$(for p in $$q; do pgrep -P $$p; done); all="$$all $$q"; done; \
	  kill $$all; \
	  for i in $$(seq 30); do \
	    [ -z "$$(lsof -nP -iTCP:9099 -iTCP:8080 -sTCP:LISTEN 2>/dev/null)" ] && exit 0; sleep 0.5; \
	  done; \
	  echo "Ports 9099/8080 still busy after 15 s; stop the old run by hand"; exit 1; fi

# This repo's main checkout: every worktree lives under it, so a server started from any of them counts as ours.
REPO_ROOT := $(patsubst %/.git,%,$(shell git rev-parse --path-format=absolute --git-common-dir 2>/dev/null))

# Free port $(1) when every listener on it was started from this repo (any worktree, e.g. an earlier `make phone`),
# so the new server keeps the same URL; another project's listener stays and Vite moves to the next port as before.
reclaim-port = @pids=$$(lsof -nP -tiTCP:$(1) -sTCP:LISTEN 2>/dev/null | sort -u); \
	[ -n "$$pids" ] || exit 0; \
	for p in $$pids; do d=$$(lsof -a -p $$p -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'); \
	  case "$$d/" in "$(REPO_ROOT)"/*) ;; *) exit 0;; esac; done; \
	echo "Port $(1) is held by this project's earlier server (pid $$(echo $$pids)); stopping it to reuse port $(1)"; \
	kill $$pids; \
	for i in $$(seq 30); do [ -z "$$(lsof -nP -tiTCP:$(1) -sTCP:LISTEN 2>/dev/null)" ] && exit 0; sleep 0.5; done; \
	echo "Port $(1) still busy after 15 s; the new server will take the next free port"

reclaim-dev-port:
	$(call reclaim-port,5173)

# Serve at localhost, not 127.0.0.1: Chrome extension site access and storage are per hostname. `pnpm run dev` keeps
# 127.0.0.1 for the Playwright configs.
dev: stop-old-dev reclaim-dev-port node_modules ## `make dev [procedural=1]`: dev server; procedural=1 previews the procedural Roadster
	VITE_PROCEDURAL_ROADSTER=$(if $(filter 1,$(procedural)),1,0) $(WITH_EMULATORS) '$(PNPM) exec vite --host localhost'

# VITE_DIAG=1 compiles in src/crash-log.ts: a live banner with frame counter, lifecycle and input events plus the
# stored crash log. Production builds never include it (scripts/assert-production-locked.mjs refuses the marker).
# Both also stream it to diag-logs/*.jsonl on this Mac (scripts/diag-relay-plugin.mjs; read live: `pnpm run diag:tail`),
# from localhost and Tailscale only; `via=wifi` serves Wi-Fi, whose logs need DIAG_ALLOW_LAN=1 (unencrypted).
dev-diag: stop-old-dev reclaim-dev-port node_modules ## `make dev-diag`: like `make`, with the on-screen diagnostic panel compiled in
	VITE_DIAG=1 $(WITH_EMULATORS) '$(PNPM) exec vite --host localhost'

phone-diag: ## `make phone-diag [name|off] [y=1]`: like `make phone`, with the on-screen diagnostic panel compiled in
	VITE_DIAG=1 $(MAKE) phone $(if $(y),y=$(y)) $(if $(via),PHONE_VITE_ARGS="--via $(via)") $(if $(DEV_FEATURE_NAME),DEV_FEATURE_NAME=$(DEV_FEATURE_NAME))

# Compile with the development-only access implementation. Never produces a distributable build.
dev-unlocked: stop-old-dev reclaim-dev-port node_modules ## `make dev-unlocked`: local Vite playtest with all race-ready tracks, cars, paints and equipment
	$(WITH_EMULATORS) '$(PNPM) exec vite --host localhost --config vite.unlocked.config.js'

test-unlocked: dev-unlocked ## Alias: `make test-unlocked` also opens the all-unlocked local dev server

# Same menu and flags as the personal /phone-dev skill. Serves the normal locked config with no emulators.
# `make phone <name>` serves that branch (or feature/<name>) from its worktree;
# `make phone off` stops every server phone-dev started (like `/phone-dev off`), so a branch named `off` can't be served.
# `y=1` skips the menu: every question takes its Recommended option and each choice is printed (e.g. `make phone y=1 my-feature`).
PHONE_DEV := $(HOME)/.claude/skills/phone-dev/scripts/phone_dev.py
phone: node_modules ## `make phone [name|off] [y=1]`: menu (y=1: Recommended answers, no prompts) to start, check or stop a phone dev server; `off` stops them all
	@test -f "$(PHONE_DEV)" || { echo "make phone needs the phone-dev skill at $(PHONE_DEV)"; exit 1; }
	@python3 "$(PHONE_DEV)" $(if $(filter off,$(DEV_FEATURE_NAME)),--off,--interactive $(if $(y),--yes) $(if $(DEV_FEATURE_NAME),--branch $(DEV_FEATURE_NAME)) $(PHONE_VITE_ARGS))

# The unlocked config binds 127.0.0.1 so `make dev-unlocked` stays Mac-only; phone-dev's own `--host 0.0.0.0` CLI
# flag overrides it, so this is the only phone-reachable all-unlocked server. Still a dev server: never a build.
phone-unlocked: ## `make phone-unlocked [name|off] [y=1]`: phone Vite playtest with all race-ready tracks, cars, paints and equipment
	$(MAKE) phone PHONE_VITE_ARGS="-- --config vite.unlocked.config.js" $(if $(y),y=$(y)) $(if $(DEV_FEATURE_NAME),DEV_FEATURE_NAME=$(DEV_FEATURE_NAME))

# Frame times of production builds, read from the in-game `?perf` strip. BASE=<git ref> (e.g. main) adds an A/B
# baseline built in .claude/worktrees/perf-<sha>. Desktop throttles Chrome's CPU; phone mode asks like `make phone`
# (version, Tailscale/Wi-Fi, Telegram) for anything not passed and logs Android temperatures.
PERF_ARGS = $(if $(BASE),--base $(BASE)) $(if $(RATE),--rate $(RATE)) $(if $(ROUNDS),--rounds $(ROUNDS)) $(if $(RACE_SECONDS),--seconds $(RACE_SECONDS)) $(if $(VIA),--via $(VIA)) $(if $(TG),--tg $(TG)) $(if $(VIEWPORT),--viewport $(VIEWPORT))
perf: node_modules ## `make perf [BASE=main] [RATE=6] [ROUNDS=3] [VIEWPORT=desktop]`: p50/p95/fps of a race in CPU-throttled Chrome
	$(PNPM) run build
	node scripts/perf.mjs desktop $(PERF_ARGS)

# Scenario frame times for new content vs Classic (dev server, themed hazards loaded in-page); JSON in artifacts/perf-modes/.
perf-modes: node_modules ## `make perf-modes [RATE=6] [ROUNDS=3] [VIEWPORT=desktop]`: p50/p95, draw calls, triangles: Classic vs themes, Obstacle Run, Endless
	$(PNPM) run build
	PERF_MODES=1 RATE=$(or $(RATE),6) ROUNDS=$(or $(ROUNDS),3) $(if $(RACE_SECONDS),RACE_SECONDS=$(RACE_SECONDS)) $(if $(VIEWPORT),VIEWPORT=$(VIEWPORT)) pnpm exec playwright test tests/perf-modes-browser.spec.js --reporter=line

perf-phone: export SKYLINE_PERF_METRICS = $(PERF_METRICS)
perf-phone: export SKYLINE_PERF_SEED = $(PERF_SEED)
perf-phone: node_modules ## `make perf-phone [BASE=main] [VIA=tailscale|wifi|auto] [TG=0] [PERF_METRICS=deep] [PERF_SEED=12345]`: device frame metrics and available phone sensors
	$(PNPM) run build
	node scripts/perf.mjs phone $(PERF_ARGS)

# Fetches origin/feature/<name> into .claude/worktrees/<name> without checking it out here.
# The branch name is an extra goal; an empty rule stops make from requiring a file by that name.
dev-feature: ## `make dev-feature <name>`: that feature branch, all-unlocked, https://127.0.0.1:5443
	$(call reclaim-port,5443)
	node scripts/dev-feature.mjs $(filter-out $@,$(MAKECMDGOALS))

DEV_FEATURE_ARGS := $(filter-out dev-feature phone phone-diag phone-unlocked,$(MAKECMDGOALS))
DEV_FEATURE_NAME := $(filter-out dev dev-diag dev-unlocked test-unlocked run deploy node_modules,$(DEV_FEATURE_ARGS))
ifneq ($(filter dev-feature phone phone-diag phone-unlocked,$(MAKECMDGOALS)),)
ifneq ($(DEV_FEATURE_NAME),)
$(eval $(DEV_FEATURE_NAME):;@:)
endif
endif

# Production-style artifact without deployment.
build: node_modules ## `make build`: compile the site locally without publishing
	$(PNPM) run build

DESKTOP_SYSTEM = $(shell uname -s)
desktop: ## `make desktop [fullscreen=1]`: play the macOS app in a window or fullscreen; Windows support is planned
ifneq ($(filter desktop,$(MAKECMDGOALS)),)
ifeq ($(OS),Windows_NT)
desktop:
	$(error Windows desktop support is planned)
else ifeq ($(DESKTOP_SYSTEM),Darwin)
desktop: node_modules
	$(PNPM) exec vite build --config vite.desktop.config.js
	$(PNPM) exec electron desktop$(if $(filter 1,$(fullscreen)), --fullscreen)
else
desktop:
	$(error Desktop play currently requires macOS)
endif
endif

# One target per entry of DESKTOP_TARGETS (scripts/desktop/targets.mjs). The second line plays the app from the
# finished DMG in a window on this Mac, with a temporary profile.
desktop-mac: node_modules ## `make desktop-mac`: build the macOS app (Apple silicon) and DMG into dist-desktop/, then race in it; uploads nothing
	node scripts/desktop/build.mjs mac
	$(PNPM) exec playwright test -c playwright.desktop.config.js

# test:browser builds dist/ first via pretest:browser, so build is not run separately.
run: node_modules ## `make run`: unit tests, production build and Chrome browser tests
	$(PNPM) test
	$(PNPM) run test:browser

# The complete local merge-readiness gate: default browser tests already build the locked
# production bundle; the authored World Tour fixture uses its own Playwright config.
# World Tour runs even when the main browser suite fails, so one run reports both; the gate
# still fails if either stage does (tests/make-verify-stages.test.js).
# Manual real-game/WebGL evidence and exact-commit CI still need separate review.
verify: node_modules ## `make verify`: type checks, units, production build, browser and World Tour suites
	$(PNPM) run typecheck
	$(PNPM) test
	@if [ -z "$${PLAYWRIGHT_PORT:-}" ]; then \
	  PLAYWRIGHT_PORT=$$(node scripts/free-local-port.mjs) || exit 1; \
	fi; \
	export PLAYWRIGHT_PORT; \
	failed=; \
	$(PNPM) run test:browser || failed="browser"; \
	pnpm exec playwright test --config=playwright.world-tour.config.js || failed="$${failed:+$$failed, }World Tour"; \
	if [ -n "$$failed" ]; then echo "make verify: failed stage(s): $$failed" >&2; exit 1; fi

# Garage overhaul gates: concept-art bytes and inventory, then Garage units and Chrome specs.
garage-art: ## `make garage-art`: recompute concept-art hashes, sizes, masters, preview links and icon paths
	node scripts/verify-garage-concept-art.mjs

garage-qa: node_modules garage-art ## `make garage-qa`: Garage unit tests, then the Garage Chrome specs on a fresh build
	node --test tests/garage-*.test.js tests/wave3-demo-*.test.js
	node scripts/build-garage-browser.mjs
	pnpm exec playwright test tests/garage-*browser.spec.js tests/motorsport-garage-*browser.spec.js tests/wave3-demo-*browser.spec.js

garage-perf: node_modules ## `make garage-perf [ROUNDS=3]`: Garage tab-cycle and Trial Shop scroll sample (frames, long tasks, heap) on desktop and a 6x-throttled phone
	node scripts/build-garage-browser.mjs
	GARAGE_PERF=1 pnpm exec playwright test tests/garage-interaction-perf-browser.spec.js --workers=1 --repeat-each=$(or $(ROUNDS),3)

garage-perf-compare: ## `make garage-perf-compare A=perf/on B=perf/off`: per-profile medians of two `make garage-perf` result folders and the B minus A change
	node scripts/garage-perf-compare.mjs $(A) $(B)

# Lists every target that carries a `## description`.
blender-version: ## `make -s blender-version`: print the Blender release the .blend masters are saved in
	@echo $(BLENDER_VERSION)

blender-check: ## `make blender-check [BLEND_BASE=ref]`: changed .blend masters must be saved in BLENDER_VERSION
	python3 scripts/assets/check-blend-version.py --version $(BLENDER_VERSION) --base $(BLEND_BASE)

help: ## `make help`: list these commands
	@awk -F':.*## ' '/^[a-z-]+:.*## /{printf "  %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# CI checks remote main or the specified release tag before publishing.
RELEASE_REF ?= main
deploy: publish-vercel ## Publish to Vercel (default)

publish-vercel: ## Publish remote main (or RELEASE_REF=vX.Y.Z) to Vercel
	gh workflow run ci.yml --ref "$(RELEASE_REF)" -f platform=vercel

publish-github: ## Publish remote main (or RELEASE_REF=vX.Y.Z) to GitHub Pages
	gh workflow run ci.yml --ref "$(RELEASE_REF)" -f platform=github-pages

# Deploys the current checkout straight from this Mac; run the pinned Netlify command with login once per machine.
# GARAGE_VFX_RELEASE_MODE and VITE_WAVE3_FIRESTORE_PREVIEW match the Pages deploy pins in ci.yml. The site has Netlify visitor access protection
# (anonymous requests get 401), so the live check asks the Netlify API which deploy is published instead of curl.
# The Telegram line goes through tg-send.sh when it exists (bot type deploy-done; default bot until that exists).
NETLIFY := pnpm --package=netlify-cli@27.16.2 dlx netlify
NETLIFY_SITE := skyline-rush
NETLIFY_URL := https://$(NETLIFY_SITE).netlify.app
TG_SEND := $(HOME)/.claude/scripts/tg-send.sh
# Google sign-in fails with auth/unauthorized-domain on hosts missing from Firebase Auth's authorized domains;
# the project's public config endpoint lists them, so check before building (web API key read from cloud-save.ts).
FIREBASE_API_KEY = $(shell sed -n "s/.*apiKey: '\([^']*\)'.*/\1/p" src/cloud-save.ts)
deploy-netlify: node_modules ## `make deploy-netlify`: production build of this checkout, Netlify deploy, live check, Telegram link
	@curl -fsS "https://identitytoolkit.googleapis.com/v1/projects?key=$(FIREBASE_API_KEY)" \
	  | jq -e --arg d "$(NETLIFY_SITE).netlify.app" '.authorizedDomains | any(. == $$d)' >/dev/null || { \
	  echo "Google sign-in would fail: $(NETLIFY_SITE).netlify.app is not a confirmed Firebase Auth authorized domain."; \
	  echo "Add it: Firebase console > Authentication > Settings > Authorized domains > Add domain"; exit 1; }
	GARAGE_VFX_RELEASE_MODE=trial VITE_WAVE3_FIRESTORE_PREVIEW=1 $(PNPM) run build
	@out=$$($(NETLIFY) deploy --prod --no-build --dir=dist --site $(NETLIFY_SITE) --json \
	  --message "local deploy $$(git describe --tags --always)") || { echo "$$out"; exit 1; }; \
	id=$$(echo "$$out" | jq -r .deploy_id); unique=$$(echo "$$out" | jq -r .deploy_url); \
	live=$$($(NETLIFY) api getSite --data '{"site_id":"$(NETLIFY_SITE).netlify.app"}' | jq -r .published_deploy.id); \
	[ "$$live" = "$$id" ] || { echo "Netlify publishes deploy $$live, not the new $$id"; exit 1; }; \
	echo "Live: $(NETLIFY_URL)/ (deploy $$id, $$unique)"; \
	msg=$$(printf '🚀 skyline-rush 已部署到 Netlify：%s/\n本次部署：%s\n%s @ %s' "$(NETLIFY_URL)" "$$unique" \
	  "$$(git rev-parse --abbrev-ref HEAD)" "$$(git describe --tags --always)"); \
	if [ -f "$(TG_SEND)" ]; then TG_MSG_TYPE=deploy-done bash "$(TG_SEND)" send "$$msg"; else echo "TG: send skipped — $(TG_SEND) not found"; fi

setup: node_modules ## `make setup`: install pnpm dependencies (crucible included) and enable the git hooks; other targets do this too

# Installs dependencies on first run and whenever pnpm-lock.yaml changes; also enables the repo's git hooks.
# A worktree that links node_modules to another checkout keeps the link while both lockfiles match:
# a checkout only bumps the lockfile's mtime, and pnpm install would replace the link with a full copy.
node_modules: package.json pnpm-workspace.yaml pnpm-lock.yaml
	@if [ -L $@ ] && cmp -s pnpm-lock.yaml "$$(readlink $@)/../pnpm-lock.yaml" \
	  && cmp -s package.json "$$(readlink $@)/../package.json" \
	  && cmp -s pnpm-workspace.yaml "$$(readlink $@)/../pnpm-workspace.yaml"; then \
	  echo "node_modules: shared via $$(readlink $@), lockfile unchanged; skipping pnpm install"; \
	else $(PNPM) install --frozen-lockfile; fi
	@git config core.hooksPath .githooks
	@touch $@
