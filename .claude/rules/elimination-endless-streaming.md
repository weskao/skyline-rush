---
paths:
  - "src/endless-highway.ts"
  - "src/game.js"
  - "src/world.js"
  - "src/course-race-step.ts"
  - "src/elimination.ts"
  - "tests/elimination*.test.js"
  - "tests/elimination*.spec.js"
---

# Authored Endless opening and streamed Elimination

- Both modes use one chunk encounter generator. Elimination keeps the original generated road from the start. Endless alone borrows safe authored opening cues and static World Tour scenery; leave gaps and alternative flight lines out of the highway. Graph openings keep the first ground edge and continue along a tangent-aligned, unbounded road without a camera or origin reset.
- Only `endless` finishes after `ENDLESS_COLLISIONS`; `elimination` finishes on the scheduled last-driver knockout, never at `track.length` or a collision threshold.
- Do not assign rival `finishTime` or cap player distance/speed in any streaming race. Classic finite sprint, CourseGraph, Circuit, and Daily finish paths remain unchanged.
- Guard the authored opening, continuous join and unchanged Elimination generator in `tests/endless-authored-opening.test.js`.
- Regression: all sixteen current track ids, one synthetic short future track, and a browser run beyond the old finish in `tests/elimination-endless-all-tracks.test.js` and `tests/elimination-endless-browser.spec.js`.
- Actual WebGL road continuity and controls on phones remain a separate acceptance gate from deterministic tests.
