# Cosmic Orbit flight gate

`cosmic-runtime-flight-gate.blend` contains the current decorative approach
gate at 4.100 km. Its linked front and rear lilac rings share one mesh.
The backing ring, landing braces, sockets and bases remain separate
editable parts. The export uses the same local origin and runtime
material values. The gate is not downloaded during a race. It does not
replace the playable flight guide triggers or add a collision surface.

```sh
blender -b --python-exit-code 1 -P assets-src/build-runtime-world-tour-landmark.py -- cosmic-gate
```
