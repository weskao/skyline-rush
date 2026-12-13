---
paths:
  - "src/style.css"
  - "src/race-lobby.css"
  - "src/home-arrival.ts"
  - "src/track-chooser.css"
  - "src/wave3-demo-results.css"
  - "src/result-clearance.css"
  - "src/result-screen.ts"
  - "src/RaceOverlay.vue"
  - "tests/motorsport-result-clearance-browser.spec.js"
  - "src/ReleaseNotesPanel.vue"
  - "src/App.vue"
  - "tests/responsive-browser.spec.js"
  - "tests/*layout*"
---

# Portrait and landscape are two layouts; iOS WebKit paints them differently

On iPhone landscape (Chrome, 743×340, 2026-11-09) START RACE, Daily and the camera dock had
their place and took taps but were never painted. iOS WebKit clips a `position: fixed` box to
an overflow scroller when that scroller, or a `sticky` box inside it, is the box's nearest
stacking context; hit-testing ignores the clip. Desktop Chromium/WebKit and portrait on the
same phone looked fine, so neither proves anything about landscape (fix: `65b73d30`).

- **No stacking context between a fixed rail and the viewport inside a scroller.** Between
  `#start-button`, `#daily-card`, `#showcase-camera-dock` and their nearest `fixed` ancestor,
  no ancestor may be `sticky`, or positioned with a `z-index`, while it sits in an
  `overflow: auto|scroll` element. Landscape `.intro` scrolls, so it keeps `z-index: auto`; the
  pinned Garage/History/Practice row is `fixed`, not `sticky` (the panel keeps bottom padding so
  the Rules row scrolls clear).
- **No ancestor of the rail animates.** A running `opacity`/`transform` animation or transition
  makes the ancestor a stacking context for its duration, and the rail is painted into that
  clipped layer. Apply Home arrival motion to the race controls and cards themselves. Keep the
  scrolling `.intro` and the action-row wrappers out of the arrival animation.
- **Both orientations, every time.** A change to a landscape media query
  (`(orientation: landscape)`, `max-height: 500px` / `380px`), to `.intro`, the pinned row, or
  anything `fixed`/`sticky` on the home is checked in portrait and landscape, and a new
  `fixed`/`sticky` home element is added to the paint guards in
  `tests/responsive-browser.spec.js` (743×340, 756×265, 844×390). Those guards are RED on the old
  CSS; keep them that way rather than relaxing them.
- **Reproduce on iOS before claiming fixed.** A paint bug that only WebKit on iOS shows needs an
  iOS simulator or a device in that orientation (`make phone-diag`), not a desktop viewport of
  the same size.

- **Linux CI fonts are not the phone's fonts.** A `line-height: normal` line box takes its height from the
  font: Avenir Next (macOS and iOS) gives ~22 px at 16 px, the Linux CI fallback ~18.5 px. At 750×342 and
  743×340 the paused-practice screen overflowed its 197 px overlay by 20 px and cut Resume by 0.4–2.4 px on
  Mac and iPhone fonts while every CI shard stayed green (2026-11-15). Short-landscape practice now hides the
  route label (as portrait practice and short-landscape results do) and uses 10 px overlay padding, so the
  pause screen fits without scrolling. Guard: the no-scroll check for landscape sizes in
  `tests/interactive-tutorial-browser.spec.js` (*paused practice*). Size a short-landscape overlay with slack,
  never to the pixel a CI screenshot shows.
- **Wave 3 results stay out of the landscape overlay flow.** The extra mission/result card must
  not push Race Again, Next, History or Cloud Sign in below the viewport. Keep the card
  independently bounded and preserve `tests/overlay-landscape-fit-browser.spec.js` at
  667×375, 740×360, 844×390, 932×430 and a foldable viewport; the RED regression was
  43–100px of unwanted `#race-overlay` scrolling in CI run 42811323467.

- **Wave 3 post-race rewards must not jump between coordinate systems.** `enter(.overlay-content)` animates `transform`, making `position: fixed` descendants resolve against the animated parent before snapping back to the viewport. Keep `.wave3-demo-results` in the normal `.overlay-summary` flow; short landscape uses an accessible compact summary rather than a floating toast. Protect the regression with `tests/wave3-demo-results.test.js`, `tests/wave3-demo-results-layout-browser.spec.js`, and `tests/overlay-landscape-fit-browser.spec.js`.

