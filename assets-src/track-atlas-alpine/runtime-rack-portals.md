# Alpine Rail Pass paired rack tunnels

`alpine-runtime-rack-portals.blend` contains the opaque runtime mouth, lining,
and mountain envelope at 3.206 and 4.888 km. Both openings have a deep lining
behind the live rails, with the underlying rail ends recessed into shadow.
The two portals are separate from the roadway and do not change collision or
how the background train runs. Use the original high-quality color and
placement when editing the streamed sections.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-portals
```
