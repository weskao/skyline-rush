# Aurora Pass side avalanche gallery

`aurora-runtime-gallery.blend` contains the exact curved gallery geometry
at race km 4.060–4.440: 16 concrete bays, snow apron and end lintels.
The built-in snow banks now taper 66 m beyond each mouth, reaching
km 3.994 and 4.506. Both are baked in the same opaque runtime mesh.
Columns, roof and amber fittings are on the outside of the roadway. The
Blender file stores the vertex colors and race placement, including the
small pools of warm tint under each bay. The runtime adds the lamp highlight
within its single opaque draw; it does not create separate point lights. The source
snapshot is not downloaded by the game and is not a collider.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/build-runtime-gallery.py
```
