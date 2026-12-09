# Volcanic Crown steam gallery

`volcanic-crown-runtime-gallery.blend` contains three adjacent runtime
chunks of the representative steam gallery (approximately race km
3.869–4.589). Both shoulders are included; the stone ribs, eaves, iron
ducts and vent fittings are separated by swatch into editable meshes.
Triangles retain their runtime position and winding. The hidden guide
collections contain six original steam-carrier quads with runtime UVs.
The outer left shoulder also includes the staggered basalt lip inserts.
The insert tips stop outside the playable and flying-lane columns.
Each bay uses one continuous duct and an open sleeve around it, preserving
the original shoulder triangle count with the added stone lips.
The in-game steam is animated by Three.js, not by this Blender file.

To regenerate from the repository root with dependencies installed,
Node 22.18 or newer, and Blender 4.3 or newer:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-gallery.py
```

This is an authoring snapshot. The race still generates the same geometry;
it does not download this file or add a render pass.
