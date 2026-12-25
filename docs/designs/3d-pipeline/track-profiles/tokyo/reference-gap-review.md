# Tokyo Afterdark: reference gap review (2026-12-05)

Every reference image of the course compared with a real WebGL still of the game (High, 1280x720, Chrome, pinned
pose, `scripts/capture-tokyo-relief.mjs`). Stills are in `scene-review/relief-pass/`; the `gap-before-*` set was taken
at `c1b1c3c5` before any fix of this review. Gaps are ranked by how visible they are to a player at race speed.

Reference images are in this folder unless a path is given. Concept images (`neighborhood-*.png`, `detail-*.png`) are
AI-generated mood targets, not measured drawings: a gap against them is a difference of look, never of route.

## Gaps

| # | Gap | Reference | Game still (before) | Verdict | Status |
| --- | --- | --- | --- | --- | --- |
| G1 | Lit frontages, lamps and parapet lights throw no warm light on the pavement or deck: the ground under a lit shop is as dark as open road | `scene-review/crossing.webp`, `scene-review/shortcut-a.webp`, `scene-review/station.webp`, `scene-review/shortcut-b-deck.webp`, `detail-shortcut-b-viaduct.webp` | `gap-before-700`, `gap-before-corner-690`, `gap-before-A2400`, `gap-before-B7750`, `gap-before-station-4790` | Differs on every lit section; the widest gap of the course | Partly fixed: `src/tokyo-light-spill.ts` adds warm pools on the main-road pavement in front of lit frontages (after: `spill-after-corner-690`, `spill-after-700`, `gap-after-700`). Shortcut B: every parapet lamp now throws a warm streak on the wet deck and reads as lit (`src/tokyo-b-pavement-pool.ts`; before and after: `evidence/shortcut-b-lamps/`). Open: the station frontage shows no change (`spill-after-station-4790`) |
| G2 | Roadside filler blocks from 0 to 3,120 m read as flat-roofed boxes with one square window grid; the left side from 2,800 to 3,120 m is open ground | `neighborhood-scramble-crossing.webp`, `neighborhood-aerial.webp`, `scene-review/crossing-corner.webp` | `gap-before-300`, `gap-before-2800` | Differs along the first third of the lap | Partly fixed: three building types with roofs, canopies, balconies and lit shopfronts (`src/tokyo-roadside-facade.ts`; after: `blocks-after-300`, `blocks-after-blocks-320`, `gap-after-300`). Open: the left side from 2,800 to 3,120 m is unchanged (`gap-after-2800`); every free bay is inside the tested clearance of a street tree or kit house (`tests/tokyo-roadside.test.js`), so filling it means moving kit pieces or relaxing that guard: owner decision |
| G3 | The tower plaza is a flat dark-green plain; the references show a paved, terraced plaza with low lights around the tower foot | `scene-review/tower.webp`, `neighborhood-rail-and-tower.webp`, `neighborhood-aerial.webp` | `gap-before-3800`, `gap-before-tower-3950` | Differs for the 700 m the tower is in view | Fixed on High: granite paving, three terraced planter rows, step lights and bollards from 3,872 to 4,168 m (`src/tokyo-plaza.ts`; before: `plaza-before-plaza-air`; after: `plaza-after-plaza-air`, `plaza-after-tower-3950`, `gap-after-3800`). Medium keeps the plain ground (its budget was not measured). Cost: the three plaza chunks now draw the lit-windows mesh, +1 draw call each on High |
| G4 | Street trees and planters are far sparser than in the concept images | `neighborhood-aerial.webp`, `neighborhood-scramble-crossing.webp` | `gap-before-300`, `gap-before-1000`, `gap-before-5600` | Differs | Open: trees are kit instances and the High streamed kit triangle cap is frozen (`tests/tokyo-kit.test.js`). More trees is a budget decision for the owner |
| G5 | Near 2,000 m the roadside viaduct shows a blank grey wall on the right, and its 340 m stub ends at the kerb | `neighborhood-construction-s-u.webp`, `detail-shortcut-b-viaduct.webp` | `gap-before-2000` | Differs | Open, owner decision already recorded in `TODO.md` (span the road, run parallel, or remove); deck code belongs to the rail and deck session |
| G6 | Train model and rail deck detail (window bands, bogies, catenary, deck parapet) | `scene-review/rail.webp`, `scene-review/train.webp`, left half of `neighborhood-rail-and-tower.webp` | `gap-before-4870`, `gap-before-5000`, `gap-before-deck-4900` | Differs | Owned by the sibling session working on train continuity, deck and train detail; not touched here. The train model itself needs kit bytes (306,008 of 315,000 used): owner decision |
| G7 | Yellow tactile paving strips and drain grates on pavements; overhead utility wires between poles | `neighborhood-aerial.webp`, `detail-shortcut-b-viaduct.webp` | `gap-before-A2100`, `gap-before-B7500` | Differs, small at race speed | Open: lowest visibility; not started in this review |

