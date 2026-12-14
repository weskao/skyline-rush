# Alpine Rail Pass rack-rail bed

`alpine-runtime-rack-bed.blend` contains the exact runtime ballast shelf,
two running rails, central rack and sleepers from km 3.180 to 4.920.
The 15 editable sections preserve their world placement and vertex
colors. There is no new collision or race asset download; each section
is baked into the existing left terrain draw.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-bed
```
