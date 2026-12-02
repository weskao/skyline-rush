---
paths:
  - "src/**/*.js"
  - "src/**/*.vue"
  - "src/**/*.ts"
  - "src/**/*.d.ts"
---

# UI architecture: Vue 3 + strict TypeScript by default

`src/main.js` mounts `App.vue` and then drives most of the UI imperatively (querySelector,
innerHTML, manual `hidden`). That keeps UI state in two places and is how overlays end up covering
controls. Move the event-driven UI to Vue gradually; keep the hot paths plain JS.

## Where code goes

- **Performance-sensitive game core may remain JS.** Existing physics/Three.js renderers,
  shader/scene/effect modules and frame-loop paths do not import Vue or manipulate panel state.
  Keep them JS only where it materially improves stability/performance or avoids a risky rewrite;
  document the exception and expose explicit TypeScript interfaces at their boundaries.
- **Vue 3 + TypeScript is the default for all new UI.** Every new/converted SFC uses
  `<script setup lang="ts">`. New UI controllers, state, services and business logic use `.ts`.
  Do not add more application logic to legacy `.js` or imperatively render Vue-owned DOM.
- **Existing panels migrate one per commit**, move-only first: release notes, history, garage,
  settings, tutorial. Each migration keeps its element ids or updates every test selector it
  breaks, and passes `make verify` on its own.
- **All standalone × controls reuse `src/CloseButton.vue`**, matching the Garage round ×.
  A panel/dialog close uses the panel's name as its required `label` (aria-label); an × that
  removes a row uses an action-specific `label` and retains its own disabled state and handler.
  Never hand-roll an × button or duplicate its border/hover/focus CSS. Labelled navigation
  and acknowledgements ("Got it", "BACK", "Back to game") remain text buttons. Guards:
  `tests/close-button.test.js`, `tests/close-button-browser.spec.js`.
- **`src/main.js` does not grow.** A new feature lands in its own module; a fix inside `main.js`
  is fine. Splitting existing code out is move-only with no behavior change in the same commit.
  It shrinks toward bootstrap and the frame loop; event-driven panels move into Vue SFCs.
- **Plain-JS engine exceptions** cross the boundary via typed adapters and stable snapshots, never
  import Vue or couple the game loop to reactive state. A new exception is justified in code review
  and documented in `TODO.md`. Existing UI/business `.js` is migration debt: convert in small
  TDD-verified slices (RED → GREEN → browser regressions) that preserve desktop/mobile input,
  locales, audio, cloud save, accessibility and finish/pause clickability.

## In-race HUD (per frame)

- Not Vue reactive state: a reactive write per frame re-renders every frame.
- Look up HUD elements once at startup, never `$()` / `querySelector` inside `updateUI` or any
  per-frame path.
- Write `textContent`, `hidden`, `dataset` only when the value changed. ResizeObserver publishers of rounded CSS geometry also skip equal values to avoid root style invalidation; guard `tests/hud-progress-offset.test.js`.
- A HUD change follows `performance-review.md`: measure frame cost before and after.

## Preview Studio camera gestures

- Read the camera's active orbit state when the first pointer starts a gesture. When the last pointer is released, restore that state and keep the adjusted pose. Fixed presets and keyboard rotation can both disable orbit independently of the orbit button. Guard: `tests/garage-studio-browser.spec.js`.
- When an orbit stops or manual rotation takes over, start from the renderer's current angle. Keep orbit, zoom and camera reset visible without horizontal scrolling. Camera reset restores framing while preserving the displayed vehicle pose.

- Garage Studio input is session-scoped: attach pointer/wheel/keyboard listeners only on Studio entry, abort them on Home/close, release owned pointer captures and clear contacts. Repeated visits must not accumulate listeners; preserve the last-contact orbit restore. Guard: `tests/garage-studio-gestures.test.js`. The Garage framing inspection uses a cancellable two-frame queue and observes the shared camera dock only while Garage is open; close cancels pending RAF and disconnects the observer. Guard: `tests/garage-frame-queue.test.js`.

## Types

- **Strict `tsconfig.json` is authoritative** for TypeScript sources and Vue scripts.
  `jsconfig.json` is a *temporary, narrow legacy-JS check* for explicitly listed JS islands, not
  proof of TypeScript migration (neither is JSDoc `checkJs`). `make verify` runs `pnpm run typecheck`.
- Define shared interfaces in `src/game-types.ts`; use `import type`, typed Vue props/emits,
  typed state, and typed engine snapshots/adapters. New/changed TypeScript APIs cannot use
  unexamined `any` or `// @ts-ignore` to bypass type checking.
- Migrate existing `.js` UI/business modules incrementally, with RED → GREEN tests for each
  boundary; preserve plain-JS exceptions only for render/physics/hot loops with rationale.

## Verification

- TypeScript UI changes → `pnpm run typecheck` and a failing-before-fix regression test.
- Panel moved to Vue → `pnpm run test:browser` desktop and mobile, plus the overlay clickability
  checks in `ui-phase-interactions.md`; home-screen files → `pnpm run test:layout`.
- Panels that show sound/music controls keep their `src/audio.js` behavior unchanged.

→ Read `docs/ui-change-checklist.md` before adding, redesigning or modifying any UI element,
screen, overlay, interaction or player feedback (audio, quality tiers, iPhone touch, post-race
clickability).

- Garage category selection is idempotent: selecting the already pressed category preserves catalog
  scroll and the manual Studio camera. The delegated camera handler reads the previous
  `aria-pressed` state during click capture, before Vue can render the newly pressed state.
  A real close resets the catalog. A queued close notification must not reset an already reopened dialog. Guards: `tests/motorsport-garage-track-state.test.js`
  and `tests/garage-studio-browser.spec.js`.

- A selected Garage category and its nested demo page are separate state: Back to demo menu keeps the selected Store/Collection category, so pressing it again must reconcile the child page. The child navigation is idempotent when already on the target; preserve scroll and camera for a genuinely unchanged selection. Guards: `tests/motorsport-garage-track-state.test.js` and `tests/wave3-early-access-browser.spec.js`.
