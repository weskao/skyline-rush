# Stormline Megacity · editable city shell

`stormline-runtime-skyline.blend` contains the 339 actual tower placements
from 12 race edges. They share one editable shell mesh. Each tower has its
original world transform, tint, façade columns, floors and seed. This archive
excludes the substation instances, which have their own editable source.

Blender's window lattice previews the sky-facing façades. The race still
shades its own animated materials at runtime; the preview does not ship to
browsers. The portable full route contains both the skyline and the
previous floodway and substation files without external links.

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-stormline-megacity/build-runtime-city-skyline.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-stormline-megacity/build-route-layout.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-stormline-megacity/verify-city-skyline.py
```
