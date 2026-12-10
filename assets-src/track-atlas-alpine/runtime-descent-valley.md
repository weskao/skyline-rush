# Alpine Rail Pass descent valley

`alpine-runtime-descent-valley.blend` preserves 15 editable sections of the
right-hand terrain extension. At 8.430–10.200 km, the original bank blends
into a lower valley floor and an opposite ridge with gentle folds. The
terrain is part of the existing streamed bank in the game. There is no
new distant road, collision or change to the driving geometry.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --descent-valley
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
