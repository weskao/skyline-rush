# Task 8e — Tokyo Afterdark · 東京夜行

Part of the [shared track-look plan](task-8-track-look-shared-plan.md). The 3D course is in local review on `feature/tokyo-afterdark-3d`.

The [Japanese neighborhood revision plan](task-8e-tokyo-neighborhood-revision.md) records the new art and route proposal for implementation after review. The sections below document the existing playable course.

## Route and visual brief

The course retains its 10 km sprint. The open-air crossing is at 0.712 km. A pair of reverse bends runs from 3.12 to 3.64 km and a 180° construction return from 3.73 to 4.59 km. Tokyo Tower stands in the outer plaza at 4.02 km (40.2%), 130 m left of the driving line, after the S-bend approach. The showcase looks toward it from 3.58 km. The active rail underpass is straight and level at 4.88–5.30 km. The final boulevard visibly continues through the finish.

- [Neighborhood concepts and prompts](../track-profiles/tokyo/neighborhood-references.md) guide the shape and palette. The [Blender scene gallery](../track-profiles/tokyo/concept-references.md) shows the current crossing, construction, rail, tower and both shortcuts at the positions used in the game.
- [Asset brief, materials and record keys](../../../../assets-src/tokyo-afterdark/asset-brief.md).
- [Route plan](../track-profiles/tokyo/06-route-plan.svg), [full-course elevation](../track-profiles/tokyo/07-longitudinal-profile.svg), [shortcut profiles](../track-profiles/tokyo/09-shortcut-details.svg), [construction and tower approach](../track-profiles/tokyo/10-construction-tower.svg), [crossing markings](../track-profiles/tokyo/11-scramble-crossing.svg) and [rail cross-section](../track-profiles/tokyo/08-cross-section.svg).
- The street frames use a blue-hour sky, warm shopfronts, amber construction and rail lights, and orange-red tower steel. The Blender master contains the same route-registered sidewalks and utility wires. Tokyo’s default preset rains.
- The redesigned driving line uses `tokyo@7` for finite racing, road layout 4 and mixed Tokyo cup layout 11. The Firestore rules allow the new best key and retain historical keys. The Firebase emulator passed all five rule tests. Production rules deployment requires a release decision.

## Blender delivery and game integration

| File | Purpose |
| --- | --- |
| `assets-src/tokyo-afterdark/tokyo-route-blockout.blend` | Editable road and district massing from the shipped frame, with five review cameras |
| `assets-src/tokyo-afterdark/tokyo-night-scene.blend` | Assembled night scene with the Blender kit, main road, both shortcuts, shared sidewalks and cables, and driver-height cameras on A and B |
| `assets-src/tokyo-afterdark/tokyo-afterdark.blend` | Exportable mesh and material master |
| `public/models/tokyo-afterdark/tokyo-afterdark.glb` | Meshopt kit, 292,780 bytes, 17,654 triangles and 72 mesh primitives across quality variants |
| `assets-src/tokyo-station-street/` | Editable station stair canopy, lantern kiosk, wayfinding pylon and driver-height preview from the independent Codex thread |

The city, rail, tower and construction pieces are original Skyline Rush geometry. The wet road reuses the existing CC0 `neon-asphalt` texture set with stable world-distance UVs. Medium streams simplified storefronts, residential roofs and commuter cars. High adds roof and façade details, wooden window grilles, pedestrian railings, a denser verge, rail trim, overhead cables and the wet light reflection pass. Ultra samples an additional repeat of the road normal map for close asphalt grain. Low and a failed GLB load keep the procedural course. The tower’s far model preserves the same bounds. The rail span clears the 24 m deck and follows the game’s 4 m car-height constraint. The moving commuter stays above the road. Roadside train obstacles use two cars on a retaining deck within their original bounds. Roadside flyovers retain their original bounds.

Rebuild the route study with Blender and a Node version supported by the project.

```sh
blender --background --factory-startup --python assets-src/tokyo-afterdark/blockout.py -- --render
blender --background --factory-startup --python assets-src/tokyo-afterdark/build.py
blender --background --factory-startup --python assets-src/tokyo-afterdark/render.py
```

Export, optimize and check with the shared [model pipeline](task-3-glb-pipeline-mvp.md). The build, exporter and manifest paths appear in [model-manifest-tokyo.ts](../../../../src/model-manifest-tokyo.ts). Local reviews go under `.artifacts/tokyo-afterdark/`.

## Acceptance record

- [x] Four new concept images and source prompts saved before modelling.
- [x] Route and record-key tests observed failing first, then passing. Checked exact road and car frames on the five World Tour routes and finish run-out.
- [x] Measured clay and finished-night reviews built in Blender 5.2.3 LTS. Reviewed the crossing, construction, rail and tower. The Blender application opened the assembled scene using the crossing camera.
- [x] Shared GLB checker passed. Tests cover the instance capacity, rail clearance, tower bounds and the track download pack.
- [x] Two copies of the station street set are placed outside the shoulders. The RED test first caught the missing GLB nodes and then the original sign stack crowding the station sidewalk. The updated course passed tests for both cases.
- [x] Medium uses separate Blender meshes for four facades and the construction barrier. Authored triangles in the starting window dropped from 80,344 to 7,488. The production 1440×900 Medium test measured 60,937 scenery triangles and 507 draws, inside the existing limits of 67,374 and 722. All four Tokyo production viewport cases passed. The unit test also verifies the commuter train is retired on leaving the rail district.
- [x] Focused WebGL validation passed nine tests. Desktop shots include each district and the finish. Touch-emulated portrait and landscape shots cover the plaza, rail and tower. The browser also exercised both home preview orientations, six Tokyo camera angles and failed-kit fallback.
- [x] The move to 4.02 km passed 23 focused unit tests and 16 Chromium cases. The updated Blender scene opened at the tower camera and the render shows the S-bend approach. Desktop Chrome captured the tower near 3.67 km during a full 10 km High-detail production race with no browser errors. Both emulated phone orientations retained a view of the detailed tower.
- [x] Chrome touch emulation completed 10 km at 390×844 and 844×390. Both orientations saved a personal best under `tokyo@6`, dismissed the earned-reward dialog and restarted from the results screen.
- [ ] Final whole-worktree `make verify` and exact-SHA CI. The first full CI run reported a High capture failure after the preview probe returned. Forced SwiftShader locally also reached the 180 s timeout during fixed-pose capture. The fixture preserves all motion ticks and draws the final capture frame. The preview reports the attached kit and road tier from its own frame. The High case now passed in 1.9 minutes on forced SwiftShader with the main suite's CI raster scale. The long-running race sweep continues to draw every frame.
- [ ] Physical phone verification and GPU frame time. Desktop Chrome verified keyboard and emulated touch input in the production race. iPhone 17 Simulator Safari loaded the detailed home preview on Medium.
