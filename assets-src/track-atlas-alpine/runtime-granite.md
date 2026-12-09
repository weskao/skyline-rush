# Alpine Rail Pass retaining walls

`alpine-runtime-granite.blend` exports the five race-side retaining-wall
stretches as 22 editable streamed sections. It includes the actual sloped
staggered blocks, recessed joints, and caps, with their race positions and
baked colors. Only the additional wall faces are exported, separated from
the surrounding landscape. This is authoring data, not an extra game asset.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py
```
