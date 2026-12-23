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

The fascia includes eight recessed joints. The lower fascia is column-indexed so both editable world meshes remain within the runtime vertex budget.

The ravine's mineral and runoff stains are baked into the same vertices; there are no new terrain overlays.

The four concrete pier bodies keep their original faces and have separate editable vertex groups. Their vertex palette records the darker damp toe and irregular iron-bearing upper exposure from the game; no extra render pass or physical deck is added.

The 96 painted slab-edge vertices are selectable as the deck fascia patina
vertex group; the four original concrete-pier groups are still separate.

The layered ravine ribs preserve the upper two rings and the same 468 indexed
ravine triangles; their bumpy profile is copied from the game mesh.

Each torn deck end is closed by a ten-column strip (asphalt edge, ragged concrete
core, shade down to the masonry) with 17 bent reinforcement rods. The master and
the game match on 3,280 faces.
