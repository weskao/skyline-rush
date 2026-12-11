# Volcanic Crown steam gallery

`volcanic-crown-runtime-gallery.blend` contains four adjacent runtime
chunks of the representative steam gallery (approximately race km
3.869–4.789). Both shoulders are included; the stone ribs, eaves, iron
ducts and vent fittings are separated by swatch into editable meshes.
Triangles retain their runtime position and winding. The hidden guide
collections contain eight steam-carrier quads with runtime UVs.
The outer left shoulder also includes the staggered basalt lip inserts. The
right shoulder rotates the existing cap in two out of three bays to form
sloping eaves without adding triangles or closing the opening toward lava.
The insert tips stop outside the playable and flying-lane columns.
Each bay uses one continuous duct and an open sleeve around it, preserving
the original shoulder triangle count with the added stone lips. In the final
partial chunk the lip stops before the exit and the outside ribs and shelf
taper down, leaving both outlet heads and the open flight column.
The in-game steam is animated by Three.js, not by this Blender file.

To regenerate from the repository root with dependencies installed,
Node 22.18 or newer, and Blender 4.3 or newer:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-gallery.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-valley.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-route-layout.py
blender -b assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/verify-runtime-gallery.py
```

This is an authoring snapshot. The race still generates the same geometry;
it does not download this file or add a render pass.
