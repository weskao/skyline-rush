# Skyfall flight-island crowns

The six off-route flight islands use a shared, editable **Flight crown turf**
mesh in `skyfall-runtime-island-strata.blend` and the full route layout.
The dark vines and the footprint of the existing grass cap are unchanged.
Eight low-poly crowns use vertex colors and are part of the same opaque turf
mesh: no separate tree draws, images or collisions. Ground-route turf keeps
its original prototype. Low does not instantiate the flight banks.

The Three.js crowns are reconstructed from
`src/courses/skyfall-island-turf.ts`. Regenerate the native files from the
project root with `blender -b --python-exit-code 1 -P` and the
`build-runtime-island-strata.py`, then `build-route-layout.py` script in this
folder. Verification:
`python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago`.
It checks the actual crown vertex positions, indices, paint and all six
linked placements. The Blender file is for editing, not a race download.
