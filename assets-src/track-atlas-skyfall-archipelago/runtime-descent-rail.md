# Skyfall Archipelago · waterfall descent outer rail

The outer guard spans local descent metres 950–1370 (about race km 15.362–15.782).
Two editable meshes meet at the 1260 m stream boundary and share one material.
The dark lower rail, silver upper rail, slate mounting strip and cyan inset
reflectors are separate vertex selections in the file. The mounting strip seats
beneath the existing edge; the panels, rails and posts sit outside the road.
The assembly is opaque scenery only and adds no road contact or collision.
The low-quality race keeps its previous scene.

To rebuild from the repository root with Node and Blender installed:

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-runtime-descent-rail.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-route-layout.py
python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago
```

The native check compares 1,342 triangles and their positions, winding and
vertex colors against the two exact runtime buffers. The Blender file does not
ship as a separate runtime asset.
