# Coastal atlas detail kit

Original modular scenery authored in Blender against the [course detail atlas](../../docs/designs/3d-pipeline/track-profiles/coastal/detail-atlas/sector-detail-board.webp) and the existing course panels. These are visual pieces, not drivable or collision surfaces. They do not replace terrain, routes or landmarks wholesale.

| GLB node | Detail |
|---|---|
| `station_0` | Working-look lighthouse beacon |
| `station_1` | Windward rockfall mesh and anchors |
| `station_2` | Sea-wall joint details and coastal drains |
| `station_3` | Sheltered bay curb, grass and markers |

The editable `.blend` separates the four meshes in one inspection layout. GLB nodes export without transforms; X/Z bounds are centered and the floor is at Y=0. Long modules use local X; the detailed side faces +Z. Solid and lit surfaces share vertex colours without external textures. Lit trim is emissive, not a game light. See the course TODO for placement, QA and pending work.

Rebuild from the repository root with Blender 4.3.2. The final argument is an optional preview path:

```sh
blender -b -t 2 --python assets-src/track-atlas-coastal/build.py -- /tmp/atlas-coastal.png
```

## Seawall cap joints and outlets
`coastal-runtime-seawall.blend` includes 24 deployed sea-side wall units in
the 4.700–6.650 km sector. The cap joints and recessed openings are native
geometry. The 528 editable blocks use one linked unit mesh; the existing
material palette and landscaped footings remain in the race.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-seawall.py
```

## Editable route layout

`coastal-route-layout.blend` combines the 10 km carriageway with the
headland, lighthouse approach and runtime compound, sheltered bay and 24 segmented
seawall modules. The 809 terrain/scenery placements reuse 282 editable
meshes, and the compound retains 66 independent runtime-source parts. Terrain groups and individual walls
remain selectable; the **Sea wall inspection** and **Layout overview** cameras
are included. The 500 m flying shortcut is a non-solid review guide.
This file isn't downloaded by the game. It does not replace waves,
water rendering, weather or collision.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-coastal-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/verify-coastal-layout.py
```

### Headland supports

`coastal-runtime-headland-anchors.blend` preserves the ten supports from
3.024 to 4.644 km in the exact roadside frame. The game bakes the pieces into
the paired bank draw on the finite route; this archive is for editing only.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-headland-anchors.py
```

### Headland storm-wall spans

The editable `coastal-runtime-windward-parapet.blend` stores ten streamed
sections of the seaward storm wall (422 triangles). The runtime appends
those vertices to the original opaque bank, not to the road or collision mesh.
The wall ends before the flight entrance and is not added in Low or Endless.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-windward-parapet.py
```

## Low dune scrub

Coastal's native scrub archive contains all 70 wind-bent marram clusters
(6.846–10.200 km) that share the original inland bank draw in the game. The 29 editable
sections preserve the original game coordinates and vertex colours.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-bay-scrub.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-coastal-layout.py
blender -b assets-src/track-atlas-coastal/coastal-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/verify-runtime-bay-scrub.py
```
