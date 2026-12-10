---
paths:
  - "src/game.js"
  - "src/player-contacts.js"
  - "src/drive-rules.ts"
  - "src/classic-road-routes.ts"
  - "tests/drift-*.test.js"
  - "src/world.js"
  - "src/vehicle-pose.js"
  - "src/geometry.js"
  - "src/sky-track.js"
  - "src/sky-scene.js"
  - "src/track-paths.js"
  - "src/world-tour-scene.js"
  - "tests/game.test.js"
  - "tests/geometry.test.js"
  - "tests/sky-track.test.js"
  - "tests/track-paths.test.js"
  - "tests/vehicle-pose.test.js"
  - "tests/rail-contact.test.js"
  - "tests/*motion*browser.spec.js"
  - "tests/*world-tour*browser.spec.js"
---

# Vehicle / road contact invariants — all tracks

These rules cover the player, rivals, traffic, ghost, home previews and future tracks. A
fix for Sky Spiral must also be checked on the four classic and five World Tour tracks.
Keep the arcade driving feel (road-relative with a nose heading, owner 2026-11-29 seventh report); do not
replace it with a new physics engine.

## One road coordinate system

- Treat simulation `distance`, lateral `x` and airborne `altitude` as the source of truth.
  Map them to Three.js space using the *same* road centreline and orthonormal
  `forward/right/up` frame as the rendered road. Existing helpers are
  `trackFrame` / `trackLocalPosition` and `skyFrame` / `skyPosition`.
  Do not implement a second approximate centreline for vehicle positioning.
- Build the vehicle's world orientation from the road frame first; compose drift yaw,
  steering lean, flight pitch and trick roll as **local** rotations. On 3D roads use
  `orientCarOnRoad` in `src/vehicle-pose.js`. **Never overwrite `mesh.rotation.x`
  or `mesh.rotation.z` after setting a road-aligned quaternion**: Three.js Euler
  decomposition near steep/quarter-turn headings can discard the road pitch/bank and
  visibly snap. The legacy flat-road rendering path can retain its existing behavior.
- A frame must have finite, unit-length, mutually perpendicular axes with a consistent
  handedness. Sample smoothly through straight/curve, rise/fall, helix entry/exit and
  track-end seams; never normalize a degenerate tangent without handling it.
  Preserve genuine banking and elevation rather than flattening the car to world Y.
- The visible road and all vehicle classes must agree on lateral offset, altitude,
  heading and banking. Check **actual wheel/body mesh clearance**, not just the car's
  origin above the road. On-ground tires should meet (not sink into) the visible road,
  including near the inner/outer edges and on a triangulated, curved road ribbon.
  Keep existing airborne, jump-gap and stunt behavior intact.

## Stable boundaries and simulation

- Player collision recovery suppresses repeat penalties, while vehicle and scenery contact still
  separates their bodies. Only Ghost Phase allows overlap. At expiry, exempt the contacts already
  overlapping until they clear; newly touched objects are solid on the first unphased frame.
  Check both proposed lanes before separating a pair: a third car may occupy the landing space. If
  the leading car blocks both sides, limit the player's travel and pace to the available gap.
  Sustained contact stays part of the original encounter until the cars separate.
  `tests/collision-recovery.test.js` covers these rules at the simulation boundary.

- A queued car follows its leader from behind. Release the old contact queue when
  gap recovery relocates the player. Guard with `tests/collision-recovery.test.js`
  (rewinding from a gap releases the pre-fall vehicle queue).
- A continuous steering hold into one rail must not cause repeated hard hits every time
  the collision cooldown expires. Track sustained contact, reset it only after adequate
  separation, and re-arm the next genuine impact. Preserve intentional first-hit speed
  loss, knockback, scrapes, shields and AI collision rules.
- Avoid opposite-direction correction loops (clamp -> shove -> clamp -> shove), abrupt
  lateral teleporting, and frame-dependent impulses. Changes to physical movement must
  use bounded `dt` and behave consistently across 30/60/120 FPS.
- Do not hide errors by lifting every car, expanding its collision box, adding arbitrary
  track-specific offsets, blurring/shaking the camera less, or damping away genuine
  orientation errors. Trace the numerical and rendering data flow and fix its shared
  root cause first; reuse existing helpers rather than adding a second pose system.

## Drift handling is global (all tracks, now and future)

- Drift tuning lives only in `src/drive-rules.ts` (`DRIFT_*`, `driftTier`) and the shared
  `stepRace` drift block; a track or course never adds its own drift constants or rules.
- A drift slides `steering * min(9, speed * .22) * DRIFT_LATERAL` m/s on every road, in the shared
  lateral step of `stepRace`. Only hazards that push every car (crosswind sections) still act during a drift.

## Steering, bends and rail contact (all tracks)