- **Wave 3 reward card shows every line; no height cap.** A `max-height` + `overflow` on
  `.wave3-demo-results` cut mission progress and fine print on desktop/tablet (2026-11-13). Short
  landscape has zero spare height, so the strip stays one line and a 詳情 tap raises the details as
  an absolute panel over the summary column (card is `position: relative`, never `fixed`). The tap
  listener sits on the card, not a stretched `::before` on the button: `button.is-pressed` applies
  `filter`, which makes the button the pseudo's containing block mid-tap and the click misses.
  Guard: `tests/wave3-demo-results-layout-browser.spec.js` (zh-TW, `clipped()` per viewport).
- **Desktop/tablet results scroll, never run off-screen.** The split layout
  (`min-width: 761px and min-height: 501px`) had no `overflow`, so the Wave 3 coin row pushed the
  card 45–177px past the overlay bottom at 1440×900, 1366×768 and 1024×768, where nobody could
  reach it (2026-11-14). `#race-overlay` scrolls there; a new summary row is checked at those
  sizes. Guard: the scrolled-to-end assertion in `tests/wave3-demo-results-layout-browser.spec.js`.

- **Desktop result actions keep the portrait receipt clearance.** The desktop `display: contents` action wrapper has no dock padding; reserve 17px between the visible Wave 3 receipt and the primary action, `[data-primary-action]` (Next, or Race again when there is no next track; portrait 8px margin + 8px padding + 1px border). Key it on the primary action, never one button id: keyed on `#next-button`, Race again sat flush against the receipt. Only apply this when the receipt is visible; preserve the compact phone layouts and the existing Next beacon. Guards: `tests/wave3-demo-results-layout-browser.spec.js` and `tests/result-actions-browser.spec.js`.

- **A split viewport has two coordinate spaces.** Use the normalized Viewport Segments source
  in `foldable-layout.ts` and its published variables for fixed rails and native dialogs.
  The Home and race scene spans the whole viewport. Keep feedback and controls within visible
  segments, with no tap targets across the hinge.
  Release steering, throttle and native pointer capture when rotating or changing segments.
  Custom layouts stay viewport-relative and keep their independent portrait and landscape keys.
  Guards: `tests/foldable-layout-browser.spec.js` and `tests/foldable-layout.test.js`.

- **Track selection uses the Home hero card and a dedicated dialog.** The hero keeps its route silhouette, teaser
  art, and race distance while the setup is docked clear of the car. The chooser fills narrow or short viewports
  and stays within a single usable segment on a foldable. Its list scrolls independently of the fixed confirmation
  row. Distinguish the applied track (`aria-current`) from the preview (`aria-pressed`). Confirm commits the
  preview and refreshes Home. Closing the chooser preserves the previous selection. Honor reduced motion
  and comfort mode for both the chooser and its backdrop.
  Guards: `tests/lobby-polish-browser.spec.js` and the short-landscape checks in `tests/responsive-browser.spec.js`.

- **Keep the Home hierarchy consistent across sizes.** Present the full game wordmark and wallet balances
  above the scene on phone portrait. Keep the compact setup and its primary actions below the showcased car.
  Anchor the desktop setup near the upper left, below the toolbar. Keep the release footer clear of the
  setup on desktop and portrait. Reserve a separate cell for the hero route icon so short-landscape
  thumbnail positioning cannot overlay the track name or distance.
  Check 852×393, 390×844, and 1920×975 in `tests/lobby-polish-browser.spec.js`.

- **Center the version button along the bottom of short single-screen landscapes.** Keep its 44 px
  target above the safe area and any browser toolbar. The Home action rails reserve the center gap.
  Keep the existing release-notes dialog wired to that same button. Guard both placement and taps
  in the Home version and landscape toolbar tests in `tests/responsive-browser.spec.js`.

- **Keep release hero spacing on the notes panel.** A bottom margin on the version/date row alone
  leaves the inline video flush against the first highlight. Use the panel's row gap between its
  visible children, including the compact landscape preview. Guard the gaps in `tests/release-video-browser.spec.js`.

- **Dock the live minimap relative to the race toolbar.** Keep the shared toolbar height and button size as the source of the gap. Short touch landscape keeps the map beside the toolbar and folds use their pane rules. Guard: `tests/race-map-corner-browser.spec.js`.

