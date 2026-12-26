# Agent guidance

## Skyline Rush release preflight

For `$release`, read `.claude/commands/release.md` as the project release flow.
Run its Phase Q using `.agents/skills/skyline-release-preflight/SKILL.md` before any
release writes. Continue with the project release phases and the existing release script.

## Required 3× HUD asset handoff (2026-11-02)

Read [the 18-image implementation and exact source-use map](docs/designs/mobile-3x-ui-assets.md) before changing HUD art, input geometry, or controls. Original WebP source pixels are kept at 3× with 1× CSS display; this feature branch is for UI art integration only. Never hide functional SVG/accessibility controls beneath art or treat decorative assets as completed game features.

## 2026-11-02 latest source integration checkpoint (overrides historical source-unavailable wording)

**Images actually present:** All **6 original transparent WebP Git blobs** have been copied without re-encoding from `feature/3x-ui-materials` to this branch's `public/feature-assets/garage-store-readiness/raster/`. They have **216×216 original image pixels, displayed at 72×72 CSS px (1×)**. SHA equality checked against every source file in the 59-item [shared asset manifest](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md).

**UI code now exists:** `src/GarageSourceArtGallery.vue` is mounted from `src/GaragePanel.vue` in an expandable Garage source-preview section. `tests/garage-art-source-browser.spec.js` asserts all 6 images, their original dimensions, 1× layout and no invented commerce/reward claim. Image loading has a text fallback. This is **artwork integration only**, NOT an operational checkout, real currency, store ownership grant; those SDD→BDD→TDD gates remain OPEN. Preview art is not approved for production; latest exact-HEAD CI and phone/browser UI evidence still required.

**Implementation**: read this note and the actual image files; do not regenerate or claim they are unavailable. Keep `develop` as integration branch, avoid changes to `main` or payments.

---


## Required Wave 3 asset preflight — verified GitHub source (2026-11-02)

**Before UI implementation or image generation, you MUST read the [verified 59-image 3× material archive](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md), source branch `feature/3x-ui-materials`, archive commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`.** The source WebPs are deliberately committed to a separate archive branch under `docs/designs/3x-asset-library/webp/`; they will **not** be present in this feature checkout until explicitly copied. Never regenerate existing icons just because they are absent here.

**Store's six ready-to-review source images:** `store-cart@3x.webp`, `store-box@3x.webp`, `store-bundle@3x.webp`, `store-tag@3x.webp`, `store-star@3x.webp`, `store-collection@3x.webp`. All stored at **216×216 original pixels, rendered as 72×72 CSS px (1×)**. Preserve original 3× pixel files. The common archive also holds 27 Garage VFX, eight Missions/Rewards, 18 HUD/UI assets; use its complete manifest and SHA list, not assumed links. PNG and original ZIP remain in ChatGPT Library, not Git.

**Required process:** verify source blob and preview alpha/matte, copy only approved WebP icons from `origin/feature/3x-ui-materials:docs/designs/3x-asset-library/webp/garage-store-readiness/` to this feature's `public/feature-assets/garage-store-readiness/raster/`. Use `import.meta.env.BASE_URL` paths, explicit CSS width/height 72 px, `object-fit: contain`, fallback to existing SVG/text, accessible labels and 44 CSS px touch targets; run SDD→BDD→TDD and exact-HEAD CI, plus desktop/mobile real visual checks. **No active storefront, checkout, prices, paid entitlement or fake currency balance may be created from artwork.** Images are source candidates, not completed UI or acceptance.

**Integration target is `develop` (never `main`).** Historical `main` or 'no PNG/WebP exists' statements below are superseded on those points; retain all other prerequisites and no-merge-without-approval rules.

---



## Required Wave 3 asset preflight — verified GitHub source (2026-11-02)

**MANDATORY before implementing or generating images:** Read the [59-file source catalog](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md) on **`feature/3x-ui-materials`**, pinned archive commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`. This is a **separate Git branch**, so no WebP source files automatically exist in this feature checkout; do not mistake that for missing artwork. Confirm the current archive head and exact Git blobs before copying. Original PNGs and ZIPs remain in the ChatGPT file library; Git holds 59 authentic 3× WebPs under `docs/designs/3x-asset-library/webp/`.