Owner, 2026-11-29, seventh report (replaces the sixth report's "nothing turns the car" model): "whether or not AUTO
(F2) is on, the car keeps going where its nose points instead of turning by itself to hold its lane. A U-turn must
be taken by drifting or slowing down; an assist must not get the car round by bumping into the rails and correcting
again and again." The owner chose the hybrid model, with rail assist as a separate setting, off by default.
Sixth report (2026-11-28, still in force for straights): "pressing left or right only moves the car a little, and
the nose keeps pointing forward."

- **The car is road-relative with a nose heading** (`noseStep` in `src/nose-steer.ts`). `car.heading` (rad,
  positive toward +x, at most `MAX_HEADING`) is the nose's angle off the road. Released, the nose keeps its world
  direction: a bend turns the road away from it at `cornerRate` (`-speed * turn`, turn capped at `MAX_BEND` 1/60
  rad/m, 0 on road gentler than a 700 m radius), and the car slides `speed * sin(heading)` toward the outer rail.
  On a straight the heading stays 0 and a press moves the car `steering * min(9, speed * .22)` m/s, as in v0.33.0.
  `car.steering` ramps over `STEER_RAMP` (×`ICE_RAMP_FACTOR` on ice).
- **A held lock turns the nose with the road, limited by grip.** `turnAuthority = min(.1 v, GRIP / v)` rad/s with
  `GRIP` 65 m/s²: every classic bend holds at 88 m/s, a 60 m hairpin at 62 m/s. Only a lock against the nose's
  angle turns it, never past the road's line; authority left over moves the car as on a straight. A bend tighter
  than grip at speed needs the brake or a drift: a drift (brake + steer) keeps the road's line (heading 0) and
  slides `DRIFT_LATERAL` of the lock.
- **The rail lines the nose up.** `meetRail` stops the car at the active road limit and sets heading 0, so a released car in
  a bend makes one contact and slides along the rail. Rail hits are judged by impact angle (`resolveRail`): below
  `SCRAPE_RATIO` with less than .9 lock it scrapes (92% speed kept, placed 1 m inside); steeper is a hard hit (75%
  kept, `knock`). Both arm `railContactSide`, one contact is one penalty until the car pulls 1.2 m clear. A knocked
  car, a span, a shortcut corridor and Endless practice keep the road's line. Tokyo uses its shortcut width
  for rail contact, re-arming and assist lookahead. Guard: `tests/tokyo-shortcuts.test.js`.
- **Nothing else turns the car.** Speed, NITRO, BOOST, FLY, braking and AUTO never steer it; a flying car runs wide
  exactly as a grounded one. Other sideways forces: crosswind sections (`CROSSWIND_SPEED` on top of the nose), the
  held lock, a drift and contact handling. A new one needs the owner's approval and an entry here.
- **AUTO is an automatic throttle only**: the lateral path is identical with AUTO on and off.
- **Rail assist is opt-in** (Settings, `railAssist`, off by default; reaches `stepRace` as `input.railAssist`). Like a
  kart racer's smart steering it only straightens a nose that would reach the rail within `ASSIST_HORIZON` (.9 s),
  as a full lock away from the rail, and never when the driver steers toward that rail. It never moves the car
  inward and never takes a bend tighter than grip: a hairpin still needs the brake or a drift.
- **The drawn nose shows the heading**: `smoothDriftYaw(yaw, drift, dt, car.heading)` in `world.js` (player and
  rivals) eases to `driftYaw - heading`, along the road when the heading is 0.
- Test bots (`scripts/pickup-economy.mjs` `laneInput`) steer into a bend within 70% of grip and drift (brake + steer
  by the x error) a tighter one; `bendTooTight` looks half a second ahead, 4× that on ice.
- Guard: `tests/lateral-steering.test.js` (every track, AUTO on and off, 30/60/120 FPS). RED on def8c00f: *released on
  every track…*, *an authored kink…*, *a held lock spends grip…*, *released in a bend the car runs wide…*, *a bend
  tighter than grip…*, both *rail assist…* tests, *brake, FLY, BOOST and NITRO alone…*, *a flying car runs wide…*;
  also `tests/classic-corner-handling.test.js` (Neon corners, frame-rate cornering) and
  `tests/vehicle-render-motion.test.js` (*outside a drift the drawn nose eases to the simulated heading…*).
- Guard: `tests/drift-all-tracks.test.js` iterates `RACE_TRACKS`, `COURSE_TRACKS`, the circuit and
  Endless, so a newly registered track is checked without edits; a track it cannot cover is a gap
  to fix in the test, not a skip.

## Required regression evidence for edits

1. **TDD:** Write a deterministic failing test first, observe the expected RED, make the
   smallest correction, observe GREEN, then run the whole suite. Tests written but never
   executed are **pending**, not passing.
2. **All tracks:** Check centre/inner/outer lanes, both steering directions, shallow scrape
   and hard barrier contact, moving away and re-contacting, low/high speeds, drift,
   landing/takeoff, rivals and traffic. Include Sky Spiral's 1100–2200 m full helix and
   its 1100/2200 m joins, banked/elevated World Tour roads and non-3D classic tracks.
3. **Geometry:** Assert finite positions, frame orthonormality, orientation continuity,
   correct tangent/bank, and wheel/body clearance against the **rendered road surface**.
   Inspect real WebGL frames as well; coordinate-only tests cannot prove no clipping.
4. **Frame rates:** Exercise 30/60/120 FPS or equivalent variable timesteps with explicit
   tolerances. Test repeated edge contact beyond the 1.5 s impact cooldown.
5. **Browser and build:** Run `pnpm test`, `pnpm run build` and the relevant full
   Playwright suites on desktop and mobile, plus any separate World Tour browser config.
   Capture affected corners before/after and report actual results, CI commit SHA,
   untested devices and outstanding gaps. No claim of a completed fix or green CI
   without fresh output for that exact commit; never weaken tests to make CI green.

Review this checklist whenever adding tracks, changing road geometry, car models,
collision handling, camera-follow behavior or vehicle visual effects.

→ Read `docs/classic-road-minimap.md` before changing track centrelines, route previews/markers,
Coast scenery, render pacing, or anything that changes track length, checkpoints or saved
best-time/Ghost data. Road geometry, car pose, collision, steering, AI/traffic or a prop drawn on
the road → also `world-tour.md` ("Solid props", "Shared collision physics"). Record unrun checks
as pending.
