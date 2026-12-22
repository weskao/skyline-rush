# Taipei atlas detail kit

Original modular scenery authored in Blender against the [course detail atlas](../../docs/designs/3d-pipeline/track-profiles/taipei/detail-atlas/sector-detail-board.webp) and the existing course panels. These are visual pieces, not drivable or collision surfaces. They do not replace terrain, routes or landmarks wholesale.

| GLB node | Detail |
|---|---|
| `station_0` | Brick Presidential Office arcade |
| `station_1` | Historic city gate |
| `station_2` | Temple market lantern stall and safety dividers |
| `station_3` | Riverside lit stone coping |

The editable `.blend` separates the four meshes in one inspection layout. GLB nodes export without transforms; X/Z bounds are centered and the floor is at Y=0. Long modules use local X; the detailed side faces +Z. Solid and lit surfaces share vertex colours without external textures. Lit trim is emissive, not a game light. See the course TODO for placement, QA and pending work.

Rebuild from the repository root with Blender 4.3.2. The final argument is an optional preview path:

```sh
blender -b -t 2 --python assets-src/track-atlas-taipei/build.py -- taipei /tmp/atlas-taipei.png
```

## Editable route layout

`taipei-route-layout.blend` contains the measured 10 km route, the office
and arcade, Cheng’en Gate, the temple, the market stalls and the riverfront
quay. The three landmarks have separate parents at their race stations, so
the complete positioned assembly can be adjusted without losing editability.
There are 816 authored scene placements using 202 meshes. This native review
file has no external links and is not loaded by the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/build-taipei-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/verify-taipei-layout.py
```

### Approach road studs

`taipei-runtime-approach-studs.blend` contains 162 linked placements of the
runtime lane-mark box, using the actual World Tour road frames. They are
decorative and add no asset download or collision geometry.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-approach-studs.py
```

### Palace boulevard palm placements

Thirteen actual opening-boulevard palms use one linked 204-triangle mesh.
The foliage can be edited without changing placement transforms. The game
continues to own the timed dusk lighting and pooled scenery draw.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-boulevard-palms.py
python3 assets-src/verify-track-atlas-layouts.py --runtime taipei
```

### Arcade frontages near Cheng’en Gate and the Presidential Office

`taipei-runtime-heritage-arcades.blend` contains 30 inward-facing sandstone arcades:
nine west of Cheng’en Gate, ten opposite the Presidential Office and eleven in the
daylight blocks after the underpass. The west arcade at 1,997.075 m has a warmer
back-panel palette; the remaining 29 share the original editable sandstone mesh.
Only the palette differs, not the corresponding positions, triangles or transforms. Rebuild with
`blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-heritage-arcades.py`.
The portable layout verifier checks the source triangles, palette and world matrices.
Add `-- --verify-only` to verify the existing Blender file without overwriting it.

### Temple approach market stalls

`taipei-runtime-market-stalls.blend` contains 30 exact race-side placements
from the finite High scene, including seven existing shop/arcade anchors
between 5.021 and 5.506 km. They share one editable vertex-coloured,
656-triangle mesh. The verifier compares geometry, palette and each
world matrix to the actual renderer plan. The animation and light response
remain runtime effects.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-stalls.py
```


### Daylight block paving

`taipei-runtime-daylight-ground.blend` mirrors the two narrow roadside banks
between 3.745 and 4.535 km as one editable, vertex-coloured mesh. The inner
edge begins at 18.66 m from the racing line; game collision and road meshes
are unchanged. The finite Medium/High race draws the surface only around
the daylight blocks, while Low and Endless retain the original view.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-daylight-ground.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/build-taipei-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-taipei/verify-taipei-layout.py
```

### Land between blocks

`taipei-runtime-gap-ground.blend` mirrors the low vertex-coloured land that
runs under the whole lap beside the road, underpasses included: on the left to
the end of the run-out, on the right until the quay takes over at 7.04 km. It
lies below the parcels, except past 53 m on the riverside return, and 18.66 m
or more from the racing line, in one draw at finite Medium/High.
Use the same commands above with `-- --gap` appended to the first line.

### Cheng’en Gate plaza backing

`taipei-runtime-gate-ground.blend` mirrors the two tapered plaza surfaces
behind the original sidewalks at 1.775–2.820 km. The vertices and materials
are editable. This is one visual mesh, not a road surface or a collision
object. It is loaded only around the gate in finite Medium/High races.
Use the same commands above with `-- --gate` appended to the first line.
