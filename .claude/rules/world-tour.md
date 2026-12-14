---
paths:
  - "src/world-tour-*.js"
  - "src/world.js"
  - "src/game.js"
  - "src/route-map.js"
  - "tests/world-tour*"
---

# World Tour scenery and powerups

Code map: `src/world-tour-scene.js` renderer/chunk pool · `src/world-tour-scenery.js` roadside
assets · `src/world-tour-tunnels.js` five tunnel styles · `src/world-tour-landmarks.js`
landmarks · `src/world.js` lighting · `src/route-map.js` + `src/style.css` route map.

- One rolling renderer for the five World Tour IDs; new props, landmarks and Hyperdrive gates go
  in `world-tour-landmarks.js` / `world-tour-scene.js`. Do not copy whole scenes per track.
- Each track keeps its own road-line language, roadside kit, tunnel structure, palette and
  minimap skin. Shared placement/streaming is fine; shared-looking scenery is not.
- Roadside props are keyed by absolute `trackId + chunkIndex`, never modulo-cycled near the
  player; mountain/coastal terrain joins exactly at chunk boundaries.
- `src/game.js` owns `boost-tunnel` rewards: one claim **per authored section** per race,
  keyed by section start; visual trigger volumes never grant repeated frame rewards.
- Tokyo keeps the original 4880–5300 m low-clearance rail underpass intact from inside; its top is a drivable deck with a solid train running on race time (`drivable-structures.md`). Its two
  well-separated 640/680 m Hyperdrive sections (5450–6090 / 8220–8900 m) add only +4 charge/sec while
  grounded and moving >=20 m/s. BOOST retains net drain. Render the **nearby** sector in
  every graphics tier, with subdued roadside lighting; never reuse the first sector at
  all distances or make stopped/airborne cars farm charge.
- Tokyo relief that the kit GLB has no bytes or triangles left for is material or streets-mesh work, never kit
  geometry: the tunnel lining and rail deck take the `tokyo-concrete` set (`src/tokyo-concrete.ts`, `lining` in
  `src/track-look.ts`; Low and a failed load keep the flat colours), and open ground beside the road is filled by
  `src/tokyo-roadside.ts` (quads in the streets mesh, keyed by absolute 24 m bay, skipped where the kit already
  builds; facades in `src/tokyo-roadside-facade.ts`). The same mesh carries the pavement light spill
  (`src/tokyo-light-spill.ts`) and the High tower plaza (`src/tokyo-plaza.ts`); vertex colours there are linear, not
  the palette's sRGB hexes. Guards: `tests/tokyo-concrete.test.js`, `tests/tokyo-roadside.test.js`,
  `tests/tokyo-light-spill.test.js`, `tests/tokyo-plaza.test.js`. The rail deck's sleepers, joints
  and train light are `src/tokyo-deck-detail.ts` (`drivable-structures.md`).
