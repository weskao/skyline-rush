# Monsoon Ruins — moss and masonry kit

Four Blender-authored roadside props, derived from the corresponding original scene
boards and [four-panel atlas](../../docs/designs/3d-pipeline/track-profiles/monsoon-ruins/detail-atlas/sector-detail-board.webp).
These are stylized dressing modules, not entire drivable environments or collision meshes.

| Runtime node | Sector detail | GLB triangles |
| --- | --- | ---: |
| `station_0` | Mossy rainforest entry retaining wall, fern spears, carved panels and drainage grates. | 3,114 |
| `station_1` | Layered temple steps and lintel, crenellated walls and carved rectangular key pattern. | 3,090 |
| `station_2` | Basalt shelf treatment, discontinuous retaining blocks and drainage along the gorge. | 1,624 |
| `station_3` | Fern and scree clumps behind a broken ridge retaining wall with distinct drain channels. | 2,304 |

The single **774,900-byte** GLB contains four top-level meshes. Each has one
opaque palette-colored material and one primitive with baked vertex colors.
Mesh origin: center in X/Z and ground at Y=0; road-facing side is local +Z.
Source Blender components are kept individually editable in four named collections.

Rebuild from the repository root with Blender 4.3.2 or newer:

```sh
blender -b -t 2 --python-exit-code 1 --python assets-src/track-atlas-monsoon-ruins/build.py
```

The exporter writes the playable GLB and editable `.blend`. All geometry and
palette colors are procedural and original; the concept art is not sampled as a texture.

## Runtime waterfall gorge
`monsoon-runtime-waterfall-gorge.blend` mirrors the opaque basalt backing,
three ledge lips, three basins, and three water sheets at 6.740 km. The sheets
retain their UVs and use static preview water in Blender; the game retains its
existing time-based cascade shader and reduced-motion handling. Four matched
game frames had unchanged draws and +258 triangles in the existing terrain.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-waterfall-gorge.py
```

## Roadside rain drains
`monsoon-runtime-rain-drains.blend` captures 18 editable cross-section pieces
(2,650 triangles) from six runtime windows. The ground material and index
buffer are shared with the existing shoulder; live Low excludes the drain
indices without reconstructing the visible terrain. No collider is added.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-drains.py
```

## Runtime forest silhouette
`monsoon-runtime-canopy.blend` stores the three editable unit templates, with
runtime colors and normals. World transforms and individual tones are applied
by the existing forest instancing. This adds neither a mesh batch nor a
triangle to the forest, and lowering quality still adjusts instance count
without rebuilding or uploading tree data.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-canopy.py
```

## Editable route layout

`monsoon-ruins-route-layout.blend` collects the 12.562 km measured race alignment,
three shortcut guides or deck footprints and 541 scene objects using 297 editable
mesh datablocks. It is a portable authoring file, not a browser download.
Animated trees, real-time effects and physics still belong to the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-route-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-measured-layout.py -- monsoon-ruins
```

### Skybridge basalt shelves

`monsoon-runtime-skybridge-outcrops.blend` preserves the five rock meshes
baked into the outdoor side of the runtime terrain. The world placements and
vertex colors come from the game; the archive adds no runtime asset download.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-skybridge-outcrops.py
```

### Whole-route valley banks

`monsoon-runtime-valley.blend` contains 118 independently editable banks
(33,624 faces) with shared material and game vertex colors. Continuous
mileage groups include the finish runout. The separate rock shelves, rain
drains, ferns and entrance pieces stay in their own collections.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-valley.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-valley.py
```

### Continuous mud road and shortcut decks

`monsoon-runtime-pavement.blend` exports 59 exact mud ribbons with their
world transforms and the wet-film UV coordinate (metres along the route),
including the actual game runout. Two visible solid decks are separate
editable meshes. Kilometer and flight corridors stay as wire guides;
the remaining corridor is not presented as a solid shortcut. Rain and
runtime wet film are not baked into the Blender material.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-pavement.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-pavement.py
```

### Whole-route forest placement controls

Three point meshes preserve 5,017 stored trunk, canopy and crown positions
each. Geometry Nodes connect them to three shared native templates; edit points
or the scale/rotation attributes without splitting the trees into individual
objects. Runtime tint is saved on each point for further authoring; the static
preview uses the base template tint. The 15,051 evaluated instances match
the current runtime positions, rotations, scales and point tints, including
the lowered crowns at the entry and ridge. Runtime quality/culling is not
baked.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-forest.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-forest.py
```

### Carved entry portals

`monsoon-runtime-entry-portals.blend` contains the four roadside ruins
at 144, 538, 806 and 1,310 m. The blocks, recessed lintels, vertex colors
and buried footings are the actual geometry from the existing bank draw.
The race applies its damp-ground shader separately.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-entry-portals.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-entry-portals.py
```

### River and puddle surfaces

`monsoon-runtime-water.blend` adds the ten original river ribbons and six
puddles in their exact world positions. The six puddles share one editable
mesh and all water pieces share one material. This is a still preview;
screen-space reflection, rain animation and sorting are not simulated.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-water.py
python3 assets-src/verify-track-atlas-layouts.py --runtime monsoon-ruins
```

### Ground-verge ferns

`monsoon-runtime-ridge-ferns.blend` holds the 708 linked ground-verge
plants for all 59 chunks, including the run-out. All poses share a
ten-triangle mesh, with individual transforms and tints. The editable
pose is the game's reduced-motion rest pose; wind animation is live
only in Three.js. This is scenery, not collision geometry.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-ridge-ferns.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-route-layout.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-ridge-ferns.py
```

The shared forest templates keep the rainy canopy's warm upper leaves and
cooler dense underside in the existing point color channel,
`AtlasColor`. Rebuild the canopy, forest placement archive, and route
layout in that order. `verify-runtime-forest.py` compares the three
template color arrays to the game's cached buffers as well as the original
placement transforms and instance tints. The Three.js runtime still owns
wind, distance culling, and quality-dependent density.

### Finish-side folded broadleaf

`monsoon-runtime-terminal-understory.blend` contains nine low folded broadleaf colonies in three staggered stands behind the last left retaining wall. They reuse the entrance leaf template, each with 20 opaque triangles and the exact runtime point colors. The game appends these faces to the existing left-bank batch at Medium/High detail; Low still submits the same base bank.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-entry-understory.py -- --terminal-understory
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-route-layout.py
blender -b assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/verify-runtime-entry-understory.py
```
