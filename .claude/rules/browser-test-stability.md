---
paths:
  - "Makefile"
  - "tests/**/*browser.spec.js"
  - "tests/helpers/**"
  - "playwright*.config.js"
---

# Browser specs survive a slow CI runner

Budgets, retries, timeouts and long local runs are in `.claude/rules/browser-test-budgets.md`.

CI renders WebGL on CPU, several times slower than a laptop (`slow = 3` in `tests/helpers/ci.js`).
A spec that passes 68 of 68 runs locally can still fail 1 in 2 on CI. Main/develop runs from
2026-10-27 to 2026-11-04 failed 15 times. Most failures were timing races, not product bugs.
Write every assertion so that runner speed cannot change its outcome.

Keep Playwright helper imports outside the source string served by a module mock. A test-only import in the served module can break application startup before the first assertion.

A spec that fails to load reddens every shard, because CI plans shards from `playwright test --list`. Trap
(2026-11-20, develop `a7a6afd1`): two merges both added `clickLobbyOption` to `result-cloud-browser.spec.js`
and the duplicate import failed all 16 browser shards. Enforced by `tests/browser-specs-load.test.js` (`pnpm test`, pre-push).

## Freeze, then assert

- **The race keeps driving while the test reads it.** A slow runner may already have passed
  the pad, ring or checkpoint you wanted to judge. Pause the race (`#pause-button`) or seed
  `race.player.distance` just before the target, *then* assert. Never assume the car is still
  where it was a few awaits ago (bonus-gates: the car passed every pad before the locale
  switch, 2026-11-04).
- **Seed the speed an effect needs; never wait for the car to reach it.** BOOST and NITRO flames light above
  12 m/s (`createSprintVfx`, `src/vfx-settings.ts`). A CPU renderer plays about 0.05 s of game per 1 s frame, so a
  car accelerating from standstill can miss a 30 s poll. Trap (2026-12-23, `solar-vortex-purchase-browser`): the
  exhaust count stayed 0 after a braking check. Set `player.speed` and `fuel` before pressing the key.
- **Pause before stepping to the Circuit finish seam.** A live race seeded 60 m before the finish
  can finish between the HUD poll and the Escape key. In `tests/circuit-browser.spec.js`, pause
  with Escape before stepping the fixture to the seam in one browser task. Then resume with Escape
  and let the real finish update the result and History.
- **Pause freezes the race clock.** Timed labels such as COLLECTED (1.2 s) stay up while paused.
  Judge whichever label the frozen state legitimately shows, not one fixed string.
- **Pause does not freeze the camera.** The chase camera keeps easing to its rig (about 1.6 s at
  60 fps), so the frustum moves under a draw-count, culling or screen-position read. Trap
  (2026-11-16): Neon traffic measured 22 calls instead of 21 whenever the race paused early (cold
  Vite cache); a rival's wheel rim crossed the frustum edge between the baseline and the reading.
  Wait for the camera to come to rest first: `pausedRace()` in `tests/helpers/traffic-browser.js`
  asserts it.
- After changing a settled paused scene through the test fixture, request a render and wait for the renderer's frame counter to advance. Browser animation callbacks can still run while WebGL reuses the previous frame.
- Scope instanced traffic draw counts to the traffic meshes and camera passes when switching weather. Unrelated scene submissions can change between the empty baseline and the staged traffic frame.

- **A timed HUD element is measured in one browser task.** Callouts expire after ~1.2 s of race time, so rects and
  opacities read through separate Playwright calls can mix a live element with a stale one. Trap (2026-11-26, CI
  `45679379454`, `responsive-browser` flight director vs callout at 375x667): the director had already returned when its
  opacity was read, reporting an overlap with the callout's old rect. Trigger and measure inside one `page.evaluate`
  on the first frame the element shows; a 1.1 s stall between the reads reproduces the CI error text locally.

## Poll anything a UI action changes asynchronously

- `click` / `check` / `selectOption` / `press` resolve once the events are dispatched. They do
  not wait for the race rebuild, Vue render, transition, `localStorage` write or video `play()`
  that follows. Write `await expect.poll(() => page.evaluate(...))` or use a web-first locator
  assertion (`toHaveText`, `toHaveAttribute`), never `expect(await page.evaluate(...))`.
