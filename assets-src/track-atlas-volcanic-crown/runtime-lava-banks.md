# Volcanic Crown lava banks

`volcanic-crown-runtime-lava-banks.blend` contains 22 editable pieces of the
inner and outer channel banks in the three consecutive sectors from
approximately km 6.285 to 11.321. Mesh coordinates, winding and vertex
colors come from the in-game shoulder batch. The existing molten surface,
particles and collisions are not included or changed. This file is not
downloaded at runtime.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-lava-banks.py
```

## Descent kerbs

`volcanic-crown-runtime-descent-kerbs.blend` contains the low rock kerbs
and amber reflector panels for the outer curves of the final three ground
edges. The kerbs are grouped into editable stream-chunk meshes and do
not change the driveable surface.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-lava-banks.py -- --descent-kerbs
```
