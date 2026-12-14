# Cosmic Orbit flight gate

`cosmic-runtime-flight-gate.blend` contains the current decorative approach
gate mesh. Its linked front and rear lilac rings share one mesh. The finite
medium/high race and editable route layout mount it at 4.248 km, 72 m to
the right; the Home showcase, low quality and Endless use the previous
4.100 km left mounting.
The backing ring, landing braces, sockets and bases remain separate
editable parts. The export uses the same local origin and runtime
material values. The gate is not downloaded during a race. It does not
replace the playable flight guide triggers or add a collision surface.

The finite medium/high mounting also uses the closed industrial support in
`cosmic-runtime-gantry-platform.blend`. Its opaque 456-vertex mesh sits
below the same gate transform and keeps its own streamed instance buffer.
It is not a roadway. The original Low and Endless displays retain their
earlier mount, without the platform. The playable shortcut near 3.000 km
is independent of both of these decorative assets.

Rebuild the platform and verify its vertex/index buffer and world placement
with:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-gantry-platform.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-cosmic-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/verify-cosmic-layout.py
```


```sh
blender -b --python-exit-code 1 -P assets-src/build-runtime-world-tour-landmark.py -- cosmic-gate
```
