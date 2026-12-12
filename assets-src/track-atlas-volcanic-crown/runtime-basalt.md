# Opening banks and lava-side ridge · editable basalt

The first 2.909 km of Volcanic Crown use jointed basalt prisms in the existing
opaque terrain banks. The route and collision geometry are unchanged, including
where flight branches leave the opening sector. From 6.285 to 11.321 km the
left bank uses a sparser row of taller rock prisms, outside the racing line.
The opposing lava banks, road materials and collision meshes remain separate.

`volcanic-crown-runtime-basalt.blend` contains 26 editable opening banks and 22 editable mid-course ridge chunks. Each chunk has its own nearby origin; rocks are separate mesh
islands (select a linked island in Edit Mode). Blender uses Z up, metres, and
the same baked vertex colors as the game. The game streams the indexed
procedural geometry directly; it does not download a second GLB of this file.

To regenerate the Blender file from the actual runtime buffers, install the
repo dependencies, then run Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-basalt.py
```
