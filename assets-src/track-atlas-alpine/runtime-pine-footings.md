# Alpine Rail Pass seated pine trunks

`alpine-runtime-pine-footings.blend` captures the 111 non-solid conifers in
finite High track scenery. Each canopy and trunk uses one of two shared
editable meshes, with 444 total native part placements. The same scene
profile determines the terrain under each trunk. The authoring file is not
loaded at runtime and does not change any collision surface.

Medium and High anchor each full cylinder rim into the slope. The original
canopy, trunk tops, stock Low mounts, and Endless mounts are unchanged.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-pine-footings.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
