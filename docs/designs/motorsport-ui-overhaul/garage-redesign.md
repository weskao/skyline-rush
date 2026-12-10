# Garage redesign (overhaul 18-02)

Owner request (2026-12-10): bring the Garage closer to the reference boards in
`visual-overhaul-preview.html` and make it easier to operate, with clear click/press,
fine-pointer hover, tab-change and expand/collapse feedback.

References: `concept-art/12-desktop-garage.webp`,
`concept-art/color-followup/garage-overhaul.webp`, `all-surfaces-color*.webp`, `#garage-badge-redraw`.
The boards set art direction, not pixel targets.

## What changed

- **Hover (fine pointer only).** Paint cards, effect cards, Store concept art and the effect
  actions used to lift 1–3 px on hover, which moved the hit box away from the cursor. They now
  brighten their own edge with an inset rim. Nothing moves and no outer plate is added
  (`button-focus-and-surfaces.md`).
- **Touch press.** Paint, car and effect cards used to shrink to 0.98–0.99 under the finger.
  They now show an inset press shadow on the same face, at full size.
- **Tab change.** The section that a tab reveals fades in from 35% opacity over `--dur-base`
  (240 ms) with `--ease-out`. The selected tab's fill, rim and underline ease over `--dur-fast`
  (120 ms). The change is opacity and paint only: no layout shift, no transform on hit targets,
  and no change to the live canvas.
- **Expand/collapse.** Garage `<details>` panels open and close by animating `block-size` over
  `--dur-base`. Before, they snapped.
- **Effects categories.** "Jump to effect category" used to be a two-column block of
  full-width buttons (3 rows). It is now a wrapping chip row (2 rows at desktop and 844×390),
  still with 44 px targets and the same DOM and keyboard order.
- **Calm modes.** With reduced motion, VFX Comfort, VFX Off or forced colors, everything above
  happens immediately. No continuous animation was added.

Sources: `src/garage-interaction-feedback.css` (new), `src/garage-section-layout.css`,
`src/GarageSkinCatalog.vue`, `src/GarageCarPicker.vue`, `src/GarageSourceArtGallery.vue`.
Guard: `tests/garage-interaction-feedback-browser.spec.js`.

## Discrepancy table

| # | Board vs. build | Status | Reason |
| --- | --- | --- | --- |
| 1 | Paint card hover lifted the card 3 px and added an outer glow; the board shows a lit edge | Fixed | Inset rim; hit box unchanged (guard: *paint card hover*) |
| 2 | Effect card hover lifted 3 px, the action button lifted 1 px | Fixed | Inset rim / brightness only |
| 3 | Store concept art hover lifted 3 px with an outer halo | Fixed | Inset rim only |
| 4 | Touch press shrank paint, car and effect cards | Fixed | Inset press on the same face (guard: *touch press*, portrait and landscape) |
| 5 | A tab change swapped content with no transition | Fixed | 240 ms opacity fade on the entering section, 120 ms on the tab state (guard: *tab change*) |
| 6 | Folded details snapped open and closed | Fixed | `::details-content` block-size transition (guard: *folded Garage details*) |
| 7 | Effects category jump took 3 rows of a narrow rail | Fixed | Wrapping chip row, 2 rows (guard: *chip row*) |
| 8 | Boards show currency balances, prices and car stat bars | Intentional | No fake economy or stats; the demo store keeps its demo-only commerce, real unlock and ledger |
| 9 | Boards show paint filter categories and mission sub-tabs | Intentional | The data has no such categories; no invented actions |
| 10 | Phone landscape (844×390) Effects: the trial notice and intro still push the category chips below the fold | Intentional (deferred) | The text is the trial ownership disclosure; collapsing it needs owner copy sign-off. Follow-up 18-02a |
| 11 | The landscape board draws a vertical tab rail; the build keeps a 2-row tab grid | Intentional (deferred) | Section-bay and portrait-navigation specs pin the current targets and jumps; a rail move is its own change. Follow-up 18-02a |
| 12 | Studio camera and effect controls | Intentional | Kept as they are, per the brief |
| 13 | Mission and trophy art loop continuously | Intentional | Already present and not decorative chrome; the badge keeps its one-shot motion |

## Screenshots

Captured from the production trial bundle (`node scripts/build-garage-browser.mjs`) with
reduced motion at High graphics. Before = `a445100b`; after = this branch. Desktop images were
scaled to 960 px wide. Tablet is 820×1180, and fold is 844×390 with two vertical segments.

