---
paths:
  - "src/*lane*"
  - "src/*road-mark*"
  - "src/*arrow*"
  - "src/*-road*.ts"
  - "src/tokyo-streets.ts"
  - "src/tokyo-shortcut*.ts"
  - "src/courses/**"
  - "src/race-tracks.ts"
  - "src/track-paths.ts"
  - "src/world-tour-scene.js"
  - "src/sky-scene.js"
  - "tests/*road-marking*"
  - "tests/*arrow*"
  - "tests/*lane*"
  - "tests/track-atlas-*paint*"
  - "docs/designs/3d-pipeline/track-profiles/**"
---

# Road direction arrows and lane markings (all maps)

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
