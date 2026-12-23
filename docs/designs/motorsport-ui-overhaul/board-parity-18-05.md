# 18-05 Race HUD board parity

Boards: `visual-overhaul-preview.html` sections `#color-board-race-hud-{desktop,portrait,landscape,overhaul}`
(`concept-art/color-followup/race-hud-*.webp`). Boards are art direction, not pixel targets, and never show
fake data. The unified speedometer face is settled and was not touched.

Evidence class: `LOCAL-CHROME`, software WebGL (SwiftShader), Low graphics, zh-TW, Hybrid HUD, button
controls, DPR 1, reduced motion. Before = `a445100b`; after = the 18-05 commits on `feature/hud-board-parity`.
Captures: 1440×900, 390×844, 844×390, racing and countdown. Layout rects are CSS px from
`getBoundingClientRect`. Screenshots: `board-parity-18-05/` next to this file. Not run: physical phone,
iOS WebKit, 320×568 / tablet / fold captures (their existing suites pass, see below).

## Discrepancies

| # | Board vs real game | Result | Guard / reason |
| --- | --- | --- | --- |
| D1 | Desktop: flight chip ("可以起飛 5.3s") sat at x 12, 28 px left of the rank column (x 40) and 3 px under it; the board keeps it in the column with air | **Fixed.** `pickPeripheralSlot` gains `align` (a column the HUD already uses counts as a preferred side) and `gap`; the chip passes the rank column's left edge and an 8 px gap on fine pointers only | `tests/race-hud-board-parity-browser.spec.js` (chip left = rank left, ≥ 8 px gap), `tests/race-feedback-placement.test.js` (aligned column beats the screen edge) |
| D2 | Desktop: timer card and 風格 score chip were 4 px apart | **Fixed.** `#style-score` gets 8 px top margin in the desktop board block of `src/color-cockpit.css` | same browser spec (≥ 8 px) |
| D3 | Desktop: altitude / energy / NITRO block had no panel; a dark radial smudge sat under the framed map and leaderboard | **Superseded 2026-12-22** by the owner-requested HUD redesign: the block now sits on the shared plate (`.claude/rules/race-hud-deck.md`). Earlier: intentional (frame reverted 2026-12-11). A glass frame matching the map shipped in 34cbb8eb, but it reversed the earlier approved frameless telemetry (06aa33e1). The owner kept the frameless block on every layout | `tutorial-reference-hud-browser.spec.js` (no painted perimeter, no outer shadow, radial backing) |
| D4 | Phone portrait / landscape: telemetry block keeps its radial backing and inner divider, no outer frame | **Superseded 2026-12-22**, see D3; the radial highlight, inner divider and no outer shadow remain. Earlier: an approved decision (`color-cockpit.css`, `browser-test-stability.md`: "radial backing and an inner divider without an outer shadow", guarded by `motorsport-phone-hud-hierarchy-browser.spec.js`). The measured dock size of the touch layouts must not change | existing guard stays green |
| D5 | Landscape: rank column starts at x 40, brand/chip/gauge at x 12–14 | **Superseded 2026-12-22:** on touch layouts the rank plate, chip and gauge now share the left edge. Earlier: intentional. The rank/leaderboard row inherits the base `.race-info` 40 px inline inset (`style.css`); brand, chip and gauge are separate edge anchors. Nothing overlaps or touches, and moving saved or default anchors to match a board is forbidden by `cross-device-motorsport-ui.md`. Judgement from the CSS and measured rects, not a device check | `race-hud-overlap-browser.spec.js` (no HUD block overlaps or touches another) |
| D6 | Board puts the speedometer and BOOST/NITRO bars lower-right on desktop | **Intentional.** Stable left speedometer anchor through countdown, driving and flight is the settled rule | `motorsport-unified-hud-browser.spec.js` |
| D7 | Board shows a lap counter (圈數 2/3) | **Intentional.** Lap data exists only in lap modes; the HUD never shows invented values | — |
| D8 | Board shows a collision-protection chip and a "+0.25 NITRO 充能" callout | **Intentional.** Both exist as real event-driven feedback (`.mode-indicator`, pickup cues) and appear only when the event happens; a permanent placeholder would be fake data | — |
| D9 | Board shows large chamfered BOOST/FLY buttons on portrait | **Intentional.** Existing touch controls, pointer capture, custom layout and handedness are preserved; their size already scales per layout | `race-hud-overlap-browser.spec.js` (controls moved by the Controls panel) |
| D10 | Board telemetry rows carry icons (高度, 引擎能量…) | **Deferred to 18-07** (icon item). Not a spacing, alignment or clearance defect | — |
| D11 | Board values (rank 07/08, 289 km/h, 5.3 s) | **Intentional.** Sample data; the game shows live values | — |

## Verification (all on the final tree)

- `node --test tests/module-size.test.js`: 3 pass, 0 fail.
- `pnpm test`: 4907 tests, 4903 pass, 0 fail.
- `pnpm run typecheck`: clean. `pnpm run build`: succeeds, coming-soon bundle check passes.
- Playwright (preview of `dist/`, one run): `race-hud-board-parity`, `race-hud-overlap`, `motorsport-unified-hud`,
  `motorsport-phone-hud-hierarchy`, `motorsport-live-cockpit`, `motorsport-color-cockpit`,
  `race-map-corner`, `motorsport-tablet-hud`: **62 passed**.
- RED before GREEN: the new browser guard failed on the old code for each of its three assertions
  (chip left 12 vs 40; style-score gap 4 < 8). The D3 frame assertion left with the frame (2026-12-11).
- Performance: no per-frame work added. The placement runs on the existing layout events; the new `matchMedia` and
  rank lookup are created once per feedback controller, and the rank rect is read inside the existing placement pass.
