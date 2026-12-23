---
paths:
  - "src/courses/**"
  - "src/upcoming-scenes/**"
  - "src/upcoming-showcase.ts"
  - "src/upcoming-tracks.ts"
  - "src/upcoming-scenes/index.ts"
  - "src/track-preview.ts"
  - "src/track-look.ts"
  - "src/sky-scene.js"
  - "src/spiral-look.ts"
  - "src/coast-look.ts"
  - "src/race-visuals.ts"
  - "src/track-swipe.ts"
  - "src/track-swipe-ui.ts"
  - "src/world.js"
  - "src/road-falls.ts"
  - "src/road-recovery-view.ts"
  - "src/course-race-step.ts"
  - "src/main.js"
  - "src/garage-*.ts"
  - "src/GaragePanel.vue"
  - "src/vfx-ui.ts"
  - "src/vfx-settings.ts"
  - "tests/*course*"
  - "tests/*upcoming*"
  - "tests/*garage*"
  - "tests/*swipe*"
  - "tests/*showcase*"
  - "tests/*airflow*"
  - "docs/designs/new-tracks/**"
  - "src/music-tracks.ts"
  - "src/mode-audio.ts"
  - "tests/course-music.test.js"
  - "tests/music-tracks.test.js"
  - "tests/mode-audio.test.js"
---

# Shared playable-course template: six new courses and future tracks

## Scope and source of truth

This contract covers Dune Tempest, Monsoon Ruins, Skyfall Archipelago, Volcanic Crown,
Stormline Megacity, Frostbite Canyon, and every future course. Reuse one shared UI,
vehicle presentation, simulation and race integration system. A course owns **data,
3D terrain, road/surface geometry, landmarks, obstacle descriptors and disposable
scenery only**; it does not own a second swipe controller, Garage, camera dock,
player car model, AIRFLOW input, flight controller or race engine.

Before touching a course, read `AGENTS.md`, `CLAUDE.md`,
`docs/regression-first-workflow.md`, this file,
`docs/superpowers/specs/2026-11-03-playable-coursegraph-contract.md`,
`.claude/rules/track-showcase.md`, `.claude/rules/vehicle-road-stability.md`,
and the map's source handoff/plan. Honor stricter scoped rules as well.

## Atmosphere across graphics tiers

- Give each course one source of truth for its default atmosphere and supported race
  presets. Resolve time of day and weather from course and preset before choosing the
  graphics tier. A given preset keeps the same daylight, dusk, night, fog, rain or snow
  identity in the showcase and in the race from Low through Ultra, including failed or
  loading detailed assets. Keep the sky, key light, haze and landmark palette coherent.
- Graphics tiers may simplify geometry, textures, reflections and atmospheric effects.
  Use a lightweight approximation for defining scenery such as a cloud sea, and keep
  Low independent of detailed GLB, HDRI and KTX2 requests. For Sky Spiral, the default and
  Day both show a bright sky over clouds with pale architecture and blue rail lights.
- When creating or changing a course look, compare Low and the detailed tier for the
  default and supported explicit presets, plus a missing-asset fallback. Check the
  showcase and in-race WebGL at matching camera poses on desktop, phone portrait and
  phone landscape. Sky Spiral's guards are `tests/spiral-look.test.js`,
  `tests/coast-look.test.js` and `tests/spiral-look-browser.spec.js`.

## Exclusive in-race music

Every registered course (`RACE_TRACKS`, `COURSE_TRACKS`, and Harbor Circuit) has its own
synthesized song in `TRACKS`. No two courses share a loop: the bpm, chords, lead and
opening pad all differ. The ten classic songs stay as they are. Coast keeps the existing
`race` loop.

The song starts only after the race leaves `ready`. `finished` returns to the shared intro.
Selecting or swiping a course on the home screen does not start that song. Checkpoint, Stunt,
Gauntlet, Cup, Free and Endless keep their own mode themes.

A new course is not accepted until its song is keyed by that course id, `musicForMode`
selects it for a classic race on that id, and `tests/course-music.test.js` is green. Do not
reuse or transpose another course's loop.

## Home selection and horizontal swipe (all six courses)

- `src/upcoming-tracks.ts` is the single Coming Soon track catalog;
  `src/upcoming-scenes/index.ts` registers only map-owned environment factories.
  `src/upcoming-showcase.ts` is the single host for shared live Three.js player,
  three rivals, camera, paint, jets/VFX, quality tiers and disposal.
