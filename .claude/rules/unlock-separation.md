---
paths:
  - "vite*.config.js"
  - "src/main.js"
  - "src/access/**"
  - "src/car-catalog.ts"
  - "src/garage-car-actions.ts"
  - "src/garage-skin-runtime.ts"
  - "src/Wave3DemoStore.vue"
  - "src/GarageWheelRims.vue"
  - "src/wave3-browser-experience.ts"
  - "src/wave3-local-demo.ts"
  - "src/wheel-rim-preference.ts"
  - "scripts/assert-production-locked.mjs"
  - "scripts/*garage*.mjs"
  - "src/garage-release-*.ts"
  - ".github/workflows/ci.yml"
  - "scripts/dev-feature.mjs"
  - "Makefile"
  - "tests/access-build.test.js"
  - "tests/dev-feature.test.js"
---

# Test-only unlock must never ship

Mechanism (keep every link intact):

- `src/main.js` imports `@progression-access`.
- `vite.config.js` resolves it to `src/access/production.ts` (dev and release).
- `vite.unlocked.config.js` resolves it to `src/access/dev-unlocked.ts`, binds localhost by default,
  and must keep rejecting `build` and `preview`.
- The unlocked config selects the full local Garage catalog, the in-memory selection store
  and the Store equip button through Vite. Standard and production builds resolve the normal
  package imports, even when the public trial is enabled.
- `pnpm run build` runs `scripts/assert-production-locked.mjs` against `dist/`.

Forbidden replacements: runtime `if (dev)`, URL/query params, `import.meta.env` flags, console
commands, any shipped toggle, exposing the unlocked config via a public preview build.

Enforce the shared Garage and Store playtest access rule below through the existing
catalogs and equipment paths. The unlocked rim picker uses `WHEEL_RIMS` and the same Wave 3
selection snapshot as the renderer. Keep its checkpoint in memory and validate catalog IDs.
Verify direct application on both surfaces, zero wallet and inventory changes, and normal trial
purchase rules. Keep test unlocks and equipment picks out of device and cloud saves.

After changing unlocks, catalogs, aliases, build scripts or Vite config: verify standard and
unlocked modes and inspect both the locked and public trial production bundles for leakage.

Security boundary: progress and cosmetics are client-side `localStorage`; the release check is
a guardrail, not payment enforcement. Monetized content needs server-side entitlement and
purchase verification.

Details: `docs/local-unlocked-testing.md`.

Garage cosmetics release mode, `GARAGE_VFX_RELEASE_MODE` or the Pages deploy pin
→ Read `docs/garage-release-policy.md`.

## Shared Garage and Store playtest access

`make dev-unlocked`, `make test-unlocked`, `make phone-unlocked` and `make dev-feature`
make every implemented Garage and Store item directly usable for local playtesting.
This applies to current and future cars, paints, wheel rims, VFX and other equippable
items from their shared catalogs. Expose preview and equip wherever the item appears,
without purchases, currency, progression or ownership prerequisites. Equipped choices
carry into the car's normal Garage, Home and race rendering. Keep them in page memory,
with per-car selections where applicable. Normal dev and release builds use standard
eligibility and saves.