Evidence for the fixes (integrated result, LOCAL-NODE and LOCAL-CHROME): `pnpm test` 4,262 passed, 0 failed, 4
skipped; module-size, typecheck and build passed; the shader warm-up, rail deck and look-quality specs 18 passed; the
World Tour mid-race spec 12 passed. Cost is counted from the geometry index only (spill +83 triangles per 120 m chunk
on average, 280 at most; blocks 2,100 to 1,646 triangles at 240 to 360 m; plaza left mesh 330 to 1,232 triangles at
3,960 to 4,080 m). No material, shader program or kit change. GPU time, frame pacing and a physical phone were not
measured.

## Matches (no gap found)

| Area | Reference | Game still | Verdict |
| --- | --- | --- | --- |
| Scramble crossing layout, zebra bands, signals, guard rails | `scene-review/crossing.webp`, `neighborhood-scramble-crossing.webp` | `gap-before-700`, `gap-before-crossing-660` | Matches in layout and furniture (light spill aside, G1) |
| Shortcut A residential lane: walls, houses, lane width | `scene-review/shortcut-a.webp` | `gap-before-A2100`, `gap-before-A2400` | Matches closely |
| Shortcut B deck: parapets, rails, houses below | `scene-review/shortcut-b.webp`, `scene-review/shortcut-b-deck.webp` | `gap-before-B7500`, `gap-before-B7750` | Matches (light pools aside, G1) |
| Tower silhouette and lighting | `scene-review/tower.webp` | `gap-before-tower-3950` | Matches (plaza aside, G3) |
| Construction site, crane, barriers | `scene-review/construction.webp`, `detail-construction-grade.webp` | `gap-before-worksite-4100` | Matches |
| Station furniture: canopy, kiosk, pylon, bike rack, guards | `scene-review/station.webp` | `gap-before-station-4790`, `gap-before-4870` | Matches |
| Technical drawings `06` to `11` (`.svg`) and the chooser images | generated from game coordinates (`concept-references.md`) | not re-measured | Not a look reference; not compared |

## Still open in the plans

Collected from `docs/designs/3d-pipeline/phases/task-8e-tokyo-afterdark.md`,
`docs/designs/3d-pipeline/phases/task-8e-tokyo-neighborhood-revision.md` and the Tokyo block of `TODO.md`:

- Final `make verify` and the exact-commit `quality-gate` for the whole Tokyo task.
- Physical phone acceptance: GPU frame time, memory, both orientations, 10 km runs.
- Neighbourhood revision checks not yet ticked: route integration, shortcut and charge checks, minimap modes, the
  Blender / GLB budget check.
- Full `pnpm run test:browser` and the performance browser gate (owned by the performance session).
- The 340 m roadside viaduct stub (G5) and the train model refinement (G6): owner decisions.
