# Alpine Rail Pass avalanche chute scree

The authoring file `alpine-runtime-chute-scree.blend` contains 19 editable
terrain sections. Their angular stones come directly from the World Tour
bank mesh between 5.8 and 7.88 km. All stones are placed outside the driving
shoulder. The skirts extend below the rendered terrain at both LODs, while
the raised facets remain visibly exposed. The original snow fences, valley
sightline and collision data are separate.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --chute-scree
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
