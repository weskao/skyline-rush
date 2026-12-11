# Tokyo back-street homes kit: asset brief (Phase 0)

```text
ASSET      AR_TokyoHomes (GLB id `tokyo-homes`)
CATEGORY   architecture, modular kit: four house species (each with a `_medium` node), three lane-edge walls,
           three garden plants, one alley lane strip
VIEWS      street-details/residential-alley.png: eye-level perspective down a dusk lane, about 1.6 m eye height,
             ~35 mm, houses fill ~70% of the frame height, ground line at ~85% down. Concept: silhouette and detail only.
           neighborhood-aerial.png: high oblique (~45 deg elevation, long lens), rows of 2-storey tile roofs and
             alleys between them. Concept: roof rhythm, lot spacing, roof colour mix.
           neighborhood-scramble-crossing.png: street-level crossing with the low-rise back streets beyond. Mood only.
           No orthographic sheet: every dimension comes from the scale cues below, none from pixel measurement.
SCALE      door 2.0 m (lattice entrance), storey 2.8-3.0 m, block wall 1.4-1.6 m (6-7 courses of 0.2 m block),
           lane 3.2 m (two people and a bicycle in the reference). Used: kominka 7.4 x 7.6 x 7.0 m, flat 6.8 x 7.2 x 6.4 m,
           shed 6.4 x 6.8 x 5.8 m (gable on the lane), apartment 9.6 x 6.6 x 7.8 m (2 storeys + roof),
           walls 6 m long, lane 3.2 x 12 m.
PROPORTIONS storey height / house width ~ 0.4; eave overhang ~ 0.6 m (1/12 of width); roof pitch ~ 25-30 deg;
           ground-floor glazing band 1.0-2.0 m; block wall height / storey ~ 0.5; lattice slat pitch ~ 0.1 m;
           balcony depth 0.9 m at 3.2 m; gutter 0.12 m below eave line; garden tree 3.0-3.6 m (just over the wall);
           lane width / house width ~ 0.45.
PARTS      house: plinth, walls, roof (gable or hip, separate tile and ridge colours), eaves, gutters + downpipe,
           sliding entrance + lattice (koshi) slats, sash windows, balcony (apartment), external stair (apartment).
           All rigid, joined per node (one mesh per variant), origin at ground centre, front facing -Y (the lane).
           Walls: block with vent blocks and cap, board fence on a block base, gate with posts and roof.
           Plants: pine (cloud pads), maple (lozenge clumps), hedge. Lane: asphalt strip with U-gutter lids.
SILHOUETTE tile roofs with deep eaves and a dark ridge; low block walls at the lane edge; warm lit shoji
           behind lattice at dusk; tree crowns just over the walls; narrow lanes between rows.
MATERIALS  Shared Tokyo kit palette (assets-src/tokyo-afterdark/kit_geometry.py, read only): "Street structure"
           (vertex colours: smoked grey ibushi tile 3a4250, plaster c9c0ab, timber 4a3a2e, aluminium sash 8f9598,
           block 8a877e) and "Amber fixtures" (lit windows and entrance lamps, dimmed by tokyoLampGain by day).
           No texture, no new shader program.
ARTICULATION none (static kit pieces)
INFERRED   backs and gable ends of every house (not shown in any reference; mirrored front massing with smaller
           windows); house depths (aerial roofs suggest ~7 m); roof pitch (read from the aerial only roughly);
           garden plant species. AC units, potted plants, poles and wires are other agents' species (D and C):
           shown as plain proxies in review renders only, never in the GLB.
TARGET     Three.js r186 GLB (meshopt), Medium and above through the Tokyo detailed look; budget 6,000 triangles,
           120 kB; game camera chase at ~3 m height, 60 deg FOV; a house 30-50 m off the road reads 60-140 px tall
           on a 900 px viewport.
```

Reused, not duplicated: the gable roof follows the pattern of the kit's street-front houses
(`assets-src/tokyo-afterdark/neighborhood.py`, inline code there, re-implemented as `gable_roof` in `homes.py`
because the kit file is another agent's and offers no importable builder). The street-front houses stay in the
main kit; these homes stand behind them.

## Japanese detached house scan

- Source and credit: Tripo AI output supplied by the Skyline Rush project in `97679481`.
  `docs/designs/3d-pipeline/track-profiles/tokyo/jp_house.blend` is the unmodified Blender import
  of `jp_house.glb`. Their Git LFS SHA-256 IDs are
  `b49e8072cc13d7ece6446372c8f55307ec5c68cc408e5effd56264aa76458ed1` and
  `ac1f3972957c27c81255fffea997b572b42f02e40311549daab232d2aaef2866`, respectively.
- Licensing: [Tripo Terms, sections 5.2 and 5.3](https://www.tripo3d.ai/terms) govern the supplied
  output. The repository does not record the generation plan, input rights or creation-time terms.
  Keep the Tripo AI credit and verify those source records before a public release.
- Derived master: `assets-src/tokyo-homes/tokyo-homes.blend`. Rebuild it with `build.py`,
  which appends the packed source, then run export, optimize (KTX-Software 4.4.2) and check/promote
  using the commands in `src/tokyo-homes-manifest.ts`. Refresh the GLB byte count, output hash
  and source hashes there after promotion. The extraction and bake script `japanese.py` SHA-256 is
  `d9da2ff295d1db69aee9cf1f683f26f0b328c212dbce54548fa57e65de1784c6`.
- The source combines two exterior studies, a cutaway and a perimeter-wall detail. The build
  extracts the front exterior and fits its perimeter to an 8.8 × 7.8 m lot with a 5.03 m roof height.
  High and Ultra use a 2,200-triangle mesh. Medium uses 796 triangles registered to the same envelope.
  Both share the scan's base colour rebaked onto the voxel-remeshed surface at 512 px and exported as sRGB KTX2.
  Matte plaster and ceramic tile use scalar roughness.
  Low uses the existing procedural residential pools.
- Three clear parcels at 1.380, 1.994 and 2.064 km face the road. The planner checks the exported
  footprint against the existing lanes, walls, gardens and street scenery before placing each house.

### Tokyo driving render cost

LOCAL-CHROME on an Apple M4 Pro with ANGLE Metal. Baseline `97679481` versus this integration
(`3317971d` Tokyo homes GLB SHA-256 prefix). Three alternating baseline/candidate runs per viewport,
fresh pages, seed 12345, 60 warm-up steps and 180 measured steps. Adapted the fixed-step thermal fixture
to drive from 1,878 to 1,967 m with the default chase camera, a pinned 28 m/s approach speed and
identical input on both sides. Chrome presented 30 fps for all runs.

| View and tier | Draws at 1,967 m | Triangles at 1,967 m | CPU submit p50 / p95, ms |
| --- | ---: | ---: | ---: |
| 1440 × 900 @1× High | 476 → 477 | 294,625 → 299,025 | 3.4 / 3.9 → 3.4 / 4.1 |
| 390 × 844 @2× Medium | 317 → 318 | 160,788 → 162,380 | 2.8 / 3.5 → 2.6 / 3.3 |
| 844 × 390 @2× Ultra | 478 → 479 | 299,765 → 304,165 | 3.8 / 4.5 → 3.2 / 3.9 |

Frame intervals held at 33.3 ms p50 and 33.4 ms p95 across the six runs per view.
Each view adds one texture and one shader program. GPU queries yielded a median of five samples per run
with high timing variance. The measurements do not establish a GPU-time trend or physical-phone thermal performance.
