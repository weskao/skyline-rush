# Skyline Rush — Claude Code project instructions

Browser 3D arcade racer: Vue 3 + TypeScript (strict) + Vite + Three.js r186, Node >= 22.12.
Simulation `src/game.js`; rendering `src/world.js`, `src/effects.js`, `src/aero-vfx.js`;
UI `src/App.vue`, `src/main.js`, `src/style.css`.

## Commands

`make help` lists every target with its options; the `##` annotation on each Makefile target is
the single source, so describe a new target there, not here. Not covered by `make help`:

- `pnpm test`: Node unit tests only.
- `pnpm run build`: production build plus the release-bundle lock assertion.
- `pnpm run test:browser`: Playwright suite alone (does its own trial build first).
- `pnpm run test:layout`: home-screen layout browser tests (no make target).

## Always

- Preserve existing tracks, touch controls, NITRO/FLY/BOOST, race history, Garage paints and
  browser support. Prefer small changes with deterministic unit tests + browser regression.
- **No personal paths in files.** This repo is public: never write a user-specific absolute path
  (`/Users/<name>/…`, `/home/<name>/…`, `C:\Users\<name>\…`) into any committed file (code, docs,
  specs, configs, tests, logs). Use repo-relative paths, `$HOME`/`~`, or a placeholder such as
  `<repo>`.
- Place new track reference images under `docs/designs/3d-pipeline/track-profiles/<map_name>/`
  (PNG, JPEG, WebP, or SVG), grouped by map.