- Reuse `src/track-swipe-ui.ts` and `src/track-swipe.ts` for horizontal touch,
  mouse drag and trackpad wheel navigation, plus keyboard and direct card
  selection. Preserve single-card paging, snap-back, non-wrap boundaries,
  one gesture/one selection, contiguous opaque snapshots, Reduced Motion,
  pointer capture and the browser back-swipe exclusion zone. No per-course
  gesture listeners, duplicate canvases, re-created controllers or
  swipe-triggered race starts.
- Each selection must update the pressed card, name, translated CTA, planned
  kilometres, route mini-map, live WebGL environment and active camera as
  one coherent state; only the map-owned visuals change. Return to a classic
  track must restore its original Start/Locked behavior.
- Preserve the existing `#world` renderer, `#track-swipe` dock,
  `#showcase-camera-dock` and `SHOWCASE_VIEWS`; the Drive view opens on the shared
  42-degree front three-quarter hero (`.claude/rules/track-showcase.md`).
  The default hero camera is calibrated in the local route tangent/right/up
  basis, not fixed global axes or a track-specific CSS workaround.

## Home AIRFLOW and vehicle pose

- Existing home-preview semantics are **AIRFLOW ON = road-grounded (landing,
  no hover jets)** and **AIRFLOW OFF = hovering/takeoff display with jets**.
  Do not silently invert these semantics or confuse the AIRFLOW preview
  toggle with the in-race FLY/NITRO/BOOST physical inputs.
- Use `vfxSettings().airflow`, `previewPlayer`, the shared Roadster car
  mesh/paint, `createAeroVFX`, and `showcaseCameraPose`. Do not hardcode
  a distinct hover height, wing, car scale, quality tier, animated lift, or
  steering/flight visual behavior for one course. Road-grounded cars must
  sit on their map's **actual sampled 3D road surface**, including slopes,
  bridges and forks, without wheel clipping or phantom roads.
- Player and three rivals must remain visible and consistently framed;
  keep six camera dock views (drive/front/rear/left/right/orbit), responsive
  portrait framing, Reduced Motion, and existing paint/wing/VFX state.
  Airflow changes the preview pose only; a map remains Coming Soon unless
  separately admitted to the playable race registry after acceptance.

## Garage Home and Preview Studio

- Reuse `src/garage-ui.ts`, `src/garage-camera.ts`,
  `src/garage-view-state.ts`, `src/garage-stage.ts` and
  `src/GaragePanel.vue` for all courses. These screens operate on the same
  player Roadster, equipped paint, cosmetic entitlement and VFX controls;
  they do **not** need course-specific Garage or Studio implementations.
- Ground, Flight and Wing pose buttons must drive the same camera/vehicle
  state in Garage Home and full-screen Preview Studio, with pose retained
  when moving Home ↔ Studio. Camera rotation, zoom, auto-rotate and reset
  remain available and accessible. Closing Garage restores the selected
  home course and its independent AIRFLOW setting; opening Garage again
  may reset the temporary Studio camera to the existing default.
- Share one WebGL canvas by moving `#world` into/out of `#garage-preview`;
  no second renderer or duplicate `#showcase-camera-dock`. Never use
  artwork/gallery samples as a substitute for a functioning 3D preview,
  and never grant a locked cosmetic entitlement as a side effect.

## Race integration and release boundary

- The shared CourseGraph/arc-length frame must determine physical vehicle
  location, wheel contact, directional signed checkpoints, forks, recovery,
  eight-car AI, altitude/layer-aware collision, HUD/minimap and finish/results.
  Use the existing `src/game.js`, `src/world.js`, RaceFactory and physics;
  never invent a second per-course simulation/renderer or flatten genuine
  branch topology into a fake one-dimensional race.
- Anything solid drawn by `src/world.js` takes its position from the one `at(distance, x, height)` there, never
  straight from `classicPosition`. Trap (2026-12-23): on Taipei, Tokyo, Alpine, Coastal and Cosmic the flight
  corridor's solid posts were drawn on the default road, up to 98 m away (seen from 50 m), so the car hit posts
  nobody could see. Guard: `tests/coastal-passed-flight-marker.test.js`.
- A row of straight pieces along a road (kerb, paving, edge line, rail) is as long as the outside of its bend, not the
  row's centre-line length, or the row opens there: World Tour paving had slits up to 1.27 m until 2026-12-23.
  Guard: `tests/world-tour-road-edge-joints.test.js` (under 2 cm open, every bend, five courses).
