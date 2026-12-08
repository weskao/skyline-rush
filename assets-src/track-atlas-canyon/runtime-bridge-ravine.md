# Canyon Skyway broken bridge and ravine

`canyon-runtime-bridge-ravine.blend` contains the actual visual race mesh
split into two editable objects: the broken spans, piers and reinforcement;
and the undercut ravine walls and floor. Their placement, face winding and
vertex colors are preserved. Neither object fills the flight gap or changes
road collision in the game.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-canyon/build-runtime-bridge-ravine.py
```

This companion export does not add runtime asset downloads.
