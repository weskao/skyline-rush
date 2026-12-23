# Canyon Skyway scenery kit

Rebuild from the repository root:

```sh
blender --background --python-exit-code 1 --python assets-src/track-atlas-canyon/build.py
```

Blender generates the editable master beside this README and the runtime GLB under `public/models/track-atlas-canyon/`. The master displays the meshes side by side; the GLB exports each mesh at its own identity origin. The meshes are standalone roadside dressing, not replacements for the road, jump, landing or existing colliders. The model's visible face looks toward +Z in glTF.

| Node | Atlas panel | Triangles | Bounds X × Y × Z (m) |
| --- | --- | ---: | --- |
| `station_0` | Red sandstone, talus and Jersey barriers | 2,440 | 15.26 × 7.18 × 6.88 |
| `station_1` | Fractured bridge deck remnant, girders, bearing and pier | 348 | 11.73 × 5.43 × 3.76 |
| `station_2` | Hairpin chevron sign, barrier ends and drain grate | 1,008 | 11.84 × 2.39 × 2.74 |
| `station_3` | Stratified mesa columns and talus | 1,980 | 14.70 × 9.48 × 6.63 |

Each node is one opaque vertex-colored primitive. The four nodes share one untextured PBR material. `mesh_tools.py` is also used by the Aurora Pass kit.

## All-route guardrail ends and curb grates

`canyon-runtime-hairpin-shoulder.blend` archives 165 race-placed curb units, including the 39 installed hairpin
modules as linked instances of the exact 68-triangle race geometry. The
recessed grate is above the concrete; it is not a hole in the drivable road.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-hairpin-shoulder.py
```

## Final mesa strata

`canyon-runtime-mesa-sweep.blend` preserves all 132 rock instances across
44 stations, including the finish buffer. Each of the three strata meshes
is linked and editable in Blender. The game still uses the same instanced
scenery rather than downloading this file.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-mesa-sweep.py
```

## Escarpment replacement
`canyon-runtime-escarpment.blend` contains 272 linked world placements of the
80-triangle sandstone mesh used in the finite route. The renderer streams
one visible batch, keeping the same six sampled draw counts as the old cones;
high quality adds 2,800 triangles. No new runtime download or collider is needed.
The 35 eastern entry placements at 0.450–3.000 km now taper down and outward
to preserve the gorge view. The inland, broken-bridge and final-mesa
placements, shared mesh, and placement counts are unchanged. Both the
individual archive and the complete layout use the same revised transforms.
From 4.125 to 5.250 km, 30 of the same stones are stretched along the road
(Medium and High): 16 join into one inland wall and 14 into a low valley-side
terrace that rises into the hairpin bank. Low keeps the stock stones.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-escarpment.py
```

## Fallen rock at the landing walls
`canyon-runtime-scree.blend` holds the 120 blocks lying between the kerb and the
two walls from 4.142 to 5.100 km (`src/canyon-scree.ts`). They share one
44-triangle mesh on the wall's own material. High draws all 120, Medium the
first 60, Low none.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-scree.py
```

## Entry road cut
`canyon-runtime-entry-cut.blend` records the 171 linked rock placements at 57
stations. The inland slope is closer to the road and its toes are buried;
the far side stays low. In two inland cut windows (0.480–1.380 km and
1.740–2.700 km) adjacent templates are stretched longitudinally to read as
one weathered rock cut. Three gameplay batches and triangle counts are unchanged.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-entry-cut.py
```

## Hairpin runoff outlets
`canyon-runtime-runoff.blend` records 20 linked downhill channels just beyond
the outside curb. They share a 46-triangle profile, a single draw during
Medium/High-quality approaches, and no additional collision. Low omits them.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-runoff.py
```

## Outer finish shelf
`canyon-runtime-finish-shelf.blend` exports the 1,780-triangle sandstone
surface below the right curb to 10.220 km. The stream adds one opaque batch
only near the finish approach and keeps all vertices more than 13 m from
the racing centreline.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-finish-shelf.py
```

## Editable route layout

Open `canyon-route-layout.blend` for a standalone, world-positioned review of
the 10 km road, 160 m bridge opening, 500 m air-deck footprint, and finish
buffer. The seven authored scenery archives retain their real game transforms:
763 placements reuse 12 editable mesh datablocks without external links.
Choose **Layout overview** or **Bridge gap inspection** to compare elevations
and placements. This is not a replacement for the existing runtime GLB,
procedural terrain, environmental effects, traffic, or collision. The file is
not a browser download. Rebuild the inputs above before refreshing the layout.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/build-canyon-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-canyon/verify-canyon-layout.py
```
