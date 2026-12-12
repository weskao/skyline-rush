# Alpine Rail Pass retaining walls

`alpine-runtime-granite.blend` exports the five race-side retaining-wall
stretches and four uphill valley-side parapets as 32 editable streamed
sections. The walls and parapets still share the existing runtime terrain
batches. It includes the actual sloped
staggered blocks, recessed joints, and caps, with their race positions and
baked colors. Only the additional wall faces are exported, separated from
the surrounding landscape. This is authoring data, not an extra game asset.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py
```

The bank mesh now includes the inset drain at the foot of each wall. The narrow groove and both stone lips are on the same editable mesh, with matching stream-edge vertices and no additional runtime draw batch.

## Descent parapets

The valley-side stone parapets export from the playable terrain batch as ten editable sections. The right shoulder and road are unchanged. The surrounding vista is procedural and is not baked into the portable layout.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --descent-parapets
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
```