- Player copy (What's New, locales, store text, captions) names a track exactly as `TRACK_NAMES` in
  `src/i18n.ts` does, in en and zh-TW; never a paraphrase or a second table. Renaming a track changes that table.
- **Global performance invariant:** Preserve the selected graphics fidelity and fixed 60 Hz simulation;
  do not hide regressions behind quality reductions, disabled off-screen simulation, or weaker gates.
  Follow the measured-evidence contract in `.claude/rules/performance.md`.

## Workflow (every feature and bug fix)

- Follow `docs/regression-first-workflow.md`: trace the shared root cause; failing test (RED) →
  minimal fix (GREEN); regression-check affected tracks, vehicles, locales, inputs and **both
  orientations** on phones; `make verify`; inspect real WebGL / touch screenshots when behavior or
  rendering changed; then check the full GitHub `quality-gate` for the exact HEAD commit.
- Track evidence in `TODO.md`.
- CI, manual visual confirmation and RED evidence are separate gates; one never proves another.
- A bug fix ships with its prevention: the scoped rule that names the trap, the mechanism that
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

### Merging

- Merge-ready only when the latest `develop` is integrated, required checks are green and the
  user-visible symptoms were retested.
- Never merge into `develop`/`main`, open a PR or deploy without explicit user approval.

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

## Branches

- Commit and push to the current branch.
- `feature/**`, `fix/**`, `refactor/**` branch from and merge back into `develop` (`--no-ff`);
  only `develop` and `hotfix/*` merge into `main`;
  `/release` back-merges `main` into `develop`. Full flow: `.claude/rules/branch-release.md`.
- Before release review, run Phase Q in [the project release command](.claude/commands/release.md).
  It loads the [shared Skyline Rush release preflight skill](.claude/skills/skyline-release-preflight/SKILL.md).

## Rules index

File-scoped rules live in `.claude/rules/`. Claude Code loads a scoped rule by itself when it opens a
matching file. While planning, before a `sed -i` edit, or in another agent, open the rule by hand and
follow it exactly.

- A rule that only matters for certain files goes there with `paths:`, not here; one home per rule,
  never a copy in both.
- Rules not in this table load by file match alone; `ls .claude/rules/` lists every topic.

| When you work on… | Read first |
| --- | --- |
| **UI and HUD** | |
| Visible labels, values, badges, translated strings, enlarged text | `.claude/rules/ui-text-fit.md` |
| Button design, translated labels, hover/press, focus and button borders | `.claude/rules/button-focus-and-surfaces.md` |
| Home / HUD layout, any `(orientation: landscape)` or `max-height` media query | `.claude/rules/orientation-layout.md` (iOS paints portrait and landscape differently; check both) |
| The in-race HUD: rank, clock, standings, minimap, progress, telemetry or gauge look and placement | `.claude/rules/race-hud-deck.md` |
| Cross-device HUD anchors, selection motion, settings rails and result hierarchy | `.claude/rules/cross-device-motorsport-ui.md` |
| Adding, removing or moving a Home, HUD, Settings or Practice control | `.claude/rules/control-placement.md` |
| Any confirm, alert, prompt, dropdown, search box or picker; turning an important setting off | `.claude/rules/no-native-ui.md` |
| Scrolling lists, galleries and their previous/next arrows | `.claude/rules/scroll-continuation.md` |
| Full-screen race setup pages; mode picker icons or layout; desktop Track Chooser poster derivatives | `.claude/rules/race-gallery-artwork.md` |
| Home map loading and first-frame handoffs | `.claude/rules/track-loading.md` |
| Home track previews | `.claude/rules/track-showcase.md` |
| Tutorial lessons, cues or transitions | `docs/tutorial-driving.md` |
| Web app installation: invitation, manifest, icons | `.claude/rules/web-app-install.md` |
| **Cars, Garage, Store** | |
| Adding a playable car or changing how one is prepared for display | `.claude/rules/new-player-car.md` (start with model preparation costs) |
| A Garage item, paint, cosmetic or vehicle-mounted VFX; adding or switching a selectable car; the Garage car-switch loading wire (scan silhouette) | `.claude/rules/garage-equipment.md` |
| Paint cards; animated Garage/HUD/Store/VFX art (GIF, sprite sheet) | `.claude/rules/raster-artwork.md`, `.claude/rules/animated-image-production.md` |
| Garage/Store access in `make *unlocked`; any new Garage or Store item | `.claude/rules/unlock-separation.md` |
| Car airflow (streamlines, Garage airflow styles, underbody pressure, rear wake, dash ribbon), a new car, or a car body part that moves (roof, wing, doors) | `.claude/rules/car-airflow.md` |
| Vehicle glare, exterior paint and glass, track lighting or bloom | `.claude/rules/vehicle-lighting.md` |
| Whole-car photos: Garage, Studio, vehicle reveals, announcement stills | `.claude/rules/vehicle-photo-framing.md` |
| Anything the player newly acquires or unlocks (car, track, paint, equipment, clothing, medal, currency, reward, store or mission claim) | `.claude/rules/acquisition-reveal.md` |
| **Driving, courses, scenery** | |
| Creating or modifying any course, including its sky, weather, lighting or graphics-tier fallback; track gaps, minimum jump speed, failed flight, or vehicle resets; course music, or music while a map is only selected on the home screen | `.claude/rules/playable-course-shared-template.md` |
| Ground steering, drift, AUTO or vehicle handling | `.claude/rules/vehicle-road-stability.md` (v0.33.0 flat-road baseline; do not change flight or profiled roads) |
| A vehicle reset, respawn or recovery seat on any map | `.claude/rules/safe-respawn.md` |
| A collision, knock, carry or crash animation; anything that pushes a car (trains, other cars, scenery), player or AI | `.claude/rules/impact-clearance.md` |
| Race collection rings (including on curves, slopes, hairpins and shortcuts), shortcut or hidden-path rewards | `.claude/rules/ring-layout.md` |
| Road energy pickups: model scale, halo, visibility | `.claude/rules/road-pickup-visibility.md` |
| Road direction arrows, lane markings, lane dividers | `.claude/rules/road-direction-marks.md` |
| A bridge, deck, tunnel roof or other structure over the road; a train or other object standing on one; a car landing on a bus or other tall vehicle | `.claude/rules/drivable-structures.md` |
| A tunnel's interior: props or rail lines near its walls, its flight ceiling | `.claude/rules/tunnel-interior.md` |
| A shortcut, branch or hidden path; the race camera or its look-at point | `.claude/rules/shortcut-camera.md` |
| A starting grid, the pre-race film, or the first countdown frame | `.claude/rules/starting-grid-continuity.md` |
| A finish area, or any road that does not close into a loop | `.claude/rules/road-runout.md` |
| Anything animated in view that a player could see before GO: trains, sky objects, scenery loops, a map's moving props; any `race.phase === 'racing'` or `race.elapsed` gate on a drawn animation | `.claude/rules/countdown-scene-animation.md` |
| Cinematic opening, race or menu transitions, shot references | `.claude/rules/cinematics.md` |
| Audio unlock, gesture or iOS recovery, result/failure sounds, or adding any new music, sample or media source; special scenery or moving course objects (trains, passing traffic, water, wind, machinery, etc.) with audible presence | `.claude/rules/audio-playback.md` |
| **3D assets and art** | |
| Blender, GLB/PBR, 3D asset, player car folder paths, rendering quality, a Three.js upgrade | `docs/designs/3d-pipeline/phases/README.md` (phase index; new car = `task-7-concept-hero-car.md`), then `.claude/rules/3d-asset-pipeline.md` |
| Modeling or revising a 3D asset from concept art or photos | `.claude/rules/3d-asset-pipeline.md` (Reviewing 3D assets against references) |
| Choosing between Blender MCP, Crucible MCP and the game; a needed 3D tool is not connected | `.claude/rules/crucible-mcp.md` (3D tools) |
| Choosing a camera angle, lens, shot timing or light direction for a car or prop (reveal, showroom, title shot); checking a new GLB's silhouette and scale; a turntable or draft MP4 | `.claude/rules/crucible-mcp.md` |
| Dressing a map with trees, rocks, lamps or other props; building, changing or moving any procedurally built 3D model, existing or new | `.claude/rules/prop-reuse.md` |
| Track teaser JPEGs under `public/track-teasers/` | `.claude/rules/track-teaser-artwork.md` |
| **Performance, size, release** | |
| Vite startup, file watching, hot reload or generated test reports | `.claude/rules/vite-watch.md` |
| Performance, thermal diagnostics, frame pacing, new tracks/models/VFX/Garage, HUD writes, audio params, screens/dialogs, the render loop; cutting draw calls (merging, pooling or instancing meshes/materials, changing `renderOrder`) | `.claude/rules/performance.md`, `.claude/rules/performance-review.md`, `docs/performance/README.md` |
| Source file size, splitting a module | `.claude/rules/module-size.md` |
| Pushing, reading CI, merging, releasing | `.claude/rules/ci-gates.md`, `.claude/rules/branch-release.md` |