- **The short-landscape Resources list expands in the lobby's scroll flow.** A list positioned below the whole lobby can fall under the pinned Progress button. Keep the currency buttons reachable after opening. Guard: the ultra-short landscape test in `tests/wave3-currency-browser.spec.js`.

- **Short-landscape Home keeps the wallet row distinct from the selected-track hero.** Preserve at least 6 px between
  `.home-intro-topbar` and `.lobby-race-heading` when the compact resource strip is shown; do not reduce the
  topbar's bottom margin below 6 px. On ultra-short landscape, compact the card minimum height instead, keeping its
  grid content, 44px target and pinned Garage clearance. Guard 345×206, 568×320, 667×375, 743×340, 756×265 and 852×393 in `tests/lobby-polish-browser.spec.js`.
  At 568×320 the version pill narrows the left rail; place the chooser action below the title/map grid instead of
  reserving a large right column that wraps the title vertically. Keep 4px clearance above Garage and test the
  action label against the title bounds in `tests/responsive-browser.spec.js`.

- **Home displays the track at its original brightness.** Keep the viewport-wide shade out of the ready phase,
  including the concept-image fallback. Any contrast treatment belongs to the controls that need it.
  Animate the Start highlight inside the button's own bounds so moving to or from the landscape rail cannot
  move the highlight outside the button. Both behaviors are covered in `tests/lobby-polish-browser.spec.js`.
- **A block above the Wave 3 store catalog joins the ≤360 px portrait compaction.** At narrow portrait the
  checkout sits above the catalog; `25ba5f90`'s `.demo-action-reason` box pushed the first offer below the fold
  (ratio 0.20 at 320×720). Hide it with `.demo-detail-copy` in that block. Guard:
  `tests/wave3-early-access-browser.spec.js` (first offer in view at 320×720).
- **A block added to the portrait race HUD's left column pays for its own height and width.** `.race-progress` (mode
  rows) is pinned 114px below `.race-info` and spans the width, the setting toast sits right of POSITION at y 156, and
  the 320px competitive leaderboard flows beside it. The d0f2e37b chronograph (stacked state + readout) ran POSITION 10px
  into `.race-progress` at 390x844, and a one-row variant widened it under the toast (CI 44892040873). Portrait phones
  show icon + readout only, as short landscape does. Guards: `responsive-browser.spec.js` (race HUD),
  `mode-coverage-browser.spec.js`, `toggle-feedback-browser.spec.js`, `race-hud-overlap-browser.spec.js`.
- **Tutorial cards follow the road centreline, not the HUD side rail.** Position the live `#tutorial-coach` at 50% of the viewport with a half-width translate on desktop and both phone orientations. Cue and pass share one slot on every device: horizontally centred directly below the measured coach bottom (`--tutorial-coach-bottom`); an orientation override may restyle it, never move it (landscape once put it at `left: 79%`). On phones the card folds to its title row while a toast is up, because card + toast must end above the steering pad and speedometer (`top: 55%`) and 320×568 leaves ~100 px under the clock column; the folded copy stays visually hidden, not `display: none`, so its live instruction is still announced. Guard centring, non-overlap and hit targets at 320×568, 360×640, 375×667, 390×844, 743×340, 844×390 and desktop in `tests/tutorial-coach-layout-browser.spec.js`, and the CSS shape in `tests/tutorial-coach-landscape.test.js`.
- **Countdown never hides the in-race instruments.** While the countdown, scenery loading message or GO is
  visible, touch devices still show the live `.telemetry` group (fuel, BOOST and NITRO). If the countdown
  overlaps the HUD, move or compact the countdown itself; never set the entire instrument group to hidden.
  Guard: `tests/presentation-browser.spec.js` across desktop, phone portrait and landscape.
- **24px collectible icons need the ≤360 px compaction.** CollectibleIcon (f947f938) put 24px art into Garage mode
  buttons and Store filter/action rows; at 320 px the third mode button wrapped and the first offer fell below the fold.
  ≤360 portrait shrinks them to 16px (`garage-preview-controls.css`, `wave3-demo-store.css`); 390 px keeps 24px.
  Guards: `garage-dense-layout`, `wave3-early-access` and `collectible-ui` browser specs.