- **Enforced by** `tests/browser-timeouts.test.js` (*poll page state after a UI action*). A
  one-shot read on the line right after an action fails the test. If the action itself settles
  the read, say why on that line with `// settled: <reason>`; an absence check is one example.
- **A closing dialog still covers the page.** Its exit slide and `history.back()` finish after the click. Before
  `elementFromPoint` or a hit-area measurement under it, `await expect(dialog).toBeHidden()`. The Home avatar test measured
  a 0px target this way at all three sizes (develop CI `51167621226`).
- **Media playback is asynchronous.** Judge playing by `currentTime` advancing, polled; do not
  judge it by `paused` read once or by the `play()` promise. A hero clip resuming after a viewer
  closes failed 1 in 2 CI runs this way (`release-media-zoom-browser.spec.js`, not yet
  reproduced).
- **Measure one-shot sound cues on the audio rendering thread.** A stalled WebGL frame can
  make a `ScriptProcessorNode` miss an entire cue (CI 44250995528). Arm an `AudioWorkletNode`
  before the action and retain its measured peak for the browser assertion.

- **Hold the countdown clock before START for matched visual captures.** A cold software WebGL
  frame can consume the whole first numeral (the 820×1180 EN evidence first saw 2 and then GO).
  Hold only countdown time through a fixture, wait for the real scenery-ready numeral 3, assert
  its recorded state, then release the clock. Do not freeze DOM or replace the production HUD.

- **Model polls must survive navigation before the scene mounts.** After reload, `dressedAs(page)` returns undefined until the capture hook creates the scene (different from null for a procedural car). Poll for the actual expected GLB id; do not swallow unrelated errors. Guard: `tests/gameplay-browser-helper.test.js` (develop CI 48973259503).

## Assert only what a player can see

- **Accept earned rewards before measuring the mobile results dock.** The native acquisition dialog
  owns the top layer. Parallel locator evaluations can stall on the automatic dismissal handler
  (CI `44486279087`). The portrait dock spec keeps the real dialog open, taps Continue, verifies
  it closes and then reads all controls in one browser tick, before and after scrolling.
- Hidden elements keep stale text. Check `toBeVisible()` before you judge text, or the
  assertion passes or fails on copy no player sees. Example: hidden `#bonus-status` still held
  "NEXT · AIR +25 · 6 M" in English after a switch to zh-TW.
- Match a live value's format to its writer, not to the usual sample. `#nitro-meter` `aria-valuenow` is the charge
  to two decimals (`src/race-hud.ts`); `/^\d+$/` held only while no partial pickup landed in the window, so
  `hud-compositing-browser` failed on CI with "1.5" and "0.75" (runs 45872013667, 45901796976).
- Compare against the text actually shown, not a literal guessed in advance. Read it once the
  element is visible and the state is frozen, then assert that it changes.
- **Reach a lobby mode button the way a player does.** At 1000px wide or less, or 500px tall or less,
  the lobby folds the mode list (`#lobby-mode-options`) behind `#lobby-modes-toggle`
  (`src/race-lobby.css`), so `button[data-race-mode="…"]` is in the DOM but hidden. A direct
  `.click()` waits out the whole timeout and reads like a product bug. Use `clickLobbyOption()` or
  `openLobbyModes()` from `tests/helpers/home-lobby.js`; both do nothing extra on desktop.
  `close-button`, `event-lab` and `mode-first-setup` failed this way at 390x844.
  **Enforced by** `tests/lobby-mode-helper.test.js`: a spec that names a mode button must call the
  helper. It cannot see a single missed click in a spec that already uses the helper; run the
  spec at a phone size. The helpers wait for Home (`lobbyShown`) before `isVisible()`, which answers at
  once: called right after `page.goto` it found no button and expanded the Mode list on desktop, pushing
  the Cup recovery panel 82px past `#intro` (develop CI 44674764907). Guarded in the same test file.

