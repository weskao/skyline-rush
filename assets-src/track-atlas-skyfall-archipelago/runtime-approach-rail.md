# Skyfall Archipelago · island approach rail

The right cliffside guard spans 0.130–0.360 km and 1.480–1.740 km,
in three editable sections. The two sections around the first waterfall
meet at the existing 1.680 km streaming boundary. The mounting lip sits
beneath the edge, and the upper rail, lower rail/posts and cyan reflectors
each have their own editable vertex group. Use the existing descent-rail
tooling and palette; this is scenery only, not a new collision surface.
The Low graphics route keeps the previous appearance.

Rebuild from the repository root:

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-runtime-approach-rail.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-route-layout.py
python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago
```

The native verification compares world placement, every vertex and face,
and vertex paint against the actual streamed game meshes.
