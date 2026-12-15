---
paths:
  - "src/route-map.ts"
  - "src/nearby-route-map.ts"
  - "src/navigation-frame.ts"
  - "src/navigation-road-progress.ts"
  - "src/course-route-map.ts"
  - "src/course-minimap.ts"
  - "src/track-paths.ts"
  - "src/sky-track.ts"
  - "src/race-tracks.ts"
  - "src/course-race.ts"
  - "src/courses/*-race.ts"
  - "tests/*route-map*"
  - "tests/*minimap*"
---

# Route minimap: every gap in the road is visible

Owner request (2026-11-19): where the road surface is missing and the car must jump, the minimap
must show it. Before this, a gap was drawn as a solid road line, so the map hid the fall.

- **One source:** gap spans come from the data the physics drops the car with: classic
  `type: 'gap'` sections in `src/race-tracks.ts` (Sky Spiral's are built from `SKY_JUMPS`) and
  each course runtime's `spec.noRoad` (graph metres per edge). Never a hand-written map table.
- **Mechanism:** `routeGapPaths(trackId)` in `src/route-map.ts` builds the geometry once per
  track (cached). In the full live map, `route-gap-cut` subtracts the true span from the
  road and travelled trail with a luminance mask, revealing the translucent map surface.
  Standalone previews still use their solid map-background stroke. `route-gap-dots` (the
  orange dotted jump) and `route-gap-caps` (orange bars at takeoff and landing) remain above
  the road and below every driver. Nothing is added to `updateDrivers`.
- **Style choice:** a break with end caps, the map convention for a missing bridge span. The
  plain dash is already taken on this map (`route-flight-line` = optional flight branch,
  `route-spiral-upper` = Sky Spiral overpass), so a dash alone would read as a branch. The caps
  keep a short gap readable: Canyon's 60 m gap is about 1.6 map units, under 1 px on the
  smallest phone map, so there the two caps read as one orange crossbar.
- Strokes are `vector-effect: non-scaling-stroke` px widths in inline styles, like
  `route-elevation-cue`. Only standalone previews use the theme's `--map-bg` for the cut.
- **Modes:** Only Endless clears sections (`prepareEndless`), so streaming maps draw no gap marks.
  Elimination uses the same authored gap geometry as Classic. Measured courses (Monsoon, Volcanic, Stormline, Frostbite) have no
  `noRoad`; their flight branches stay dashed `route-flight-line` edges. A new gap is marked
  only once the physics drops the car there.
- A new track or course with a gap needs no map code: if its gap is in `sections` or
  `noRoad`, the minimap marks it.
- **Guard:** `tests/minimap-gap-marks.test.js` asserts the inventory (Canyon 1, Sky Spiral 3,
  Dune 1, Skyfall 3), the exact start/end of every mark on the drawn route, no marks on
  gapless tracks or streaming maps, layer order, and one cached geometry per track. Browser:
  `tests/minimap-gap-marks-browser.spec.js`.

- Live minimap sizing is independent of route geometry: adaptive width/height and shared toolbar clearance, segmented scene-pane caps, a caption in normal flow, and smaller rival markers. Mobile color contrast may darken each map theme, and the gap cut must reveal the actual surface without adding an opaque band. Enlarged player art/halo must not clip at route extrema. Pause uses the same map preview as Home and the chooser; an unbounded streaming map is labelled as the current section, never a finite full course.

- Live view scope is separate from size and widget visibility: full course on mouse/desktop, nearby roads on coarse-pointer touch devices by default; explicit user choice persists, HUD reset restores the device default. Nearby scope is a forward-up, uniform metre-scale navigation view with the player fixed below centre, not a crop of the schematic. Derive cached path strings from the same physics track/graph/gap definitions. Reuse live markers, clip at the viewport, draw only the active mode, and never rebuild finite route geometry per frame; streaming refreshes only at 100 m sector boundaries. Home, chooser and pause previews stay full on finite courses. Streaming cannot show a finite full course.

- Nearby travelled road uses the same accent colour as full scope (including touch contrast). Reuse the cached solid-road samples for the orange overlay, update only on a sample boundary (at most 16 m spacing), never bridge a gap or paint an unchosen graph edge; preserve dashed flight/upper/gap cues. Streaming uses the same bounded window, circuit progress resets each lap as in full scope.