| Surface | Desktop 1440×900 | Portrait 390×844 | Landscape 844×390 | Tablet | Fold |
| --- | --- | --- | --- | --- | --- |
| Cars | [before](garage-redesign/before/desktop-cars.webp) · [after](garage-redesign/after/desktop-cars.webp) | [before](garage-redesign/before/portrait-cars.webp) · [after](garage-redesign/after/portrait-cars.webp) | [before](garage-redesign/before/landscape-cars.webp) · [after](garage-redesign/after/landscape-cars.webp) | [before](garage-redesign/before/tablet-cars.webp) · [after](garage-redesign/after/tablet-cars.webp) | [before](garage-redesign/before/fold-cars.webp) · [after](garage-redesign/after/fold-cars.webp) |
| Paints | [before](garage-redesign/before/desktop-paints.webp) · [after](garage-redesign/after/desktop-paints.webp) | [before](garage-redesign/before/portrait-paints.webp) · [after](garage-redesign/after/portrait-paints.webp) | [before](garage-redesign/before/landscape-paints.webp) · [after](garage-redesign/after/landscape-paints.webp) | [before](garage-redesign/before/tablet-paints.webp) · [after](garage-redesign/after/tablet-paints.webp) | [before](garage-redesign/before/fold-paints.webp) · [after](garage-redesign/after/fold-paints.webp) |
| Effects | [before](garage-redesign/before/desktop-effects.webp) · [after](garage-redesign/after/desktop-effects.webp) | [before](garage-redesign/before/portrait-effects.webp) · [after](garage-redesign/after/portrait-effects.webp) | [before](garage-redesign/before/landscape-effects.webp) · [after](garage-redesign/after/landscape-effects.webp) | [before](garage-redesign/before/tablet-effects.webp) · [after](garage-redesign/after/tablet-effects.webp) | [before](garage-redesign/before/fold-effects.webp) · [after](garage-redesign/after/fold-effects.webp) |
| Missions | [before](garage-redesign/before/desktop-missions.webp) · [after](garage-redesign/after/desktop-missions.webp) | [before](garage-redesign/before/portrait-missions.webp) · [after](garage-redesign/after/portrait-missions.webp) | [before](garage-redesign/before/landscape-missions.webp) · [after](garage-redesign/after/landscape-missions.webp) | [before](garage-redesign/before/tablet-missions.webp) · [after](garage-redesign/after/tablet-missions.webp) | [before](garage-redesign/before/fold-missions.webp) · [after](garage-redesign/after/fold-missions.webp) |
| Store | [before](garage-redesign/before/desktop-store.webp) · [after](garage-redesign/after/desktop-store.webp) | [before](garage-redesign/before/portrait-store.webp) · [after](garage-redesign/after/portrait-store.webp) | [before](garage-redesign/before/landscape-store.webp) · [after](garage-redesign/after/landscape-store.webp) | [before](garage-redesign/before/tablet-store.webp) · [after](garage-redesign/after/tablet-store.webp) | [before](garage-redesign/before/fold-store.webp) · [after](garage-redesign/after/fold-store.webp) |
| Collection | [before](garage-redesign/before/desktop-collection.webp) · [after](garage-redesign/after/desktop-collection.webp) | [before](garage-redesign/before/portrait-collection.webp) · [after](garage-redesign/after/portrait-collection.webp) | [before](garage-redesign/before/landscape-collection.webp) · [after](garage-redesign/after/landscape-collection.webp) | [before](garage-redesign/before/tablet-collection.webp) · [after](garage-redesign/after/tablet-collection.webp) | [before](garage-redesign/before/fold-collection.webp) · [after](garage-redesign/after/fold-collection.webp) |
| Studio | [before](garage-redesign/before/desktop-studio.webp) · [after](garage-redesign/after/desktop-studio.webp) | [before](garage-redesign/before/portrait-studio.webp) · [after](garage-redesign/after/portrait-studio.webp) | [before](garage-redesign/before/landscape-studio.webp) · [after](garage-redesign/after/landscape-studio.webp) | [before](garage-redesign/before/tablet-studio.webp) · [after](garage-redesign/after/tablet-studio.webp) | [before](garage-redesign/before/fold-studio.webp) · [after](garage-redesign/after/fold-studio.webp) |

Hover, press and motion are not visible in a still image. The guard spec measures them in a real
browser (rects, computed transforms and box-shadows, `animationstart`, transition timing).

## Verification

- `tests/garage-interaction-feedback-browser.spec.js`: 8 of 10 cases RED on `a445100b`
  (hover transform, touch scale, no tab fade, 3-row categories, no details transition). All 10
  are GREEN after the change. The two calm-mode cases guard the immediate path and pass on both.
- `node --test tests/module-size.test.js`, `pnpm test` (4902 pass, 0 fail), `pnpm run typecheck`, `pnpm run build`
  and the trial bundle (`node scripts/build-garage-browser.mjs`) that the browser specs serve.
- Garage browser suites: `tests/*garage*browser.spec.js`, `tests/crimson-gt-browser.spec.js`
  and `tests/wave3-*browser.spec.js`. The second car, store, collection, claim and ledger flows
  are covered there.
