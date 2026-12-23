---
paths:
  - "src/road-look-ahead.ts"
  - "src/tokyo-shortcuts.ts"
  - "src/course-render-pose.ts"
  - "src/race-camera.ts"
  - "src/world.js"
  - "src/race-tracks.ts"
  - "src/courses/**"
  - "tests/shortcut-camera.test.js"
---

# A shortcut keeps the race camera's view

Owner, 2026-12-05: while driving a shortcut the view stays as it was on the road; nothing may change it
on its own. This holds on every map, existing and new.

- Entering, driving and leaving a shortcut, branch, hidden path or flight corridor changes no camera
  number: the `RACE_CAMERA` row, eye distance and height, FOV, look height, swing and shake stay the ones
  the player had on the main road. No shortcut-only view, zoom, tilt or cut. Only the player changes the
  view (`cycleCamera`).
- **The look-at point is where the car will be**: `ahead` metres down the road it is driving, in its own
  lane. A branch has its own centreline and its own lateral zero, so the look-ahead follows the branch to
  its end and then the main road in the branch's lane. Take the frame from `roadLookAhead`
  (`src/road-look-ahead.ts`) on station-based roads and `graphLookAhead` (`src/course-render-pose.ts`) on
  CourseGraph courses; `world.js` never adds main-road stations to a branch car's distance.
- The trap (Tokyo, both branches, until 2026-12-05): the look-at used the main-road frame at
  `distance + ahead` once that passed the branch end, with the branch-relative `x`. The view swung 7 m
  to the road centre for the last 34 m (chase) or 65 m (first person) of the branch and snapped back at
  the rejoin.
- **The rig travels with the road the car drives.** Eye and look point are eased in main-road space (origin:
  the main road at the car's odometer). A road that leaves it (a Tokyo branch, Frostbite's Rift span) moves the
  car fast in that space, so `world.js` shifts the rig each frame by the change of `roadLift`
  (`src/road-look-ahead.ts`), one unconditional line for every map; never a per-track `if` beside it.
- The second trap (Tokyo, until 2026-12-05, found on recorded gameplay): the first fix was checked with the car
  standing still. At 85 m/s the eased rig trailed a branch car by 3-4 m more than on the road and the car sat
  at 0.96-2.6 of the half screen width (at or past the edge); carried by `roadLift` it stays within 0.34 m and
  0.17. A camera check on a shortcut is driven at race speed, never only parked.
- A new shortcut type that moves a car off the main centreline (a second curve, a lane remap, an `x`
  re-zero) adds its path to `roadLookAhead` through the same odometer function the simulation drives
  (`advanceTokyoCar`), its offset to `roadLift`, and its cases to `tests/shortcut-camera.test.js`. A corridor
  that keeps the main road's coordinates (classic `type: 'shortcut'` sections) needs neither.
- **A blend of two clear eyes is not a clear eye** (Tokyo's lower rail bridge at 2.595 km, until 2026-12-23): between
  the inland and the outboard pose the eye went through the bridge's side wall and hid the whole car for one frame at
  5.04 m; captures every 80 m, or at one height, missed it. A pose that dodges a structure is checked at every height,
  lane, screen shape and motion setting that reaches it, against the shipped GLB, every metre
  (`tests/tokyo-lower-rail-portable.test.js`).
- **The chase eye goes under every bridge the car flies under** (`orientTokyoChase`, `src/race-camera.ts`), not only the
  flight corridor's: the usual eye, 4 m over the car, was up to 0.74 m inside the first bridge's slab (2.331 km) and hid
  the whole car for 7 frames at 5.2 m. The hold reads `race.roofs`, so a new bridge is covered by its row. Guard:
  `tests/tokyo-bridge-eye.test.js`.
- Guard: `tests/shortcut-camera.test.js` (look-at within 0.6 m of the car's own future position through
  both Tokyo branches and 80 m past the rejoin, no jump between steps, main road unchanged; the old
  expression is shown 6 m or more off; carried by `roadLift` a branch car stays in its lane for the rig).
  `tests/tokyo-rail-deck-browser.spec.js` drives a branch at 85 m/s on desktop, phone portrait and landscape.
  Confirm on real WebGL frames before, on and after the branch in chase and first person.