**Economy scope:** This branch implements ownership/entitlement contracts, not artwork. Read the shared library to discover already-available 27 Garage VFX, eight Rewards, six Store and 18 Mobile UI image assets; don't invent duplicate icons or infer currencies/ownership. Source images stay unused here unless actual UI work is separately approved.

**3× pixels → 1× layout:** 288×288 → 96×96 CSS px; 216×216 → 72×72 CSS px; 432×156 → 144×52 CSS px. **Never shrink the stored 3× image file to 1×**, nor render it at 3× CSS size. Prefer existing art over regenerating. Review alpha edges, semantics and accessibility, then copy only approved files into the feature's `public/feature-assets/...` runtime directory; use `import.meta.env.BASE_URL`-compatible URLs, `object-fit: contain`, missing-file/SVG/text fallbacks, actual browser WebGL screenshots and SDD→BDD→TDD with exact-HEAD CI. Source archive existence **does not** mean the feature is implemented, visually approved or shipped.

**Use `develop` as the integration target, not historical `main`.** Do not merge or deploy until prerequisites/CI and explicit user approval. When older text below conflicts about missing raster files or integration target, this 2026-11-02 preflight overrides only those outdated facts.




## 2026-11-02 latest source integration checkpoint (overrides historical source-unavailable wording)

**Images actually present:** All **8 original transparent WebP Git blobs** have been copied without re-encoding from `feature/3x-ui-materials` to this branch's `public/feature-assets/garage-rewards-and-missions/raster/`. They have **288×288 original image pixels, displayed at 96×96 CSS px (1×)**. SHA equality checked against every source file in the 59-item [shared asset manifest](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md).

**UI code now exists:** `src/GarageSourceArtGallery.vue` is mounted from `src/GaragePanel.vue` in an expandable Garage source-preview section. `tests/garage-art-source-browser.spec.js` asserts all 8 images, their original dimensions, 1× layout and no invented commerce/reward claim. Image loading has a text fallback. This is **artwork integration only**, NOT an operational mission validator, payout pipeline, trophy entitlement; those SDD→BDD→TDD gates remain OPEN. Preview art is not approved for production; latest exact-HEAD CI and phone/browser UI evidence still required.

**Implementation**: read this note and the actual image files; do not regenerate or claim they are unavailable. Keep `develop` as integration branch, avoid changes to `main` or payments.

---


## Required Wave 3 asset preflight — verified GitHub source (2026-11-02)

