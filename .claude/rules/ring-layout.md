---
paths:
  - "src/ring-layout.ts"
  - "src/world.js"
  - "src/effects.js"
  - "tests/world-tour-mid-race-browser.spec.js"
  - "tests/fixtures/world-tour-mid-race.html"
  - "src/race-tracks.ts"
  - "src/game.js"
  - "src/track-themes*.ts"
  - "src/gauntlet-course.ts"
  - "src/endless-highway.ts"
  - "src/catch-up-items.ts"
  - "src/course-items.ts"
  - "src/course-race-step.ts"
  - "src/shortcut-rewards.ts"
  - "src/courses/*-race.ts"
  - "tests/ring-*.test.js"
  - "tests/shortcut-rewards.test.js"
  - "tests/course-item-density.test.js"
  - "tests/pickup-economy.test.js"
  - "scripts/ring-variety.mjs"
---

# Ring and reward layout: authored sequences are design

## Collection ring orientation (all courses)

A normal collection ring stands across its own road: its torus local Z axis is parallel to the local road forward tangent (either sign), and its plane spans road right/up. Use the same full 3D route frame as placement, at the ring's station and on its own edge or span, not the player's current heading, a global yaw, or an X-only derivative of a curved 3D path. In `world.js` every framed course supplies `worldFrame` to `effects.js`; graph items use their own edge frame, Frostbite span items use their span frame. The legacy X-only fallback is only for the legacy road representation, not profiled 3D roads. Keep intentionally authored spinning hoops' animation relative to their base frame, and do not alter ring layout, rewards, hit radii or scoring to fix orientation. Guard: `tests/ring-road-frame.test.js` and the all-map WebGL ring audit in `tests/world-tour-mid-race-browser.spec.js` (all registered classic, circuit and graph courses; multiple seeded layouts, every edge, every finite ring, streaming continuation in Endless and Elimination; reduced motion exposes authored hoops' base frame; compare actual instanced ring normals with route tangents). A fixture reaches the drawn scene through the `EffectComposer.prototype.render` hook: `WebGLRenderer.render` is an instance property, so a hook on its prototype never runs and the audit checked 0 rings (2026-12-07). Capture the tower approach, curves and reverse-direction road on desktop and both phone orientations before accepting a visual fix.

Rings come from two sources. Keep them apart.

**Random layout** (`createRings`, `createPickups`): re-rolled every race. Every ring line picks one of the four
lanes and keeps the previous ring's lane 65% of the time (`LINE_STAY`). Trains run down their slot's lane, rows
span all lanes, and pickups trail runs of 1–4. Tuning is allowed if `tests/ring-variety.test.js` stays green: every
lane ≥ 15% and none > 35%, trains and rows still appear, and the bot's ring take and NITRO/min hold near the
pre-2026-11-07 baseline (user: more variety, but collecting must not get much harder). Measure with
`node scripts/ring-variety.mjs 12` before and after.

**Authored sequences**: deliberately consecutive rings and rewards placed by hand:

- Sky Spiral's 5 spinning hoops and Cosmic Orbit's two climbing 3-hoop gates (`track-themes-classic.ts`,
  `track-themes-world-tour.ts`, themed races)