- **A Tab walk can end on the browser's own UI.** `assertTrapped` (`tests/responsive-focus-browser.spec.js`) presses
  Tab past the dialog's last control; the page logs `browser` and `activeElement` is `<body>`. The Escape pressed next
  goes to the address bar, so the dialog stays open and the test reads like a product close bug (Event Lab at 320x740,
  red on attempt 1 and green on retry, develop CI 44892040873). The walk ends by focusing a control inside the dialog.
  Enforced by `tests/browser-timeouts.test.js` (*a Tab-trap walk ends with focus back inside the dialog*).

- **Hold and observe the real steering key before seeding a hard rail impact.** With flat-road AUTO restored,
  an intervening neutral frame may align the car or unwind steering below .9, latching a scrape rather than a
  collision. Press the key, poll the live steering ramp, then seed an unshielded terminal impact (reset shield,
  scrape cooldown and fly buffer); assert the fifth collision, barrier impact kind and finished result. CI
  46169737868 and 46250035789 exposed this on Endless desktop/phone. Guards: `tests/browser-timeouts.test.js`
  (steering-lock seed order) and `tests/endless-highway.test.js` (real input and ramp before terminal seed).

- **An attached instancing pool is not a placed scene.** Coast's initial cliff count is allocated capacity
  (16 close scans); the first placement pass reduces it to the actual 8 on High. Wait for the independent
  rail placement count (80, not capacity 160) before measuring the existing geometry and draw-call caps.

## Catalog drift and deterministic physics

- Home route-map checks cover both `RACE_TRACKS` and `UPCOMING_TRACKS`. Keep classic-only
  single-line/no-secret-corridor assertions scoped to `[data-track]`; gated CourseGraph cards
  legitimately draw multiple authored edges. Assert each preview has a route, not a fixed
  overall polyline count. Adding an upcoming track must not invalidate the classic contract.
- A browser scenario teleported onto a gap/span must keep the car inside that section while
  waiting for a fall. Force an unpowered glide at a stable mid-span position and assert the
  *real engine's* respawn; separate deterministic unit tests cover natural falls at several
  simulation frame rates. Do not use wall-clock sleeps or bigger timeouts to hide movement.

## Judge a feature in its own frame, by its own assets

- Vite can inline small raster assets as data URLs or emit hashed filenames. A browser artwork
  assertion compares the bytes of the actual CSS image with the committed artwork, not its URL spelling
  (track-pack atlas, develop CI 45355866805). A raceable track-confirmation scenario explicitly seeds
  the track unlock; locked and Coming Soon preview-only labels remain independently covered by
  `tests/track-chooser-states-browser.spec.js`.

Trap (2026-11-14): three merges changed intended behaviour and left sibling browser specs red on develop for a
day, unseen because each develop push cancelled the previous full CI run. Classic tracks now curve
(`fbbfb8e5`), Endless shows a rolling minimap (same commit) and pickups are always-on meshopt + KTX2 GLBs (`e30ee752`).

- **Poses on a classic road are road-relative.** Hazards and gates turn with the road
  (`hazard-render.ts` `yawAt`), so a world yaw of 0 or a world-x sweep only held while the road was straight.
  Read the heading from `classicRoadRoute(trackId).heading(distance)`, the source the renderer uses, and
  measure lateral sweeps on the ground plane (`tests/hazard-captures-browser.spec.js`).
- **An absence check names the feature's own files.** A shared decoder (`basis/basis_transcoder.*`,
  meshopt) belongs to whichever system loads it first; "no Coast KTX2" is `.ktx2` files, not the transcoder
  (`tests/coast-scenery-browser.spec.js`).
- **A control's name is unique only inside its landmark.** Home's race setup and the VFX panel both have a
  "Showcase camera" combobox (`498d84d0`), so a page-wide `getByRole('combobox', { name })` hit strict mode in
  `browser.spec.js` and `custom-controls-browser.spec.js` (2026-11-16). Scope role locators to the landmark
  that owns the control (`getByRole('complementary', { name: 'Airflow and visual effects' })`).
