# Opening basalt banks · editable source

The first 2.909 km of Volcanic Crown use jointed basalt prisms in the existing
opaque terrain banks. The route and collision geometry are unchanged, including
where flight branches leave the opening sector. This source covers the opening
banks only, not the rest of the course, road materials, or collision meshes.

`volcanic-crown-runtime-basalt.blend` contains 26 editable banks in two edge
collections. Each chunk has its own nearby origin; rocks are separate mesh
islands (select a linked island in Edit Mode). Blender uses Z up, metres, and
the same baked vertex colors as the game. The game streams the indexed
procedural geometry directly; it does not download a second GLB of this file.

To regenerate the Blender file from the actual runtime buffers, install the
repo dependencies, then run Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-basalt.py
```
