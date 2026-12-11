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

```sh
blender -b --python-exit-code 1 -P assets-src/build-runtime-world-tour-landmark.py -- cosmic-gate
```