- A roadside train's line never ends at its solid envelope: a solid `train` / `rail-viaduct` runs on two spans away
  from the road (a ground `train`: empty beds; a viaduct: piers carrying the rest of its train) and three across it,
  starting at `PROP_REACH`, all not solid (`tokyoRunOnShifts`, `src/world-tour-scenery.js`). Guards:
  `tests/tokyo-kit.test.js` (*a roadside train line's kit spans run on away from the road…*), `tests/tokyo-rail-run-on.test.js`.
- A line never stops at the road either (owner, 2026-12-07; trap: every cross-street line showed a kerb-to-kerb gap
  above the road). Outside a tunnel, each such line is one row of `tokyoRailBridges()` (`src/tokyo-rail-bridge.ts`):
  `src/tokyo-rail-line.js` draws slab, girders, parapets and underside lights from the prop's road-side edge to the
  far kerb on every tier (one builder; the fallback draws no run-on, so its bridge lands on an abutment there, as does
  a kit line whose far run-on a building stops). The line's cars become one train that crosses on race time
  (`tokyoLineTrainCentre(row, seed, time)`, 25 m/s, six cars, 3–9 s gaps, direction from the layout seed), drawn where its
  solid part is and heard by true distance (`src/tokyo-train-audio.ts`). A deck under the 12 m flight maximum is a
  drivable structure (`drivable-structures.md`); the road under it gets no new limit. Today: 31 lines, all bridged
  (a line in any tunnel bore, Hyperdrive included, stands behind its wall, `tunnel-interior.md`); 27 decks drivable, 4 viaducts above 12 m drawn only. Guards:
  `tests/tokyo-rail-bridge.test.js` (RED before the bridge), `tests/tokyo-rail-bridge-browser.spec.js`.
- A run-on is part of the line's footprint (`tokyoPropSlabs`), so movable kit pieces, decorative props and details give
  way to it and street blocks leave its bay open (`src/tokyo-roadside.ts`). On each side the line stops before the first
  span that would cut into what never moves (a fixed kit structure, another solid prop): `tokyoRunOn`
  (`src/tokyo-clearance.ts`) is what `roadside(..., runOn)` draws. Traps: (2026-12-06) with the near side only, every
  cross-street train ended above the road; (2026-12-07) the spans were in no footprint, so 140 buildings, street blocks
  and props stood across drawn lines. Guard: `tests/tokyo-rail-run-on.test.js` (*no drawn Tokyo rail line runs through
  a building*, RED on the old footprints); `tests/tokyo-clearance.test.js` checks the lines as drawn.
- Collectibles and particles use `trackLocalPosition` (no hovering pickups / buried effects on
  elevated or curved roads). Minimap never reveals shortcuts.
- Keep bloom, emissive and mirror asphalt subdued in the centre sightline; put subdued lights on
  the edges. Alpine railroad bore: dark, enclosed, rare amber service lamps.
- Tokyo's `day` preset is a clear sunny day on every tier (owner, 2026-12-07). Trap: the shared grey `day` haze was
  drawn over Tokyo's night rig (moon-blue key at .49, overcast clouds, lamps and window glow lit, neon-black asphalt).
  `clearDay(trackId, preset)` (`src/track-look.ts`: `sunny` + `env.day`) decides it once. Medium and above reuse
  Coast's `day` HDRI and dome; Low and a pending or failed HDRI keep the same key sun (`src/coast-look.ts`) under a
  blue procedural sky (`createTokyoDaylight`, `src/world-tour-lighting.ts`). Night-only sources are turned down by
  value, never by `visible` (the light count is a shader key): roadside lamps to intensity 0, kit lamps by
  `tokyoLampGain`, the asphalt colour by `createDayTint`, exposure by the look's `dayExposure`. On a sunny Tokyo
  `raceVisuals.apply` runs before `coastLook.update` (`src/world.js`), or the HDRI's exposure is saved as the night
  default. The engine has no shadow maps: shade reads as sunlit against shaded faces. Every other preset stays
  pixel-identical (`scripts/final-report/visual-fidelity.mjs`). Guard: `tests/tokyo-daylight.test.js` (RED on b8b463be).
- Landmarks: recognizable skyline silhouettes from original geometry, with low/high quality and
  reduced-motion variants.
  When moving a landmark across the road or changing its approach, recheck the facade's
  model-space front against the incoming road sightline. A side flip also changes the base yaw.

## Solid props

- A roadside prop whose box reaches within `ROAD_LIMIT + .85` of the centre line is solid:
  `roadObstacles(trackId)` (`world-tour-scene.js`) exports it to `race.props`, and `hitProp`
  in `game.js` gives the player a swept barrier hit and pushes the car to the open side.
- `clearOfRoad` keeps every prop's inner edge >= `ROAD_CLEARANCE` (4.5 m) from the centre, so
  at least the two middle lanes stay drivable; shortcut corridors stay unblocked.
- Low detail always draws solid props (`detailPlan`) — never collide with something invisible.
- Rivals and traffic run `avoidObstacles`: look 80 m ahead, move to the nearest free line at
  `LANE_SHIFT` m/s, return to `homeX` once past. Moving hazards block their whole sweep; a rival
  higher than the barrier passes over it. Overhead parts the car fits under are not blockers.
- Non-player cars past the finish on clamped routes are hidden (`world.js`), not parked.
- New solid props need a test that fails without the collision: `tests/game.test.js`, or the structure's own guard (`tests/tokyo-rail-deck.test.js`).
- A prop standing on a drivable deck (`bottom` at the deck height) may sit inside `ROAD_CLEARANCE`; it leaves a drivable line on the deck (`drivable-structures.md`).

## Shared collision physics

- One response for every car: `knock(race, car, side, intensity, retention)` in `game.js`. It
  keeps 45% speed (70% with nitro active; the 'relaxed' setting floors it at 80%), shoves
  sideways by `0.4 + intensity * 0.6`, and starts a 1.5 s cooldown. The player's `contact()` and
  AI hits both use it — never add a separate AI-only bounce.
- Car-vs-car uses the player's box (|Δd| < 4.4, |Δx| < 1.7, |Δalt| < 1.8). Player-vs-AI knocks
  both cars in opposite directions; AI-vs-AI pairs go through `bumpCars`.
- AI prop and hazard hits go through `aiImpacts`: swept `hitProp`, then `clearOf` puts the car on
  the open side. Skipped while the car's cooldown runs, the same as the player.
- `avoidObstacles` treats slower cars ahead and the player as blockers (`carBlocker`) so AI
  changes lane before contact; collisions happen only when no lane is free.
- Traffic has `cruise` speed and regains it at `TRAFFIC_ACCEL` after a knock; rivals keep
  `pace` (speed after slowdowns), which also drives their finish time.
- Pair checks are O(n²) over about 53 cars (about 15–23 µs per step). Measure with a bench before
  adding cars.

Docs: `docs/world-tour-scenic-redesign.md`, `docs/world-tour-landmark-polish.md`.
Route previews, track length or checkpoint changes → Read `docs/classic-road-minimap.md`.
