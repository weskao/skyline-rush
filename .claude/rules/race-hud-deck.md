---
paths:
  - "src/race-hud-deck.css"
  - "src/*cockpit*.css"
  - "src/motorsport-reference-finish.css"
  - "src/reference-speed-face.css"
  - "src/foldable-viewport.css"
  - "src/RaceInfo.vue"
  - "src/RaceSpeedometer.vue"
  - "tests/*hud*"
---

# The race HUD is one instrument deck

Owner request, 2026-12-22: a redesign of the in-race HUD on phone (both orientations), tablet, foldable and
desktop. It replaces the frameless flight telemetry kept on 2026-12-11.

- **One plate, one file.** Rank (with the clock and style score inside it), standings, minimap, course
  progress, flight telemetry and the flight chip share the plate in `src/race-hud-deck.css`: navy face, 3 px
  corners, one 8 px chamfer at the top right. A new race readout joins that selector list; it does not get a
  plate, border or shadow of its own. Amber marks only the driver (rank spine, own row) and the redline.
- **The left race readouts float over the scene.** Owner request, 2026-12-26: retain the v0.35.0 visibility of
  traffic and scenery. Rank/clock/style use a light navy scrim (15–30% opaque), standings use one denser
  translucent navy layer (60–65% opaque), shared with the tall portrait progress shelf; only a narrow amber accent marks the driver. Do not stack
  the right-hand plate's two gradients under the left readouts: their maximum combined opacity was 96.9%.
  Fade paint, not live text; use text contrast/shadow and no backdrop blur. Keep the clock stacked with
  rank, the desktop standings top-aligned with a compact gap, and all existing safe-area/touch/fold docks.
  A tall portrait progress shelf has two text columns, no phantom third grid gap that spills the meter at 390px.
  Guard: `tests/race-hud-deck-browser.spec.js` checks computed paint, unchanged geometry and interaction.
- **The chamfer is painted, never clipped.** `clip-path` on these blocks cuts off children that sit outside
  the box: the portrait course progress hangs below the rank plate. No `backdrop-filter`, filter or shadow over
  the moving canvas.
- **Specificity comes from the repeated `#deck` id, not `!important`.** Docked layouts in
  `motorsport-reference-finish.css` and `color-cockpit.css` reach three ids.
- **Anchor a phone block by `left` / `inset-inline` and reset `margin-inline`.** Trap: `.race-info` and
  `.telemetry` in `style.css` add a safe-area margin of their own, so at 932 × 430 with a 59 px notch the rank
  plate stood 19 px to the right of the gauge.
- **Mode rows start below the deck.** `.race-progress` (ghost split, items, laps, checkpoint, elimination, hazard)
  is often empty but always placed: a new or taller plate in the left column moves its `top` too, and its width
  ends left of the minimap. Trap: the taller rank plate covered it on portrait phones and the book fold.
- **Nothing sits beside the rank on a portrait phone.** The toolbar owns the rest of that row, so competitive
  standings stack under the rank, at most 32.5% of the width (the clear road column). Trap: moving the rank to
  the top row put the standings under the toolbar at 320 and 390 px, and a gap cut "COMET" to "CO…".
- **A docked plate is as wide as its longest value plus its padding.** Trap: the 104 px docked clock let its
  digits touch the edge.
- **Plate padding spends height that shallow screens do not have.** Phone and fold standings keep block padding 0
  (three rows and the edge = the 50 px cap); landscape phones up to 340 px tall and the shallow book fold use tight
  padding. Trap: desktop padding put the charge rail over the map at 874 × 339, and over the rank and the standings
  on an 844 × 390 book. Guards: `tests/race-map-corner-browser.spec.js`, `tests/race-hud-overlap-browser.spec.js`.
- **A plate's padding also moves what sits above it.** The charge is anchored from the bottom, so its padding and edge
  raise its top. Trap (2026-12-23): at 320 × 568 the plate slid under the English start caption. Guard:
  `tests/pocket-countdown-browser.spec.js` measures the plate, not only its labels.
- **Measure a plate at its widest, in English and in Chinese.** The rank grows about 23 px for 1.2 s when the place
  changes, and English charge labels are wider. Trap: the book fold was clear in zh-TW and overlapped in English.
- **A saved touch layout needs a free lane beside the dial**, which sidesteps a button dropped on it. Trap: the padded
  charge plate left 2 px and pushed the dial sideways. Guard: `tests/custom-drag-hud-browser.spec.js`.
- **Every touch size, steering mode and hand is a different layout.** Check the dial and the charge against the rank and
  the touch keys, not only the map. Traps: right-handed landscape keys put NITRO under the dial (older than the deck),
  and on phones up to 340 px tall button steering put the charge over the map, the rank and Pause. The right-hand dial
  now sits above NITRO; on the shallowest phones the charge hangs from the map in every steering mode, and Large keys
  shrink the map. Guard: `mapHits` in `tests/helpers/responsive-map.js`, run by `tests/responsive-browser.spec.js`.
- **In the tutorial on a portrait phone the plate grows outward** (padding with an equal negative margin), because the
  lesson coach and the dial keep their places. Trap: the padded rank slid under the coach at 320 and 375 px. Guards: the
  tutorial specs.
- **The clock can dock alone in the classic HUD too:** a saved touch layout keeps it over the map, so it needs its own
  plate there. Guard: the *saved controls* case in `tests/race-hud-deck-browser.spec.js`.
- **Check which build a spec tested.** `race-map-corner` and other plain `page` specs serve `dist/`, while `gameplayPage`
  specs serve live `src/`: rebuild before judging a CSS change.
- **While driving on a phone the brand gives its corner to the rank.** Pause brings it back, and Pause also
  offers Leave race. Browser specs leave a race with `tapBrand(page)` (`tests/helpers/test.js`).
- **Layout moves stop at saved controls, tutorial and layout editing** (`:not([data-tutorial], .layout-editing,
  :has(#touch-controls .is-positioned))`); only the paint applies there. Forced colors get no plate paint.
- Guard: `tests/race-hud-deck-browser.spec.js` (eleven device classes, the competitive HUD on phones, tablets and a laptop, saved controls and a shallow right-handed phone:
  shared plate, contents inside it with their end padding, no cut name, no overlap, clear of the toolbar, brand back
  on Pause).
- **The mode row (items, laps, knockouts) has its own lane.** On tablets and desktops it is centred until the standings
  reach it, then it runs between them and the map (`--lane-start` in `src/race-hud-deck.css`). Trap (2026-12-23): moving
  the left column to the 12 px edge shifted the centred row 14 px onto the standings. Guard: *the mode row runs between
  the standings and the map* in `tests/race-hud-deck-browser.spec.js`.
