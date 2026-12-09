# Monsoon Ruins · rainy entrance

`monsoon-runtime-entry-ruins.blend` saves the 27 opaque entry groups from the
runtime between 0.184 and 2.576 km. Their wall fragments, vines and nearby
understory share the colour layer `AtlasColor` in each editable chunk.
Five of the capstones have three shallow incised slots. Each cut stays inside
the original stone face; the outside profile and clear lane do not move.

The portable route layout includes the entry groups and the separate drains,
waterfall, terrace and ridge assets. Neither Blender file is sent to the game.

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-monsoon-ruins/build-runtime-entry-ruins.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-monsoon-ruins/build-route-layout.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-monsoon-ruins/verify-entry-ruins.py
```
