# Aurora Lakeshore · snow-layered escarpment

`aurora-escarpment.blend` is the editable, normalized shelf that the game
reuses along Aurora. It comes from the same positions, triangular faces and
baked vertex colors used by the Three.js instance batch. The group scales and
turns each shelf at road-relative positions. The first lake stretch has rocks
only inland; the near shoreline remains unobstructed. There is no extra GLB
download or physics mesh.

Build with repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-aurora/build-escarpment.py
```

The file contains the reusable shelf, not the route's full topography or the
shader-based lake ice.