- **A drawn ground pickup's origin is not its item position.** The visibility scale (`place()` in
  `src/pickup-markers.js`, since b9a161f7) grows a ground pickup with distance and lifts its origin by
  `-bounds.min.y × size × (scale − 1)` so its base stays on the road. `spiral-items` compared the origin to
  `skyPosition` and read 0.83–1.02 m off the helix (develop CI 45885340403); the feature merged with that spec red.
  Judge the model's base (`position.y + bounds.min.y × scale.y`). Guard: *base stays at its clearance* in
  `tests/pickup-markers.test.js`.
- **A program-count baseline waits for RACING.** The race's shaders compile on its first composed frame and again
  for every asset that joins before GO (`warmupPending`, `src/world.js`). `#item-status` reads EMPTY earlier, so
  item-feedback read 4 programs, then 89, and failed "no shader compiled…" on desktop (develop CI 45885340403).
  Enforced by `tests/browser-timeouts.test.js` (*program-count baseline is read once the race is RACING*).
- **A car parked during RACING keeps driving while AUTO is on.** AUTO (`src/assist-ui.ts`) starts on and throttles
  every RACING step, so `speed: 0` lasts one frame. Once item-feedback waited for RACING, its car parked 120 m before a
  ring rolled into it (or to the Free Drive finish) during the beam wait: 57 of 64 local repeats passed. A spec that
  parks the car and then waits turns AUTO off before GO (`F2`, then `#assist-button` `aria-pressed="false"`), or
  re-pins the car every frame. Guard: *item-feedback turns AUTO off before GO* in `tests/browser-timeouts.test.js`.
- **Game keys are dropped until the startup screen has left.** `main.js` ignores every action while
  `startup.entered` is false, and that turns true only after ENTER's exit animation, while `data-phase` is already
  `ready`. Blocked storage cannot read the tab's startup-skip flag, so `reloadWithBlockedStorage` clicks ENTER and then
  waits for `#startup` to be hidden; without that wait item-feedback's F2 was lost (fix CI 45994222172). Guard:
  *reloadWithBlockedStorage returns only after the startup screen has left*.
- **Rival `i` is `window.gameScene.rivals[i]`, never the i-th scene child.** `createRivalFleet`
  (`src/rival-fleet.js`) keeps one pooled car per chassis in scene order and deals each race a shuffled
  lineup, so `scene.children.filter(o => o.userData.driveCue)[1]` was another rival's car and the NITRO
  trail read false (rival-drive-vfx, CI 44395376200). Enforced by `tests/browser-timeouts.test.js`
  (*gameScene.rivals, not scene order*).
- A merge that changes a shared HUD, road or asset rule runs the browser specs that assert it before it lands
  (`git grep` the selector or asset name in `tests/*browser.spec.js`); do not rely on develop's CI to finish.
- Classic phone flight telemetry uses a radial highlight on the shared deck plate (`race-hud-deck.md`) and an inner divider, without an outer shadow.
  Guard all three in `tests/motorsport-phone-hud-hierarchy-browser.spec.js` through countdown, racing and flight.
- At 743 × 340, the Settings rail shows labels and fallback glyphs together. Only containers at least
  400 px wide and under 250 px tall clip inactive labels. Guard the visible labels and glyphs in
  `tests/dialog-art-fallback-browser.spec.js`.
- Give the tall portrait Home mode label enough line height for both Latin and CJK text inside its
  ellipsis box. `tests/i18n-browser.spec.js` checks clipping before and after changing languages.
- Check the desktop dial's left edge against rank and time. The map and flight telemetry share the
  right edge. On notched portrait phones, verify the progress readout both below rank and above
  the road clearance limit at 360 × 800 in both locales.


- **A relay-only Home spec that blocks service workers uses the shared test fixture.** In CI
  `46357498119`, the raw diagnostic spec blocked the worker to intercept POSTs, but the real Startup
  requires a controlling track worker; Home never reached `data-phase="ready"`. Import `test` from
  `tests/helpers/test.js` to seed the existing startup-skip flag; keep the worker block and all relay
  assertions. Dedicated Startup and track-pack specs still exercise real worker initialization.
