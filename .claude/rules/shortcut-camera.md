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
- A new shortcut type that moves a car off the main centreline (a second curve, a lane remap, an `x`
  re-zero) adds its path to `roadLookAhead` through the same odometer function the simulation drives
  (`advanceTokyoCar`), and its case to `tests/shortcut-camera.test.js`. A corridor that keeps the main
  road's coordinates (classic `type: 'shortcut'` sections, Frostbite's eased Rift span) needs neither.
- Guard: `tests/shortcut-camera.test.js` (look-at within 0.6 m of the car's own future position through
  both Tokyo branches and 80 m past the rejoin, no jump between steps, main road unchanged; the old
  expression is shown 6 m or more off). Confirm on real WebGL frames before, on and after the branch in
  chase and first person, landscape and portrait.