- the mixed Gauntlet's hoop over each barricade (`gauntlet-course.ts`, merged by `withHoops`)
- Neon Downtown's seven sector lines (`src/neon-ring-lines.ts`, a track's `ringLines`; owner brief, 2026-11-15): each
  its own PERFECT LINE, the random rings give way 100 m before it (`LINE_LEAD`: at 40 m a random ring in a far lane
  cost the line's first ring) and 40 m after. From 300 to 100 m before a line (`APPROACH`) the random rings lead
  into it: on the road, in the lane of its first ring, never a risk ring (a ring in the air or in the far lane
  there still cost the first ring). Guard: `tests/neon-highlights.test.js`. A track may set its own `shapeOdds`
  (row, train odds per slot) and `ringDensity` (ring slots only, pickups unchanged): Neon's 10 km rolls fewer rows
  and more trains, or rows pass one shape in three game-wide (`tests/ring-rows.test.js`), and 1.45 times the ring
  slots, because the lines take 2.9 km of the lap from the random rings (22 rings a km or more). A line
  that runs through a landmark moves, never the landmark; swings go the way a bend runs a released car wide, not against it. The
  lines do not scale with the grid, so a change re-pins Neon in `tests/scaled-layout.test.js`, the parity, density
  and variety locks and the replay fixture; a mixed-Gauntlet hoop still replaces a line ring within 30 m
- each shortcut corridor's reward line: a cell every 60 m from `from + 30` and a tank halfway (`createPickups`)
- each long-form shortcut or hidden path also gets the dense mix below, in that same window. Classic `RACE_TRACKS` corridors do not
- trains (6 consecutive rings) and full-width rows still occurring in every race

Never move, remove, thin out or randomize an authored sequence as a side effect of layout, variety or economy
work. **Before changing one on purpose, ask the user with `AskUserQuestion`** (zh-TW, first option
"(Recommended)"). Then update `tests/ring-authored-sequences.test.js`, which locks them across re-rolled seeds,
in the same commit. Never weaken that test to make a change pass.

**Catch-up items** (`src/catch-up-items.ts`) are added while racing, never at race start: Classic (not Daily) and
Cup only, player-only, beyond the 900 m draw range, never near sections or other items. Keep them out of start
layouts, rival takes and PERFECT LINE groups (`tests/catch-up-items.test.js`; design:
`docs/superpowers/specs/2026-11-07-catch-up-items-design.md`).

**Long-form courses** (`topology: 'course-graph' | 'course-graph-runtime'`; user, 2026-11-09): rings and pickups scale
with length, `itemScale(track) = length / mean classic length` (`race-tracks.ts`). Classic tracks use their own `itemDensity`
(default 1; the first five maps, Coast → Sky Spiral, carry 1.4 since the user's 2026-11-13 request). Changing it is a
layout change: bump that track's `layoutVersion`, add the new `<track>@<layout>` ids to `firestore.rules` (to `bestIds()` and as one inline
check in `validBests`; Firestore stops at 1000 evaluated expressions per write, 60 ids is the measured cap, and only
the CI `cloud-save` emulator job catches an overrun, not `pnpm test`, so run `pnpm run test:cloud` first), re-lock
`tests/course-item-density.test.js`, the `ring-variety` baseline and the legacy replay fixture. Classic traffic uses a `trafficDensity` inside the classic range (0.65–1.5), never 0.
On graph runtimes (`src/course-items.ts`) the shared layout is re-keyed to `(edgeId, localS)` on the ground route.
Every alternate branch gets the shortcut reward line above plus the dense mix, rivals take items on their own edges, and traffic
runs as unranked course cars on the ground route. Catch-up items stay off graph courses. Guards:
`tests/course-item-density.test.js`, `tests/course-items-browser.spec.js` (real WebGL: drawn where they score).

**Dense mix on a shortcut or hidden path** (user, 2026-11-09): a shortcut or hidden path is a section with `type: 'shortcut'`, or a CourseGraph edge that is not on `groundRoute`. The six long-form courses (Dune Tempest, Monsoon Ruins, Skyfall Archipelago, Volcanic Crown, Stormline Megacity, Frostbite Canyon) reward that corridor. Distinct CourseGraph alternate edges use the full 25 m mix. A mapped 1D shortcut lane shares the main road's camera and visibility: use 50 m rings and offset cells there, so normal driving does not look like a permanent dense shortcut; never move the reward outside the authored section. The window is the existing reward span, inset 30 m from each end (`from + 30` until `to`, or local arc 30 m until `length - 30`). On a distinct graph edge rings sit every 25 m from the window start; on a mapped 1D section every 50 m (`group: -4`, `groupSize: Infinity`, so neither completes a PERFECT LINE). Cells sit 12 m after each of those rings, never on the 60 m lattice. The 60 m cells and the halfway tank stay. The mix is authored: re-rolling the layout seed does not move it. Classic tracks keep only the 60 m line. The per-km density cap counts the shared road layout and that 60 m line; the extra rings and the offset-12 cells are outside it. Home: `src/shortcut-rewards.ts`. Guard: `tests/shortcut-rewards.test.js`.
