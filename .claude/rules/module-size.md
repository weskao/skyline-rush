---
paths:
  - "src/**/*.js"
  - "src/**/*.ts"
  - "src/**/*.vue"
---

# One module, one reason to change

`src/main.js` grew to 1,881 lines and `src/audio.js` to 403 because each new feature landed in
the file that already had the state it needed. Split by responsibility (SOLID's single
responsibility), not by line count alone.

## Limits (enforced by `tests/module-size.test.js`)

- **A source module stays at or below 400 lines.** Past that, split it before adding more.
- **Legacy files have a ratcheting ceiling** (`LEGACY_CEILINGS` in the test): they may never grow,
  and when one shrinks its ceiling is lowered in the same commit. Never raise a ceiling or add a
  new entry to get a change through; split instead. Translation catalogs are the only data
  exception.
- **A function stays under ~60 lines.** A long `if/else` chain over modes or phases becomes a
  lookup table or one small function per case (as `phaseText` result screens should be).
- **Before committing/pushing source changes:** run `node --test tests/module-size.test.js`.
  The repository's `.githooks/pre-push` enforces this locally, including when the layout gate
  is skipped. GitHub API/connector pushes bypass hooks, so run checks explicitly when available.
- **Actionable failures:** report the exact `src/...` file, current/allowed/excess lines,
  `tests/module-size.test.js`, this rule, and the reproduction command. Fix the source rather
  than adjusting tests or concealing excessive growth. Do not collapse unrelated statements
  onto one line merely to comply; keep code readable and split by actual responsibility.

## Merges

- **Two branches can each keep a file under its limit and still break it once merged.** Trap
  (2026-12-17, `feature/skyline-rush-ui-overhaul` into `develop`): `GaragePanel.vue` 399 + 399 →
  401 and `garage-stage.ts` 399 + 396 → 403, found only after the conflicts were resolved.
- **Enforced by `.githooks/merge-module-size-guard`**, run by `pre-merge-commit` (clean merge) and
  by `pre-commit` while `MERGE_HEAD` exists (resolved conflict): the merge commit is refused and
  the merge stays open. Guard: `tests/merge-module-size-guard.test.js`.
- Resolve inside that merge with a move-only split by responsibility (a data table to its own
  module, one self-contained function out of a factory), plus a test that imports the new module.
  Never squeeze lines, raise a ceiling or revert one side's feature to fit.
- A file within ~10 lines of its limit is split before a change adds to it: another branch is
  probably growing it too.

## Where the seams are

- **Pure logic vs. side effects.** Decide *what* happens in a pure, typed `.ts` function you can
  unit-test with a plain object; keep DOM, Web Audio, WebGL and storage writes in a thin caller.
  Examples: `race-audio-events.ts` (which sounds) vs. `audio.js` (how they sound);
  `music-tracks.ts` (song data) vs. the synthesizer.
- **Data vs. code.** Tables (songs, presets, catalogs, track configs) live in their own module.
- **One controller per screen area.** Event-driven UI goes in a `setupXxxUI(deps)` TypeScript
  controller (see `garage-ui.ts`, `track-swipe-ui.ts`). It receives what it needs as callbacks
  (`getRace()`, `showTracks()`), never imports `main.js` and never reaches for another
  controller's private variables (dependency inversion). It returns only the functions others
  must call.
- **Business rules out of UI.** Records, unlocks, rewards and sync merges are services with
  their own tests, called by the UI, not written inside a click handler or `phaseUI`.
- **Per-frame paths stay lean.** Splitting a hot path must not add allocations, reactive writes
  or DOM queries per frame: reuse objects, look elements up once (`ui-architecture.md`).

## Doing the split

- Move-only first: no behavior change in the same commit (`ui-architecture.md`).
- A move that leaves a caller behind fails only at runtime in plain JS (an audio slider threw on
  every drag after `showChannel` moved out). `tests/legacy-js-names.test.js` compiles
  `src/**/*.js` and fails on any unresolved identifier; keep it green, never filter it.
- RED → GREEN: a test imports the new module (and asserts the old file no longer holds the moved
  code) and fails before the move; the existing suite stays green after it.
- Patterns are tools, not goals: no factory, interface or base class without a second real
  implementation. Two look-alike blocks that change for different reasons stay separate.