**MANDATORY before implementing or generating images:** Read the [59-file source catalog](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md) on **`feature/3x-ui-materials`**, pinned archive commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`. This is a **separate Git branch**, so no WebP source files automatically exist in this feature checkout; do not mistake that for missing artwork. Confirm the current archive head and exact Git blobs before copying. Original PNGs and ZIPs remain in the ChatGPT file library; Git holds 59 authentic 3× WebPs under `docs/designs/3x-asset-library/webp/`.

**Rewards/Missions source:** eight true-alpha WebPs at `docs/designs/3x-asset-library/webp/garage-rewards-and-missions/` (four mission + four trophy icons, 288×288 source → 96×96 CSS). Do not invent currency or payout values.

**3× pixels → 1× layout:** 288×288 → 96×96 CSS px; 216×216 → 72×72 CSS px; 432×156 → 144×52 CSS px. **Never shrink the stored 3× image file to 1×**, nor render it at 3× CSS size. Prefer existing art over regenerating. Review alpha edges, semantics and accessibility, then copy only approved files into the feature's `public/feature-assets/...` runtime directory; use `import.meta.env.BASE_URL`-compatible URLs, `object-fit: contain`, missing-file/SVG/text fallbacks, actual browser WebGL screenshots and SDD→BDD→TDD with exact-HEAD CI. Source archive existence **does not** mean the feature is implemented, visually approved or shipped.

**Use `develop` as the integration target, not historical `main`.** Do not merge or deploy until prerequisites/CI and explicit user approval. When older text below conflicts about missing raster files or integration target, this 2026-11-02 preflight overrides only those outdated facts.



Read applicable `CLAUDE.md`, `.claude/CLAUDE.md`, and `.claude/rules/*.md` instructions.
At conversation startup, also read `$HOME/.claude/CLAUDE.md` and applicable rules under
`$HOME/.claude/rules/`. Treat these as supplementary guidance, subject to instruction priority.

## Required pre-push file diagnostics (all coding agents)

For source changes, run `node --test tests/module-size.test.js` before committing or pushing.
The local `.githooks/pre-push` enforces it, even when `SKIP_LAYOUT_GATE=1`; API/connector
pushes bypass Git hooks and still require explicit available checks and exact-HEAD CI review.
On failure name each affected source path, current/allowed/excess lines, the failed test,
`.claude/rules/module-size.md` and a reproducible repair command. Do not weaken tests,
raise ceilings or compress unrelated statements to hide violations. Keep existing layout
pre-push checks intact. Do not claim unexecuted checks passed.

## Required quality workflow

For any implementation, follow `docs/regression-first-workflow.md` and its
six gates: source/rules review → test-first RED → shared root-cause GREEN →
cross-track/input regression → `make verify` + real-game visual evidence →
exact-commit GitHub CI `quality-gate`. Record results in `TODO.md`.
Never equate a successful unit test with a complete browser/manual acceptance,
and do not merge, create a PR, tag or deploy without user authorization.

## Codex Fast mode troubleshooting

Verified 2026-10-23 against official OpenAI documentation and installed Codex CLI 0.163.0.

- Do not recommend `/fast` unconditionally. Its availability depends on the interface,
  effective `fast_mode` feature flag, and the active model's advertised service tiers.
- This machine's CLI reported `fast_mode stable false`, although user configuration already
  selected `service_tier = "fast"`. This is evidence of a disabled feature, not proof of
  the desktop app's effective configuration or account entitlement.
- For a new terminal CLI session, use the native invocation below. It enables the feature
  and selects Fast for that invocation without editing the user's configuration:

  ```sh
  codex --enable fast_mode -c 'service_tier="fast"'
  ```

- Read-only check, verified locally to report `fast_mode stable true`:

  ```sh
  codex --enable fast_mode -c 'service_tier="fast"' features list
  ```

  This checks the feature override, not server acceptance or actual inference speed.
  `--strict-config` is not supported by `codex features` in this installed version.
- In the new interactive CLI, check `/` for available commands. Use `/fast` only if listed;
  it toggles the tier, so do not blindly toggle it after explicitly selecting Fast.
  `/statusline` can add a Fast status indicator. If unavailable, inspect `/debug-config`
  and model/account support rather than repeatedly suggesting `/fast`.
- For persistent configuration, official documentation specifies top-level
  `service_tier = "fast"` and `fast_mode = true` in the existing `[features]` table.
  Do not add a duplicate table or automatically modify harness configuration.
- A CLI launch does not change an already running desktop app or conversation. Do not
  invent an app slash command or promise that a custom command can grant Fast access.
- Official subscription Fast mode requires supported models and ChatGPT sign-in;
  API-key sessions are a separate case. Included subscription usage is charged at 2.5x
  Standard; purchased credits and Enterprise pay-as-you-go at 2x, per the checked docs.
- Report the evidence boundary: no paid inference or desktop UI was tested for this note.

Sources:

- https://learn.chatgpt.com/docs/agent-configuration/speed
- https://learn.chatgpt.com/docs/developer-commands
- https://learn.chatgpt.com/docs/config-file/config-reference