- A gap the car must jump goes in `spec.noRoad`; the minimap then marks it by itself
  (`.claude/rules/route-minimap.md`).
- A new course keeps the classic per-km ring/pickup density and Classic road traffic: set
  `topology` and a classic-range `trafficDensity`, never strip the item lists
  (`.claude/rules/ring-layout.md`, `tests/course-item-density.test.js` covers every registered course).
- **Home preview parity does not prove gameplay parity.** A source course
  may pass FULL CI while it remains unregistered and non-playable.
  Keep all Coming Soon restrictions and preserve the existing playable
  tracks until full physical START→FINISH, ground/flight, collision, AI,
  recovery, save, performance and real WebGL acceptance are recorded.
- Ownership: map-specific branches write only their map-owned files;
  `feature/epic-multiroute-longform-tracks` owns shared integration.
  Never merge map branch history, overwrite newer shared files, change
  sibling branches, `develop` or `main`, or deploy without explicit approval.

## Gap length, launch speed and visible road parity

- Author each gap as real empty geometry at **all quality tiers**, using the same
  `sections` / `spec.noRoad` as the physics, minimap and recovery. Do not leave
  an invisible collision deck or let low-speed cars coast across a hole.
- On Sky Spiral the three gaps measure **160 / 165 / 170 m**, with automatic
  jump launch requiring **94 m/s (338 km/h)**, above the normal throttle cap
  of 88 m/s but attainable with BOOST (102 m/s cap). Players can also use FLY
  at lower speed; a supported flight must stay physically airborne until the
  landing road. First-half failures return **180 m before the launch ramp** for
  a new BOOST run-up. This threshold does not apply to Event Lab ramps (32 m/s).
- Canyon Skyway has **160 m** of missing deck and no automatic jump launch;
  powered flight is its intended crossing. Do not invent one global threshold
  for other CourseGraph and flight-only routes without measuring their run-ups.
- On **classic** gaps, compare the actual fall position with the gap's midpoint:
  first half (including exactly 50%) recovers on the approach, past 50% recovers
  on solid road **18 m beyond the far lip**. After **three consecutive falls at
  the same gap**, an early failure also rescues at the far side; failures at
  different gaps start a new streak. Clear the streak on successful progress
  beyond that gap. R/manual reset does not count toward rescue or move the car
  beyond the chasm. Never place a car beyond FINISH or in another gap.
- Rescue is not a win: retain fall count, speed slowdown, lost combo and normal
  running clock/rival movement, and skip rings, pickups, hazard/checkpoint sweeps
  during relocation. Use a short bilingual rescue cue; do not cover the road.
  Preserve CourseGraph's authored split/recovery-edge/checkpoint rules rather
  than applying simple linear-distance teleportation to flight-only branches.
- Guard tests: throttle-only failure, BOOST and FLY success, failed recovery
  and reset, all three Sky Spiral gaps, Canyon FLY, 30/60/120 FPS, Low/high
  geometry parity and enough acceleration distance. Endless/Elimination still
  use solid classic roads in place of gaps, and remain traversable.

## Recovering from a gap or flight shortcut

- Use the shared recovery in `src/road-falls.ts`. Show gravity and modest vehicle
  pitch/roll until the fade, relocate the camera and car together during that
  fade, and settle the car onto the road before returning control. Keep the
  phases and recovery point consistent at every quality. Reduced Motion skips
  the added tumble and camera reframing.
- Provide approach road before a gap, including the whole launch ramp where there
  is one. For a flight-only branch or span, return to the authored ground fallback
  at the split. Retain validated checkpoints and any completed circuit sectors.
- R in a live race returns the car to nearby safe road with the same fade and
  landing. Both recovery types keep the race clock and the other racers moving.
  Skip pickup, hazard and checkpoint sweeps during the relocation. Verify a
  successful jump, a failed jump, and a keyboard reset before releasing a
  course with a gap.
- Keep the same vehicle reset beside Pause on touch devices. Give each recovery
  cause its own SFX cue, then cue return and touchdown from the simulation.
  Never queue all three sounds from a button click. Keep the keyboard and touch
  instructions in the Driving Guide and Controls.

## Regression matrix and evidence

- Regression-test **all six IDs**, the ten existing racing tracks, Garage
  Home, Preview Studio, landscape desktop, portrait and landscape phone,
  both AIRFLOW states, six camera views, touch/mouse/trackpad/keyboard,
  Reduced Motion, English/Traditional Chinese, paint persistence,
  Coming Soon/Start CTA and proper GPU disposal when changing tracks.