- **Home and Garage share the camera controls themselves, not two sets of overrides.** The `#showcase-camera-dock` node moves between hosts; keep `.showcase-camera-actions`, its SVG arrows, label typography, 44 px hit targets and hover/focus design shared. Only the outer dock may change position, padding or visibility for each page. Keep the desktop dock free of inline-size containment so its `max-content` width includes the control row. Guard: `tests/showcase-camera-actions-parity-browser.spec.js` (desktop, portrait, landscape).

- **Per-track pack buttons use image-only idle/update states.** In the track chooser, the
  44×44 download/update target stays transparent while its WebP artwork is 40×40.
  During an active download, replace the atlas with the original SVG progress ring,
  sized to the same visible footprint (~40px), with real percent progress. Never
  stack two rings or paint an extra button border/shadow. The bulk-download footer
  keeps its separate progress visuals. Guard desktop and phone portrait/landscape
  in `tests/track-pack-browser.spec.js`.

- **Adaptive minimap and route inspection are shared.** Live minimap sizing uses the same width variable as the landscape toolbar and telemetry clearance; respect the selected size, visibility setting, safe area and actual foldable pane. Home and chooser route previews use one dialog and clone the existing route SVG rather than rebuilding geometry. The preview action must not stage a track or trigger a download; card actions are sibling controls, never nested buttons. The chooser confirmation joins the existing track-pack installation and preserves the download icon/progress animation. Guard both orientations, tablet and segmented layouts in the race-map-corner, route-map-preview, foldable-layout and track-pack browser specs.

- **Track download CTA:** the selected track's pack state drives the footer label, color and percentage from the same progress source as the existing WebP icon/ring. Do not add a second progress bar or spinner. Keep CTA geometry stable, distinguish preview-only/locked availability from asset readiness, disclose unknown or partial asset sizes, and guard async confirmation against changed selection or an open route preview. Compact footer reflows by actual chooser width (including foldable panes).

- **Startup track readiness:** restore the last Home course (default first Coast; keep a saved preview's asset version distinct from its unlock state), prepare its current graphics-tier pack through the existing cache/worker before first 3D render and entry, and publish readiness to the same chooser state. A valid pack must never be downloaded again merely to confirm the current selection. Network/verification failure keeps the real startup gate closed with localized Retry; lack of persistent cache capability is a distinct online-only fallback. Never mask the startup gate in production to satisfy test timing.

- **Startup progress never rewinds:** keep one static-gradient segmented rail; no repeating fill sweep, duplicate/older stage animation or auto-reload while the startup gate is active. A new stage starts at its actually rendered fraction, never a smaller milestone; only the successful first frame reaches 100%. Preserve the one-time build refresh on an entered idle Home resume.

- Narrow track cards reserve a separate text area above their independent map and download 44px hit
  targets. Use card-width container queries, not device width, for compact cards in landscape/fold
  panes. Keep state badges whole; measure actual text rectangles against both actions, not the
  horizontal padding alone. Guards: `tests/track-pack-browser.spec.js`,
  `tests/track-chooser-states-browser.spec.js`.

- **Tall portrait Home disclosure stays usable above the action dock.** The action order is Garage,
  Progress, Practice, then the full-width Start. Keep keyboard order the same as visual order. While
  the mode list is expanded, allow its independent scroll region to expose the first mode cards;
  CSS visibility alone does not mean a card intersects the viewport. Guard this in
  `tests/motorsport-structural-layout-browser.spec.js`.
- **The stock mobile cockpit is separate from custom touch coordinates.** Keep the portrait gauge
  above charge and the roomy landscape gauge at the right perimeter. Very short, tutorial,
  segmented and custom-layout modes retain their previous clearance; Pause keeps the compact
  instrument. Validate actual countdown/GO clearance and pointer hits in `tests/responsive-browser.spec.js`.

- **Finished course diagram and portrait action dock own separate space.** The completed-course
  minimap fits the toolbar's reserved side lane, not beneath the results sheet. In portrait,
  the real summary, reward and cloud controls scroll in a readable pane above the action
  dock; no sticky action paints across receipt rows. Restore the original nodes and focus
  on rotation/split changes. Driving and pause keep their own HUD geometry. Test the actual
  Google, Retry and reward targets as well as rectangles through the results scroller.
