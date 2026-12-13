# Aurora Pass scenery kit

Rebuild from the repository root:

```sh
blender --background --python-exit-code 1 --python assets-src/track-atlas-aurora/build.py
```

Blender generates the editable master beside this README and the runtime GLB under `public/models/track-atlas-aurora/`. The master displays the meshes side by side; the GLB exports each mesh at its own identity origin. Each mesh is standalone roadside dressing. The gallery is an off-road bay; it is not part of the road or a collider. The model's visible face looks toward +Z in glTF.

| Node | Atlas panel | Triangles | Bounds X × Y × Z (m) |
| --- | --- | ---: | --- |
| `station_0` | Ice rim, ice fractures, snowbank and low rail | 1,064 | 12.45 × 1.32 × 4.44 |
| `station_1` | Snow-dusted firs, snowbanks and chevron sign | 3,312 | 12.31 × 9.31 × 5.87 |
| `station_2` | Snow-shed bay, concrete columns and static reflector accents | 684 | 13.95 × 5.26 × 5.97 |
| `station_3` | Snow-saddle rocks, snow layers, rails and reflectors | 660 | 13.60 × 3.59 × 6.24 |

Each node is one opaque vertex-colored primitive. The four nodes share one untextured PBR material. `build.py` imports the common polygon compiler beside the Canyon Skyway assets.

## Lake-facing curb rim

`aurora-runtime-lake-rim.blend` archives the 34 ice/snowbank modules
installed from the start to km 1.990. Each is an editable linked instance
of the same 80-triangle mesh at the race angle and world position. This
is the existing runtime geometry, not a new bundled GLB or renderer load.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-runtime-lake-rim.py
```

## Editable route layout

`aurora-route-layout.blend` combines the measured 10 km race alignment, 500 m
air-deck footprint, the avalanche gallery, native firs, lake-side rim and 167 placements of
the reusable escarpment. The 741 scenery objects share 118 editable meshes and
have no external Blender links. The four atlas stations and two review cameras
support layout and shelter inspection. This file does not ship to browsers; the
game still generates terrain, lighting, weather and LOD at runtime.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-aurora-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/verify-aurora-layout.py
```

## Exact mid-route snowbanks

The lake-facing rim and finish markers stay in their own archives. The
middle route adds 127 selected placements from the runtime curb snow
batch, with open portals and a single shared editable model.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-runtime-snowbanks.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-aurora-layout.py
blender -b assets-src/track-atlas-aurora/aurora-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/verify-runtime-snowbanks.py
```


## Native firs from the shore to the snow shed

The first 34 stations use the inland bank and leave the lake visible on the
right. The next 33 firs sit 24–39 m from the road center on both banks, and
30 S-bend companions follow grounded shoulders between 2.064 and 3.849 km. The archived
97 positions retain 291 linked needle, trunk and snow
parts with three editable meshes. The verifier matches every matrix and
triangle against the game's buffers; the source does not ship in the GLB.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-runtime-fir-bands.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-aurora/build-aurora-layout.py
python assets-src/verify-track-atlas-layouts.py --runtime aurora
```

### Lakeside steel guardrail

`aurora-runtime-lake-rail.blend` contains 69 editable guardrail sections, matching
the finite race renderer’s right-side batch. Each authoring object preserves the
source section’s station interval, vertex colors and tilted lengths. Rebuild
with `blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/build-runtime-lake-rail.py`.