- Every course's song is unique and stays on the shared intro until the race starts
  (`tests/course-music.test.js`).
- Relevant tests: `tests/shared-course-template-browser.spec.js`,
  `tests/upcoming-home-browser.spec.js`, `tests/upcoming-showcase.test.js`,
  `tests/track-swipe-browser.spec.js`, `tests/garage-home-pose-browser.spec.js`,
  `tests/garage-studio-browser.spec.js`, `tests/airflow-wake-browser.spec.js`.
- Follow test-first RED → minimal GREEN → refactor; run focused tests,
  `pnpm test`, `pnpm run build`, `make verify`, then check the latest
  **exact-HEAD FULL CI** (Unit/Typecheck/Build, Cloud-save, every
  Browser/World Tour shard, quality-gate). Inspect real desktop/mobile
  WebGL screenshots for car/road contact, cockpit silhouette, takeoff/
  landing, camera composition and artwork matching. Skipped/pending,
  isolated or old-SHA tests never count as final acceptance.

## New long-form tracks: concept art → real WebGL acceptance

- The ten **proposed** multi-route tracks are point-to-point with distinct START and FINISH;
  no laps. Before implementing one, read `docs/designs/new-tracks/visual-acceptance-gate.md`,
  its two JPEG references, its route SVG, `.claude/rules/track-showcase.md` and
  `.claude/rules/vehicle-road-stability.md`.
- Capture repeatable **real WebGL** ground and aerial route frames; compare landmark, terrain,
  vehicle scale, weather, branch/landing and visibility, and record deviations. Concept
  illustrations and upscaled Stage-2 JPEGs are not 3D renders or true 3× in-game textures.
- Visual acceptance is complete only with screenshot evidence, functional tests, performance
  review and explicit PASS / FAIL / APPROVED DEVIATION records.
- CourseGraph geometry tests compare equivalent **physical arc-length** fractions, never equal
  fractions of an authored scalar parameter. Float-derived bank/frame values get tight explicit
  tolerances, not strict equality across expression orders. Never round or quantize production
  metres, coordinates, road contact, signed checkpoints, collisions or flight gaps.


### Coming Soon lighting and layered road visibility

Keep bloom threshold and strength scoped to the currently rendered scene. Test a
track switch after Coast HDRI and preview rendering because those scenes share the
same composer. Use the softened environment map on rival and traffic materials as
well as the player. Keep wet sheen, snow and glowing landmarks outside the exposure
range that obscures the road.

For Volcanic Crown, groundJoinBlend aligns the cross-sections at CourseGraph edge
joins. Geometry and vehicle pose read that same frame. The vent deck uses a
translucent surface over the ground lane, with solid contact supplied by the race
section. Validate road clearance with rays against the rendered triangles near joins
and inspect the lower lane from chase view on both sides of the deck.

For Dune Tempest, keep the sand in one world-space height field. Road-relative terrain
strips can fold across the inside of a hairpin or reach over another route. Shape the
floor against all solid road edges and both flight pads before streaming road chunks.
Keep the pads and fork surfaces level where they meet other lanes, and check the
actual mesh along the centre and both shoulders at every quality. Both minimaps
must use the same authored graph as race movement after a route edit.

### Swipe snapshots and first-frame handoff

- Copy a canvas only when the requested track's trial render returns true. For a preview-only
  map, require its stage to be active. A failed trial uses the target's localized teaser card at
  its original aspect ratio. A pointer update within the same direction only moves the pages.
- Trial draws do not complete frame loading or emit Home telemetry. Release the swipe layer after
  both the slide and the formal target's composed WebGL frame. Preview-only stage IDs can differ
  from the underlying Race. Garage frames and context loss never satisfy the track handoff.
- While the swipe owns Home, keep the full-screen loading still behind it and preserve canvas
  input. Give up the input lock on timeout, retain the card, and allow only the current target's
  late frame to replace it. Cancel stale input and callbacks when the selection or screen changes.
  Guards: `tests/track-swipe-ui.test.js` and `tests/track-swipe-browser.spec.js`.

- During teardown, detach borrowed detailed scenery and road assets before disposing their procedural scene hosts. Snapshot owned meshes before external kits attach; do not dispose cache-owned GLB geometry by walking a mutable parent group (Sky Spiral thermal home/racing, CI 45665976529).
