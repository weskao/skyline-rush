# Monsoon Ruins · entrance and courtyard foreground

- `monsoon-runtime-entry-understory.blend`: eight editable wet leaf clusters,
  200 vertices and 160 triangles at 0.500–0.702 km. The leaves are separate
  from the fig roots and stay beyond the drainage channel.
- `monsoon-runtime-entry-retaining-wall.blend`: two left-bank retaining
  courses at 1.185 and 1.222 km, with 400 vertices and 200 triangles.
  Tapered ends, lower eroded blocks and stepped upper courses seat into the
  rendered bank, not the pavement or alternate paths.
- `monsoon-runtime-courtyard-approach.blend`: three receding stone groups
  at 5.038, 5.098 and 5.168 km, with 640 vertices and 320 triangles.
  They seat into the existing bank before the guardian terrace; the guardian
  itself and the separate courtyard ashlar and opposite stair are unchanged.
- `monsoon-runtime-entry-fig.blend`: the fig buttresses and their thick
  ground runners at 0.552 km.
- `monsoon-runtime-entry-slabs.blend`: nine groups of fallen slabs from 0.088
  to 2.412 km.
- `monsoon-runtime-bank-skirt.blend`: six chunks of rock face under the outer
  edge of the right bank at 4.65–6.0 km, kept for distant chunks.
  `build-runtime-entry-fig.py` writes these three files.

All of these exports are part of the existing opaque terrain draw in the game, not new
colliders or asset downloads. Their detailed index ranges are excluded in Low.
The original ground, fog, water, driving routes, camera and racing pickups
remain the same. Leaf and stone colors are authored as editable vertex color.

To rebuild the leaf and courtyard archives, run `build-runtime-entry-understory.py`
and `build-runtime-courtyard-approach.py` in Blender as usual. To rebuild the
retaining courses and assemble the route, use the following from this folder:

```sh
blender -b --python-exit-code 1 -P build-runtime-entry-understory.py -- --retaining-wall
blender -b --python-exit-code 1 -P build-route-layout.py
```

From the repository root run
`python3 assets-src/verify-track-atlas-layouts.py --runtime monsoon-ruins`.
Each exported patch is compared with runtime world coordinates, face winding,
and vertex colors. The full layout is a review/editing file, not a game asset.
