# Taipei office arcade · editable source

`taipei-runtime-office.blend` is built from the original scene components
before the game merges them into its five material batches. It contains the
recessed ground-level front, eight linked arcade arches and the deeper
central entrance. Shared mesh datablocks preserve component reuse and can
be replaced or scaled independently. The runtime uses the same source and
does not download this Blender file or add collisions.

Build with repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-office.py
```

This file contains the office, not the larger streetscape, palms, or asphalt.

The roof flag is four editable parts: mast, red field, navy canton and white
sun. The three cloth meshes have a neutral shape and two driven sine/cosine
shape keys reproducing the in-game wind displacement; frame 1 is the fixed
reduced-motion look. The game appends the cloth to the same opaque brick,
dark and trim batches and updates one uniform. Standard building vertices
are unchanged. Low quality, reduced motion and Endless keep the still pose.

## Sidewalk planting

`taipei-runtime-office-planting.blend` contains 13 editable sandstone planters
and low hedges along the left approach from 1.169 to 1.651 km, plus a separate
civic ground parcel from 0.970 to 1.695 km with a left park and paved right verge. The sidewalk
and hedge positions are unchanged. Every section retains the race model's
vertex colors, metres and world position. They share one opaque draw outside
the pooled scenery chunks.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-barriers.py -- --office-planting
```

The same builder writes two more roadside files for finite Medium/High races:
`taipei-runtime-river-planting.blend` (45 planters on the left pavement, 7.330–9.493 km)
and `taipei-runtime-market-flowers.blend` (flower pots behind the five market
barriers). The pots are part of the market ground mesh in the game.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-barriers.py -- --river-planting
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-barriers.py -- --market-flowers
```

## City gate and temple

`taipei-runtime-gate.blend` and `taipei-runtime-temple.blend` use the same
exporter and local landmark origin conventions. The gate has a recessed
stone arch, low stair apron and linked swept roof meshes. The temple
has an open porch, linked double eaves and lanterns. The meshes and
material colors come from the current Three.js landmark sources, before
the game batches parts by material. They do not add downloads or collisions.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-office.py -- gate
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-office.py -- temple
```

The temple roofs keep separate UVs for the terracotta and jade eaves. Four
editable paper lanterns carry an amber emission preview. Tile seam shading
and the small paper lantern brightness cycle are runtime effects using
the existing opaque roof and pillar batches; the Blender preview is still.
Reduced motion, Low and Endless hold the game lanterns at a fixed brightness.

The gate contains one editable staggered mortar mesh on the two front stone panels and both lower side walls; it replaces the former individual decoration boxes and shares the existing shadow material.

### Cheng’en Gate east plaza

`taipei-runtime-gate-planting.blend` contains the nine sandstone hedge planters
on the outer edge of the right pavement, as placed in finite Medium/High races.
Up to 2.000 km their road face carries the black-and-yellow guard of the art.
The native layout compares each vertex position, palette, and face with the
shared runtime batch. Rebuild the gate planter file independently of the office
planters and market barriers:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-barriers.py -- --gate-planting
```
