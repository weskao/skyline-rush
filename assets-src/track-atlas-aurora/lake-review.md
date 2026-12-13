# Aurora Pass frozen lake review

`aurora-lake-review.blend` is an editable, static authoring preview. Its
shoreline interpolates the nine control points used by the game's lake shader.
The three meshes separate the ice sheet, frosted shore and branching cracks.
The sheet narrows at both ends; the original road, roadside stones and flight
deck remain separate. This is not a new game asset or an animated reflection bake.

Rebuild and verify using the repository dependencies and Blender:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/build-lake-review.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/build-aurora-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/verify-aurora-layout.py
```
