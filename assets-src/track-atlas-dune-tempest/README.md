# Dune Tempest — roadside desert kit

Four Blender-authored roadside props, derived from the corresponding original scene
boards and [four-panel atlas](../../docs/designs/3d-pipeline/track-profiles/dune-tempest/detail-atlas/sector-detail-board.webp).
These are stylized dressing modules, not entire drivable environments or collision meshes.

| Runtime node | Sector detail | GLB triangles |
| --- | --- | ---: |
| `station_0` | Dust-front concrete windbreak, amber lenses, scree and foothill outcrops. | 1,644 |
| `station_1` | Tilting, stratified sandstone fins with foothill fragments and low concrete footings. | 1,436 |
| `station_2` | Topography-scale sand ridges, repeating crest-verge blocks and amber markers. | 1,288 |
| `station_3` | Leeward mesa fragments and the continuation of the chevron-marked roadside wall. | 1,530 |

The single **446,164-byte** GLB contains four top-level meshes. Each has one
opaque palette-colored material and one primitive with baked vertex colors.
Mesh origin: center in X/Z and ground at Y=0; road-facing side is local +Z.
Source Blender components are kept individually editable in four named collections.

Rebuild from the repository root with Blender 4.3.2 or newer:

```sh
blender -b -t 2 --python-exit-code 1 --python assets-src/track-atlas-dune-tempest/build.py
```

The exporter writes the playable GLB and editable `.blend`. All geometry and
palette colors are procedural and original; the concept art is not sampled as a texture.

## Editable sandstone formations beside the descent

`dune-tempest-runtime-fins.blend` has 19 individually editable wedge-rock meshes,
in two collections named `rock-gate-descent` and `canyon-approach`. The geometry uses
world metres, Blender Z-up, and one opaque material with baked `AtlasColor` values.
It is the editable source snapshot of the exact native in-game meshes, not an
extra runtime download or a collision mesh. The game merges the fins belonging
to each streamed chunk; the Blender file separates them for editing.

From the repository root, with the Node dependencies already installed:

```sh
blender -b -t 2 --python-exit-code 1 --python assets-src/track-atlas-dune-tempest/build-runtime-fins.py
```

The builder reads the runtime generation function, so the model positions,
palette and topology can be regenerated without a second hand-maintained placement list.

## Editable descent walls

`dune-tempest-runtime-cut-barriers.blend` contains the exact concrete profiles
and reflector geometry for both descent edges. It has one editable mesh per
edge, with disconnected modules that can be selected and separated individually.
The race batches those walls with the existing shoulder mesh; the export adds
no runtime download and does not define colliders.

```sh
blender -b -t 2 --python-exit-code 1 --python assets-src/track-atlas-dune-tempest/build-runtime-cut-barriers.py
```

## Windward opening cut

`dune-tempest-runtime-dust-front.blend` preserves the 30 existing terrain tiles
touched by the left shelf with their race coordinates and vertex colors. The
original runtime terrain owns all 34,560 triangles. There are no new tiles,
polygons, materials, downloads or road collisions. Raised silhouettes can
bring an existing tile into view: four of six sample views drew the same
number of tiles and two drew one additional existing tile.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-dust-front.py
```

## Editable route layout

`dune-tempest-route-layout.blend` combines the 13.949 km mainline, the course's
measured branch geometry, and 450 scenery placements using 340 editable
meshes. The open flight gap has no deck; it is marked by an editor-only curve. The file does not
replace runtime terrain, effects, rendering or gameplay collision.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-route-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-graph-layout.py -- dune-tempest
```

### Sheltered basin outcrops

`dune-tempest-runtime-basin-outcrops.blend` contains 45 affected game tiles
with exact height, topology and vertex colors. The right mesa tile (288, -5856)
stores the finite High/Medium crown: 19 existing interior Y values form the
sheltered basin's shallow stepped silhouette seen from 12.425–12.485 km. Its
other vertices, color layer and topology match the original tile, and the
game retains the exact original Low geometry. No additional runtime mesh or
asset download is needed. Rebuild with:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-dust-front.py -- basin
```

The 19 streamed sandstone fin meshes now retain distinct wind-polished and
sheltered mineral hues in `AtlasColor`. Positions and faces are unchanged.
Reopen the portable composition and verify the exact race placements,
triangle sequence and vertex palette:

```sh
blender -b assets-src/track-atlas-dune-tempest/dune-tempest-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/verify-runtime-fins.py
```

### All world-space terrain tiles

The portable route contains the original 205 terrain tiles from the game.
The new archive `dune-tempest-runtime-terrain.blend` adds only the 103
outstanding tiles. It leaves the existing windward, wind-eroded descent
and sheltered basin tiles separately editable, without duplicating any.
Fine sand shader effects and live dust remain in the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-dust-front.py -- remaining
python3 assets-src/verify-track-atlas-layouts.py --runtime dune-tempest
```

### Full native road and flight-pad shapes

`dune-tempest-runtime-pavement.blend` brings in the actual 400 m gameplay
ribbons, shoulders, only the two solid landing/takeoff pads and the 680 m
finish runway. Fifty-six road marks share one mesh, and both runway rails
share another. Route covers keep the flight gap physically open. Sand and
weathered pavement carry their current base colors and UVs; the running
shader is not baked into the assembly.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-pavement.py
python3 assets-src/verify-track-atlas-layouts.py --runtime dune-tempest
```

### Four actual course landmarks

`dune-tempest-runtime-arches.blend` retains each ring or arch and its stone
legs as one editable mesh in its exact world pose, using one shared stone
material. It does not replace any cave, route geometry or collision shape.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-arches.py
python3 assets-src/verify-track-atlas-layouts.py --runtime dune-tempest
```

### Sheltered basin sandstone scree

`dune-tempest-runtime-basin-talus.blend` contains 55 individually placed
sandstone pieces with one shared flat-shaded mesh and per-object mineral
colors. The same positions and palette are also part of the route layout.
The game makes this a single opaque instanced batch, only in Medium/High
within the basin; it does not import the archive or add collisions.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-basin-talus.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-route-layout.py
python3 assets-src/verify-track-atlas-layouts.py --runtime dune-tempest
```

### Verge broken sandstone

`dune-tempest-runtime-verge-rubble.blend` holds six editable objects, one per
edge that carries broken sandstone or shale on its outer sand verge. The game
appends the same faces to the existing opaque shoulder mesh in Medium/High, so
they add no draw; Low keeps the bare shoulder. The archive is not imported at
runtime and adds no collision.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-runtime-verge-rubble.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-dune-tempest/build-route-layout.py
python3 assets-src/verify-track-atlas-layouts.py --runtime dune-tempest
```
