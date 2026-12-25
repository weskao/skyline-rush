# Tokyo back-street homes kit: asset brief (Phase 0)

```text
ASSET      AR_TokyoHomes (GLB id `tokyo-homes`)
CATEGORY   architecture, modular kit: four house species (each with a `_medium` node), three lane-edge walls,
           three garden plants, one alley lane strip
VIEWS      street-details/residential-alley.webp: eye-level perspective down a dusk lane, about 1.6 m eye height,
             ~35 mm, houses fill ~70% of the frame height, ground line at ~85% down. Concept: silhouette and detail only.
           neighborhood-aerial.webp: high oblique (~45 deg elevation, long lens), rows of 2-storey tile roofs and
             alleys between them. Concept: roof rhythm, lot spacing, roof colour mix.
           neighborhood-scramble-crossing.webp: street-level crossing with the low-rise back streets beyond. Mood only.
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
- Editable masters (metres, Z up, front toward −Y, origin at the lot centre on the ground), built by
  `jp_masters.py` from the packed reference `.blend`:
  - `jp-house.blend`: collections `roof`, `body`, `base`, `details`, `garden`, one object each
    (`jp_house_roof` 18, `jp_house_body` 16, `jp_house_base` 12, `jp_house_details` 50, `jp_garden` 899
    triangles), sharing one 512 px colour atlas ("Japanese house plaster and tile") baked from the scan.
  - `jp-perimeter.blend`: `jp_wall` (2 m run, stretched along X), `jp_wall_corner`, `jp_pillar`, `jp_gate`,
    10 triangles each, pivots at the bottom centre, on a 512 px atlas ("Japanese perimeter wall").
  - Every object hides, moves and recombines on its own; `japanese.py` appends them into the homes kit
    (`build.py`): `home_japanese` = all four house parts (96 triangles), `home_japanese_medium` = roof, body
    and base (46), plus the four perimeter modules unchanged.
  - SHA-256: `jp_masters.py` `17224806530e65ee6f1ec117299fc90d0b1ce6cb6987aa5996a5e70c26ef08b0`,
    `japanese.py` `eaf274a8d39e961394b5e3b5a727b60964d268d2009a026a62dde472d9b65877`,
    `jp-house.blend` `790711d2d4361de37e9da81a079e0fdb1852815ec77f8549e637455c3d9841c5`,
    `jp-perimeter.blend` `76ca8da4c64c30016ec01db0347de88f358f7cec7bceee2a3cf1159983fbd606`.
    The kit master, build script and GLB hashes are pinned in `src/tokyo-homes-manifest.ts`, whose
    `provenance.commands` is the full rebuild (KTX-Software 4.4.2 for the optimize step).
- Inferred or retopologized, not read off the scan:
  - House volumes are clean boxes and hip frusta fitted to measured planes (scan scale 22 m per unit):
    ground storey, upper storey, skirt roof and hip roof. The back-right notch of the ground storey is filled,
    and the hip roof ridge is approximated as a straight ridge.
  - The eave gutters, the entrance step and the plinth are inferred; the lot pad is one flat quad, because the
    scan's ground is tilted, holed and hidden under the house.
  - The scan's right perimeter wall stands 1 cm off the house's right face, so it is cut out before the bake.
    A faint block pattern remains on one rear side face that the road never sees.
  - Perimeter: the scan shows only the wall's road face, the gate's front and the pillars' fronts. The wall's
    back and ends, the corner block (the scan's corners are skewed and hedged), the pillar sides and back, and
    the gate's back and edges are inferred. The skewed scan walls are replaced by straight boxes.
  - `jp_garden` is kept in the master only. Its scanned leaves start 0.33 m above the lot with no trunks, and
    read as floating shards, and the kit already has garden species (`prop-reuse.md`). The parcels plant those.
- Parcels (`src/tokyo-jp-parcels.ts`), placed whole or not at all against the lanes, roadside blocks, street
  scenery and both shortcuts, and only where no building stands between the outer lane and the front
  alongside and on the 35 m approach (`tokyoParcelSightline`; walled sites at 1.380 and 1.920 km stood behind kit houses),
  and never inside the pavement edge, 21.9 m from the centreline (the 7.640 km site stood on the pavement):
  - 4.050 km left: walled and gated, 3 m front yard with two pines, the lot turned 40° toward oncoming traffic so
    the gate and front wall face the approach (edge-on, a road-facing gate was 3–5 px wide on phones);
  - 2.000 km left: open, no wall, with a maple and a hedge in the yard;
  - 2.074 km left: walled along its front only, flush with the lot.
  Low draws the house and wall boxes from the existing fallback pools (no plants, like the other yards).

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

### Japanese parcels render cost

LOCAL-CHROME, same Mac and ANGLE Metal. Baseline `dd6ff63f` against `00bb7e19` for the walled
approach and `1e7d2ae7` for the open one (Tokyo homes GLB `fc46790a`). The runs were interleaved base/candidate, three per side for each view and approach, each on a
fresh page. Seed 12345, 60 warm-up steps and 180 measured steps, pinned at 28 m/s with identical input on both
sides. The fixed-step thermal fixture was copied, not committed, to start at a given station and tier:
- 3,935 → 4,021 m drives up to the walled parcel (4.050 km) on High and Ultra, and 3,895 → 3,981 m on Medium,
  where portrait still frames it (at 4,021 m it has left the portrait frame and is culled);
- 1,985 → 2,071 m passes the open and the front-walled parcels.

The table gives medians of the three per-run p50s. `scripts/thermal-compare.mjs` accepted each matched pair.

| View and tier | Approach | Draws | Triangles | CPU submit p50, ms |
| --- | --- | ---: | ---: | ---: |
| 1440 × 900 @1× High | walled | 317 → 323 | 330,809 → 331,563 | 2.7 → 2.7 |
| 1440 × 900 @1× High | open | 494 → 494 | 420,156 → 416,216 | 4.2 → 3.4 |
| 390 × 844 @2× Medium | walled | 228 → 234 | 138,218 → 138,922 | 2.4 → 2.3 |
| 390 × 844 @2× Medium | open | 308 → 308 | 223,353 → 222,121 | 2.8 → 2.8 |
| 844 × 390 @2× Ultra | walled | 327 → 333 | 341,903 → 342,657 | 2.8 → 2.7 |
| 844 × 390 @2× Ultra | open | 511 → 511 | 427,064 → 423,124 | 3.4 → 3.4 |

- The walled approach adds 6 draws and about 700 triangles, plus one wall texture. The open approach adds no draws, and its
  triangles fall because the scanned garden no longer ships. Shader programs are unchanged.
- Frame interval held at 16.7 ms p50 (60 fps) in all 42 runs.
- GPU timer queries gave five samples per run, and the per-run medians overlap: on High walled, base was
  8.8–10.4 ms and candidate 9.7–9.9 ms. The data shows no GPU-time trend either way.
- Physical-phone and thermal behaviour were not measured.
