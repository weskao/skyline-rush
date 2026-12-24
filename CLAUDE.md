# Skyline Rush — Claude Code project instructions

Browser 3D arcade racer: Vue 3 + TypeScript (strict) + Vite + Three.js r186, Node >= 22.12.
Simulation `src/game.js`; rendering `src/world.js`, `src/effects.js`, `src/aero-vfx.js`;
UI `src/App.vue`, `src/main.js`, `src/style.css`.

Preserve existing tracks, touch controls, NITRO/FLY/BOOST, race history, Garage paints and
browser support. Prefer small changes with deterministic unit tests + browser regression.

Place new track reference images under `docs/designs/3d-pipeline/track-profiles/<map_name>/`
(PNG, JPEG, WebP, or SVG), grouped by map.

**No personal paths in files.** This repo is public: never write a user-specific absolute path
(`/Users/<name>/…`, `/home/<name>/…`, `C:\Users\<name>\…`) into any committed file (code, docs,
specs, configs, tests, logs). Use repo-relative paths, `$HOME`/`~`, or a placeholder such as
`<repo>`.

## Rules and pointers

File-scoped rules live in `.claude/rules/` and load only with the files they cover. A rule that
only matters for certain files goes there with `paths:`, not here; one home per rule, never a
copy in both. A "→ Read `<file>`" line names a situation: open that file only then, follow it
exactly. Topics whose work often starts before a scoped file is open:

| Starting on… | → Read first |
| --- | --- |
| Adding a playable car or changing how one is prepared for display | → Read `.claude/rules/new-player-car.md` before implementation. Start with model preparation costs. For new cars, also cover user decisions and the integration checklist. |
| Home / HUD layout, any `(orientation: landscape)` or `max-height` media query | `.claude/rules/orientation-layout.md` (iOS paints portrait and landscape differently; check both) |
| Cinematic opening, race or menu transitions, shot references | Keep the camera override presentation-only and restore all live state on skip and handoff. → Read `.claude/rules/cinematics.md`. |
| The in-race HUD: rank, clock, standings, minimap, progress, telemetry or gauge look and placement | `.claude/rules/race-hud-deck.md` (one shared plate in `src/race-hud-deck.css`) |
| Home track previews | Frame a signature playable section in the default view, such as the Tokyo Tower approach for Tokyo Afterdark. Verify that the landmark and road are recognizable through the actual Home UI on desktop and in both phone orientations. → Read `.claude/rules/track-showcase.md`. |
| Home map loading and first-frame handoffs | Reuse `TrackLoadingScreen.vue` and the shared controller in `src/track-loading-ui.ts`. The route chooses localized data and art, not another animation. Skip fast/same-route loads and end on the matching presented frame. → Read `.claude/rules/track-loading.md`. |
| Cross-device HUD anchors, selection motion, settings rails and result hierarchy | `.claude/rules/cross-device-motorsport-ui.md` |
| Creating or modifying any course, including its sky, weather, lighting or graphics-tier fallback | `.claude/rules/playable-course-shared-template.md` |
| Ground steering, drift, AUTO or vehicle handling | `.claude/rules/vehicle-road-stability.md` (v0.33.0 flat-road baseline; do not change flight or profiled roads) |
| Track gaps, minimum jump speed, failed flight, or vehicle resets | `.claude/rules/playable-course-shared-template.md` (gap physics and shared recovery) |
| A vehicle reset, respawn or recovery seat on any map | `.claude/rules/safe-respawn.md` (preserve the current driveable layer and verify a safe landing) |
| A collision, knock, carry or crash animation; anything that pushes a car (trains, other cars, scenery), player or AI | `.claude/rules/impact-clearance.md` (a pushed car is never drawn inside a train, a car or a solid prop) |
| Race collection rings (including on curves, slopes, hairpins and shortcuts), shortcut or hidden-path rewards | `.claude/rules/ring-layout.md` (ring plane perpendicular to its own local road tangent; position and orientation use the same 3D route frame, never X-only slope on a 3D path) |
| A bridge, deck, tunnel roof or other structure over the road; a train or other object standing on one; a car landing on a bus or other tall vehicle | `.claude/rules/drivable-structures.md` (a car can fly onto it, drive it with the normal physics and crash into what stands on it; no height limit below the 12 m flight maximum) |
| A tunnel's interior: props or rail lines near its walls, its flight ceiling | `.claude/rules/tunnel-interior.md` (nothing crosses the walls; the ceiling is the drawn clearance, capped by the 12 m flight maximum) |
| A shortcut, branch or hidden path; the race camera or its look-at point | `.claude/rules/shortcut-camera.md` (a shortcut keeps the view the player had on the road, on every map) |
| A starting grid, the pre-race film, or the first countdown frame | `.claude/rules/starting-grid-continuity.md` (the native course continues behind the grid) |
| A finish area, or any road that does not close into a loop | `.claude/rules/road-runout.md` (the drawn road runs on past the finish; it never ends in the air) |
| Course music, or music while a map is only selected on the home screen | `.claude/rules/playable-course-shared-template.md` |
| Special scenery or moving course objects (trains, passing traffic, water, wind, machinery, etc.) with audible presence | Use physically motivated 3D distance attenuation, directional stereo, Doppler pitch shifts (Doppler effect, 杜卜勒效應／都卜勒效應), motion-dependent cadence, and distance-dependent timbre; use the shared SFX lifecycle and verify near/far, motion, mute and pause. → Read `.claude/rules/audio-playback.md` (Spatial audio for course objects). |
| Audio unlock, gesture or iOS recovery, result/failure sounds, or adding any new music, sample or media source | `.claude/rules/audio-playback.md` (includes the traps from Eclipse Survivors' 2026-11-28 audio fixes) |
| Animated Garage/HUD/Store/VFX art (GIF, sprite sheet) | `.claude/rules/animated-image-production.md`, `.claude/rules/raster-artwork.md` |
| Garage/Store access in `make *unlocked` | `.claude/rules/unlock-separation.md` |
| Track teaser JPEGs under `public/track-teasers/` | `.claude/rules/track-teaser-artwork.md` |
| Adding, removing or moving a Home, HUD, Settings or Practice control | `.claude/rules/control-placement.md` |
| Button design, translated labels, hover/press, focus and button borders | `.claude/rules/button-focus-and-surfaces.md` |
| Mode picker icons or layout; desktop Track Chooser poster derivatives | `.claude/rules/race-gallery-artwork.md` |
| Dressing a map with trees, rocks, lamps or other props; building, changing or moving any procedurally built 3D model, existing or new | `.claude/rules/prop-reuse.md` (one parametric builder per species, vary per instance first, prove defaults with `scripts/assets/glb_ab.py`) |
| Blender, GLB/PBR, 3D asset, player car folder paths, rendering quality, a Three.js upgrade | `docs/designs/3d-pipeline/phases/README.md` (phase index; new car = `task-7-concept-hero-car.md`), then `.claude/rules/3d-asset-pipeline.md` |
| Modeling or revising a 3D asset from concept art or photos | [Reviewing 3D assets against references](#reviewing-3d-assets-against-references) |
| Choosing a camera angle, lens, shot timing or light direction for a car or prop (reveal, showroom, title shot); checking a new GLB's silhouette and scale; a turntable or draft MP4 | `.claude/rules/crucible-mcp.md` (study it in Crucible MCP, ship the numbers as data) |
| Vehicle glare, exterior paint and glass, track lighting or bloom | `.claude/rules/vehicle-lighting.md` |
| A Garage item, paint, cosmetic or vehicle-mounted VFX; adding or switching a selectable car | `.claude/rules/garage-equipment.md` (every item works on every car) |
| Car airflow (streamlines, Garage airflow styles, underbody pressure, rear wake, dash ribbon), a new car, or a car body part that moves (roof, wing, doors) | [Car airflow effects](#car-airflow-effects-all-cars) below |
| The Garage car-switch loading wire (scan silhouette), or adding a selectable car | Each car has its own designed loading colours in `GARAGE_LOADING_COLORS` (`src/garage-car-shimmer.ts`): line = the car's signature colour, body = a near-black tint of it; the green is only a fallback. A new car adds its entry (`tests/garage-car-shimmer.test.js` fails without it). |
| Tutorial lessons, cues or transitions | `docs/tutorial-driving.md` |
| Anything the player newly acquires or unlocks (car, track, paint, equipment, clothing, medal, currency, reward, store or mission claim) | `.claude/rules/acquisition-reveal.md` (one shared reveal via `presentAcquisition`) |
| Any confirm, alert, prompt, dropdown, search box or picker; turning an important setting off | `.claude/rules/no-native-ui.md` (in-game `confirmDialog()`, never the browser's native UI) |
| Anything animated in view that a player could see before GO: trains, sky objects, scenery loops, a map's moving props; any `race.phase === 'racing'` or `race.elapsed` gate on a drawn animation | `.claude/rules/countdown-scene-animation.md` (the scene plays from the first frame of the 3-2-1 countdown; only physics, input, clock and scoring wait for GO) |
| Performance, thermal diagnostics, frame pacing, new tracks/models/VFX/Garage, HUD writes, audio params, screens/dialogs, the render loop; cutting draw calls (merging, pooling or instancing meshes/materials, changing `renderOrder`) | `.claude/rules/performance.md`, `.claude/rules/performance-review.md` (checklist; draw-order traps), `docs/performance/README.md`; any render change passes `scripts/final-report/visual-fidelity.mjs` (max delta ≤ 1) |
| Pushing, reading CI, merging, releasing | `.claude/rules/ci-gates.md`, `.claude/rules/branch-release.md` |

Player copy (What's New, locales, store text, captions) names a track exactly as `TRACK_NAMES` in
`src/i18n.ts` does, in en and zh-TW; never a paraphrase or a second table. Renaming a track changes that table.

## UI text must fit

Unless a specific requirement explicitly calls for overflow or truncation, keep every
visible label, value, badge and keyboard focus cue inside its intended visual container.
Measure each rendered line against the painted face, including angled or clipped corners,
not the rectangular hit box. Do not clip or obscure a neighboring control or cause
page-level horizontal scrolling. Keep touch targets at least 44 × 44 CSS px. Use the
shared label spacing tokens beyond any bevel or inset focus rim, on both axes; reserve
a separate gap and the full hover/press travel for icons. Let dynamic labels wrap and
the control grow, or reflow controls, before reducing readable space. Do not truncate,
squeeze, scale or shrink glyphs to make them fit.

Verify the longest English and Traditional Chinese strings, dynamic text and badges,
keyboard focus and enlarged copy at a restrictive viewport. Include the 320 CSS px phone
portrait baseline, short phone landscape, tablet, desktop, safe areas and both simulated
fold orientations where relevant. For changed compact controls, add a browser regression
that measures usable painted bounds and checks that adjacent controls remain hittable.
See [button surfaces and focus](.claude/rules/button-focus-and-surfaces.md) for shared styling.

## Shared Garage and Store playtest access

`make dev-unlocked`, `make test-unlocked`, `make phone-unlocked` and `make dev-feature`
make every implemented Garage and Store item directly usable for local playtesting.
This applies to current and future cars, paints, wheel rims, VFX and other equippable
items from their shared catalogs. Expose preview and equip wherever the item appears,
without purchases, currency, progression or ownership prerequisites. Equipped choices
carry into the car's normal Garage, Home and race rendering. Keep them in page memory,
with per-car selections where applicable. Normal dev and release builds use standard
eligibility and saves. Follow `.claude/rules/unlock-separation.md` for build isolation.

## Shared Garage paint artwork (all cars and finishes)

**Always use the same car and change only the body paint colors.** This applies
to every new or regenerated paint card in Garage and Studio, for all current
and future cars, including paints introduced with a new vehicle.

- Start every edit from the original [Coral card](public/feature-assets/garage-public/paint-cards/coral@3x.webp).
  Never generate a new car, use a showroom render or recolor a previous variant.
  Use the colors from `PAINTS` in `src/appearance.ts` (Matte Gray uses `#52575f`).
  For multicolor paints, apply the specified colors only to the painted panels.
- Compare against Coral before export. Keep the car model, silhouette, crop,
  camera, perspective, background, lighting, reflections, headlights, glass,
  wheels and trim unchanged. Reject any change outside the painted panels.
- Store exactly one shared native 960 × 510 (320 × 170 logical, 3×) WebP per paint
  ID under `public/feature-assets/garage-public/paint-cards/<id>@3x.webp`.
  Reuse `GaragePaintPreview.vue` and the shared catalog in Garage and Studio;
  artwork URLs must depend on paint ID, not car ID. Car-picker artwork is separate
  and may show the actual model. Do not duplicate a paint card per vehicle.
- Keep the actual 3D paint application shared across every selectable car, including
  future models. Preserve catalog color, material roughness, metalness and matte
  clearcoat behavior; switching cars must preserve the equipped finish and active
  preview. Do not change unlock or ownership rules to fix artwork.
- Follow the native 3× source, WebP conversion and verification requirements in
  `.claude/rules/raster-artwork.md` and the shared equipment requirements in
  `.claude/rules/garage-equipment.md`. Compare the revised card beside the existing
  collection at logical 1×; verify decoded dimensions, intact non-paint details,
  matching art direction, and preview/equip behavior on every selectable car in
  Garage and Studio on desktop, tablet, phone portrait and landscape. Keep actual
  browser screenshots and regression evidence; do not mark the artwork accepted
  until visual review and the required checks pass.

## Whole-vehicle photo framing

For Garage, Studio, vehicle reveals and announcement stills presented as a whole-car view,
center the **projected vehicle** horizontally and vertically, not the UI panel, turntable or
camera target. Use the actual rendered model and take the photo from a framing that keeps
the complete nose, tail, roof, wheels, and any open doors or wings inside the final image.
Leave clear space at every edge: aim for at least 6% in the authored crop, then verify the
thumbnail, enlarged view, and desktop and phone crops. Reposition or pull back the camera
instead of stretching the image or cutting off the car. Explicit wheel, cabin and part-detail
shots may crop by design; they never replace the full-car lead image.

## Reviewing 3D assets against references

- **Inspect the source images first.** Compare the front, oblique and detail views. Identify the
  silhouette, openings, thickness, curvature, recesses and finish of each part. Take dimensions
  from the actual model and its mounting points. Perspective artwork can distort proportions.
- **Keep the assembly fixed.** Measure cross-sections and clearances on the exported mesh through
  its full motion at each supported LOD. Correct the part if it clips. Keep pivots, surrounding
  geometry and physics intact. For shared equipment, supply measurements to one fitter. Check
  every compatible car and keep the factory assembly if any required mount fails. See the
  [wheel rim measurements and fit checks](docs/designs/3d-pipeline/wheel-rims/blender-modeling-spec.md).
- **Prove one variant end to end.** Keep an editable master and a repeatable export. Write
  candidates to a review directory. Reimport the GLB, verify material and geometry budgets,
  then use the same file in preview and gameplay. Bake model-based cards from that GLB and
  inspect them at display size. Compare hashes for approved models and cards outside the
  revision before replacing any files.
- **Compare under identical conditions.** Show the reference beside the previous and revised
  exports. Match camera, scale, lighting and exposure across renders. Check silhouette and depth
  first, then bevels and normals, then base color, metalness and roughness. Change the viewing
  angle to check that highlights follow the surface. Avoid painted reflections or lighting
  changes that conceal a material mismatch.
- **Review again after each correction.** Record the remaining differences and add a regression
  check for measurable defects. A matching swatch alone cannot verify a curved metal surface.
  Label offline renders and in-game captures with their asset revision. Report browser,
  physical-device and exact-commit CI results separately, including checks still outstanding.

## 3D tools

Project-scope MCP servers (`.mcp.json`, `.codex/config.toml`). Pick by the job, and say so when
the one a task needs is not connected instead of working around it:

| Tool | Use it for | Never for |
| --- | --- | --- |
| Blender MCP (`blender`) | Editable masters, GLB/PBR export, bakes | Deciding how the game frames a model |
| Crucible MCP (`crucible`) | Looking before coding: angles, lens, shot timing and light direction for a car or prop, a GLB check, draft stills and MP4 | The game runtime (no `crucible` import under `src/`), asset masters, acceptance evidence |
| The game (Three.js, Playwright) | Every acceptance capture | — |

A Crucible study ends as numbers in the module that owns the shot, with its test, and is then
confirmed on a real WebGL capture. The car premiere's angles in `src/acquisition-car-camera.ts`
came from one.

## Workflow (every feature and bug fix)

Follow `docs/regression-first-workflow.md`: trace the shared root cause; failing test (RED) →
minimal fix (GREEN); regression-check affected tracks, vehicles, locales, inputs and **both
orientations** on phones; `make verify`; inspect real WebGL / touch screenshots when behavior or
rendering changed; then check the full GitHub `quality-gate` for the exact HEAD commit. Track
evidence in `TODO.md`. CI, manual visual confirmation and RED evidence are separate gates; one
never proves another.

A bug fix ships with its prevention: the scoped rule that names the trap, the mechanism that
removes it, and a guard test that is RED on the old code.

### Before Commit / Push

- Before committing source changes, run `node --test tests/module-size.test.js`, plus the focused
  regression tests, typecheck and build for the changed behavior. A failure is fixed at its
  source, never by compressing code, removing tests or raising a ceiling; what to report is in
  `.claude/rules/module-size.md`.
- `.githooks/pre-push` runs the module-size gate (even with `SKIP_LAYOUT_GATE=1`) and `pnpm test`;
  never bypass it with `--no-verify`. A new clone enables the hooks with `make setup`.
  The full suite (~6.7k tests) can exceed the agent's 10-minute Bash limit on a loaded host, so run
  `git push` in the background. A tool timeout is not a push failure: judge only by the hook's
  `BLOCKED` lines, `ℹ fail N`, the exit code and `git status -sb`.
- GitHub API/connector commits bypass local Git hooks: run the available checks yourself, inspect
  the exact-HEAD remote CI and report every command not executed.

Merge-ready only when the latest `develop` is integrated, required checks are green and the
user-visible symptoms were retested. Never merge into `develop`/`main`, open a PR or deploy
without explicit user approval.

**Global performance invariant:** Preserve the selected graphics fidelity and fixed 60 Hz simulation; do not hide regressions behind quality reductions, disabled off-screen simulation, or weaker gates. Follow the measured-evidence contract in `.claude/rules/performance.md`.

## Verification

- Gameplay / progression / build config → `pnpm test` + `pnpm run build`.
- Rendering / navigation / controls / unlock visibility → also `pnpm run test:browser`, desktop and
  mobile, portrait and landscape. `pnpm exec playwright test <spec>` serves `dist/`: run `pnpm run build`
  first or it tests old code.
- Bug seen only on a phone → reproduce on that device class and orientation (`make phone-diag`);
  a desktop viewport of the same size is not a reproduction.
- Never delete or weaken tests to pass CI; report any test you could not run.
- Never commit RED tests (yours or another session's staged files) without the implementation
  that turns them green.

## Commands

`make help` lists every target with its options; the `##` annotation on each Makefile target is
the single source, so describe a new target there, not here. Not covered by `make help`:

- `pnpm test`: Node unit tests only.
- `pnpm run build`: production build plus the release-bundle lock assertion.
- `pnpm run test:browser`: Playwright suite alone (does its own trial build first).
- `pnpm run test:layout`: home-screen layout browser tests (no make target).

## Car airflow effects (all cars)

Every airflow effect fits the shown car's real shape automatically: the car-local streamlines
with each Garage airflow style (Standard, Slipstream, Vortex, Prism), the underbody pressure
zone, the rear wake, the dash ribbon and the roll wake. This is a project-wide invariant for
existing and future cars.

- **One shared path, no per-car numbers.** `measureAirflowProfile` measures the shell and
  `streamGeometry` / `airflowFrame` (`src/airflow-geometry.ts`) derive every position, size and
  motion scale from it; `fitAirflow(model)` (`src/aero-vfx.js`) applies the fit. Never add a
  car-ID branch, offset or scale to fit one car; fix the shared measurement instead, so a new
  car is correct by construction.
- **Follow the shape, not the bounding box.** Each stream rides the surface it passes: a roof
  lane at the height of the body under that lane, a flank line at the body's width at that
  line's height, held off the painted shell by `CLEARANCE`. A narrow cabin on a wide body, a
  tall wing or a short tail must not lift or push out the streams beside it. Streams never
  enter the body, the wheels or the ground, and the skin motion band stays narrow next to it.
- **Flowing lines, not the measuring grid.** The measured cells step from one to the next; a stream drawn straight
  through them zigzags. Every measured line goes through `envelope` / `ease` in `src/airflow-geometry.ts`, and the
  bend limits in `tests/airflow-car-fit.test.js` hold for every car, LOD and roof pose.
- **Measure the visible neutral shell.** Fit once per model or LOD change, on the authored
  neutral pose with closed doors; body riders (`followsBody`) are excluded. A body change that
  persists while driving (a retractable roof stowed for the race) refits when it settles, and
  while it moves the fit keeps the envelope that clears both poses. A temporary Garage preview,
  such as an open door, does not refit.
- **One parked travel speed.** Racing streams follow the car (`airflowTravelSpeed`, `src/aero-vfx.js`).
  Every parked showcase (Garage with or without 展示間, Studio, Home and upcoming-track stages)
  runs the Garage's non-showroom rate: the race formula at standstill with
  `SHOWCASE_AIRFLOW_STRENGTH`. A stage's stand-in driver speed or sprint tier never changes it.
- **Cheap by construction.** Measurement, raycasts and geometry builds are event-driven, never
  per frame; the streams stay one merged draw and the wake keeps its pooled buffers. Keep the
  selected quality, density and Comfort / Reduced Motion behaviour.
- **Check every effect on every car.** A change to any airflow effect, or a new or re-exported
  car, runs the shared fit test against every packaged car GLB and LOD (gap to the real surface,
  no penetration, every airflow style's motion envelope, wake and ribbon behind the measured
  tail). Then inspect real WebGL captures of each car with each airflow style in Garage Studio
  and a race, on desktop and in both phone orientations. Report any car or style you could not
  check.

## Road direction arrows and lane markings (all maps)

- Position each direction stencil in the centre of its **actual traffic lane**,
  derived from the same local road/deck frame and painted lane boundaries as the road.
  The route/shortcut centre is not necessarily a lane centre; it may be a divider.
  Follow the local road tangent, curvature and grade, and check the entire stencil
  footprint, including its tip and rotated extents, against lane lines and pavement edges.
- Use real-world country-specific marking conventions and the actual traffic side.
  Straight/turn arrows must correspond to the lane's allowed movement; merge arrows
  belong in the merging lane before a genuine, traversable merge/taper, point toward
  the receiving lane, and have appropriate advance signs where needed. Never use a
  false merge arrow on a continuous lane or a disconnected/elevated deck.
- Where parallel lanes share the same permitted movement, paint matching arrows
  at the same road station in each applicable lane (including both lanes of a
  one-way branch). Mark only unambiguous through lanes at a fork; a lane that
  may diverge must not be labelled straight-only. Do not mirror forward arrows
  onto opposing traffic or repeat arrows on ordinary stretches without a
  junction, lane choice, or merge. After a fork, restore the full through-lane
  row only once the branch deck no longer covers any stencil footprint; test
  the actual rendered road/deck geometry, not just route stations or lane centres.
  Use the country's actual marking conventions and keep road geometry and gameplay unchanged.
- Preserve the normal lane-divider cadence; never erase a divider merely to hide
  an incorrectly centred arrow, or hard-code a screen-space offset. Share lane
  boundaries between the paint and marking planner; do not change collision,
  road geometry, or vehicle routing to fix paint.
- Regression-test all direction marks across the full route (main road, side streets,
  branches, merges and all quality tiers), including complete footprint clearance,
  correct lane/direction and intact centre dashes. Verify real driving-camera and
  overhead views on curved and straight approaches.

## Road pickup visibility

All four road energy pickup tiers share `pickup-markers.js`, `pickup-art.js` and
`pickup-visibility.js`. Keep model scale and projection-aware halo independent of Low/Medium/High/Ultra,
DPR and dynamic render scale; use logical CSS viewport height and camera projection. Keep the
base procedural bounds within 2.5 m horizontally on either axis and 3 m vertically, and bound
far-model amplification to preserve the road view. Keep ground clearance, reduced-motion behavior,
instanced pools and LOD. Projected size must increase as camera depth decreases at fixed projection;
fit distant geometry bounds to the active close geometry on creation/model swap. Never change
simulation collision, reward, respawn or pickup placement to improve readability.
See `docs/designs/road-pickups/README.md` and the pickup visibility/presentation tests.

## Scroll continuation

Use the shared `data-scroll-cue` on interactive scrollports, not a permanent
mask or dark panel. The cue follows the actual remaining overflow in each
direction and clears when all items fit or that edge reaches its end. Keep a
narrow fade, leave the visible part of the next item recognizable, retain native
wheel/touch/keyboard/scrollbar behavior, and never cover keyboard focus. Use
`data-scroll-cue="overlay"` for Home's scrollers that contain fixed controls:
the cosmetic sibling does not create a clipping context or take input. In
forced colors keep the native scrollbar. Test horizontal and vertical lists,
content/filter changes, both ends, phone rotation, tablet and folded panes.
For non-wrapping galleries with previous/next arrows, fade the unavailable
arrow out at its real content edge and back in when that direction is reachable.
Reserve its slot so neither arrow nor the layout jumps. While unavailable, remove
it from pointer and Tab navigation; if it holds focus, move focus to a reachable
control without changing selection or scrolling the page. Reduced motion,
Comfort, VFX Off and forced colors use an immediate change. Leave wrapping
camera, input, and other non-scroll steppers alone.
See [.claude/rules/scroll-continuation.md](.claude/rules/scroll-continuation.md).

## Race setup hierarchy

Keep full-screen race setup pages in the same visual family: full-width header,
44 px leading navigation target within safe insets, same text hierarchy and steel
surface, with completion in the trailing position or the respective action dock.
Give real descriptions and rules a padded, readable area; don't stretch a brief
into a mostly empty rail. Position featured artwork titles and icons inside
their painted card, and preserve each real action, selection and keyboard order.
Use a single amber selection treatment. An explicit pick can replay a brief edge
pulse, not a scanning shimmer; focus movement alone does not select a card. A
resize reveal and programmatic centering share one interruptible scroll motion.
Focus navigation reveals only what is offscreen; native wheel and touch take over. Use [race gallery artwork rules](.claude/rules/race-gallery-artwork.md)
and verify long text, touch, forced colors, reduced motion and hinged panes.

## Branches

Commit and push to the current branch. `feature/**`, `fix/**`, `refactor/**` branch from and
merge back into `develop` (`--no-ff`); only `develop` and `hotfix/*` merge into `main`;
`/release` back-merges `main` into `develop`. Full flow: `.claude/rules/branch-release.md`.

Before release review, run Phase Q in [the project release command](.claude/commands/release.md).
It loads the [shared Skyline Rush release preflight skill](.claude/skills/skyline-release-preflight/SKILL.md).

## Web app installation

- Keep the existing relative manifest ID, start URL, scope, regular/maskable icons and Apple touch icon; test both root and subpath deployments. Use the game's own game icon and branded, localized, dismissible introduction. Keep the initial invitation to the game icon, name, one short benefit, Cancel and Install. Install directly invokes feature-detected secure `navigator.install()` (same-origin linked manifest ID, no arguments), otherwise a retained single-use `beforeinstallprompt`, inside the trusted click before any await. Only the browser opens its system confirmation; never bypass consent or retry a second prompt after AbortError/denial. If neither API can install, show concise browser-specific guidance only after Install: iOS Share / Add to Home Screen, Safari macOS Add to Dock, Firefox Android menu / Install / Add, supported Firefox Windows address-bar app icon, and compatible Chromium browser menu. Explain unsupported versions and browser alternatives. Never imply unattended installation, native App Store distribution, offline gameplay or unsupported capability.
- Make first-visit discovery nonblocking: after startup, indicate the available install action on the existing Settings face and Display tab without changing their dimensions, focus or hit targets; mandatory track updates and What's New take precedence. Never automatically open an inerting install dialog on a timer or mask its interception in browser tests. Open the branded floating dialog only after a deliberate Settings install action (no reserved row, geometry change or reflow), keep background controls inert while open, restore focus on close, and keep the underlying game UI unchanged.
- Offer only in a settled Home lobby, never during loading, cinematics, dialogs or racing. Suppress in an installed display mode or native desktop shell. Remember dismissals and browser-approved install/open actions for 72 hours (3 days) using a version-independent localStorage deadline, keep a discoverable manual entry, and never auto-repeat after a decline in the same visit. A resolved Web Install API action may open an existing app, so never claim a fresh install.
- Support all locale strings, keyboard and touch, ≥44px controls, safe areas, portrait/short landscape, desktop, enlarged text, forced colors and reduced motion. Use genuine rendered screenshots and test success/decline/dismiss/unsupported states. Browser emulation or a synthetic install event does not prove installation on physical iOS/Android; verify actual home-screen launch separately.
