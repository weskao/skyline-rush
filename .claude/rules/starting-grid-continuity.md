---
paths:
  - "src/world.js"
  - "src/cinematic-shots.ts"
  - "src/race-prelude.ts"
  - "src/classic-road-render.ts"
  - "src/grid-road-approach.ts"
  - "src/world-tour-scene.js"
  - "src/world-tour-scenery.js"
  - "src/tokyo-streets.ts"
  - "src/tokyo-lane-paint.ts"
  - "src/sky-scene.js"
  - "src/circuit-scene.ts"
  - "src/*race-scene.ts"
  - "src/courses/dune-tempest-chunk.ts"
  - "src/courses/skyfall-world*.ts"
  - "tests/track-grid-*.test.js"
---

# The course continues behind the starting grid

- Applies to every map. The first playable frame, the whole pre-race film (including shots that look
  back across the grid), and the skipped-film/Reduced Motion countdown must show the native course
  under and around every starting car. The timing origin is not a visible edge: no abrupt pavement
  cutoff, exposed flat fallback plane, missing terrain, or cars standing over a void.
- Extend only what is absent. A point-to-point course can reuse its own road, markings, shoulders,
  deck support and nearby scenery behind the grid without changing the route, grid order, lap
  distance, timing, collision or camera. A loop already has a preceding segment; verify the seam
  rather than adding a straight duplicate. Preserve intentional sky, cloud, water and open air.
- Reuse existing scene batches and materials when possible. Do not hide an edge by moving the
  camera, lowering quality, spreading a generic floor, or adding a new loading delay.
- Check the first visible grid, backward-looking film shots and countdown at desktop and phone
  orientations, with Normal and Reduced Motion. Use actual game frames and same-camera before/after
  images for visible changes. Cover the rear grid row and confirm tires, lane markings, native
  surroundings and the unchanged start/collision rules. See also [finish continuity](road-runout.md).
