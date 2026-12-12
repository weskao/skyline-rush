# Monsoon Ruins · entrance and courtyard foreground

- `monsoon-runtime-entry-understory.blend`: eight editable wet leaf clusters,
  200 vertices and 160 triangles at 0.500–0.702 km. The leaves are separate
  from the fig roots and stay beyond the drainage channel.
- `monsoon-runtime-courtyard-approach.blend`: three receding stone groups
  at 5.038, 5.098 and 5.168 km, with 640 vertices and 320 triangles.
  They seat into the existing bank before the guardian terrace; the guardian
  itself and the separate courtyard ashlar and opposite stair are unchanged.

Both sets are part of the existing opaque terrain draw in the game, not new
colliders or asset downloads. Their detailed index ranges are excluded in Low.
The original ground, fog, water, driving routes, camera and racing pickups
remain the same. Leaf and stone colors are authored as editable vertex color.

To rebuild in Blender, run each of `build-runtime-entry-understory.py` and
`build-runtime-courtyard-approach.py`, then `build-route-layout.py` in this
folder. From the repository root run
`python3 assets-src/verify-track-atlas-layouts.py --runtime monsoon-ruins`.
Each exported patch is compared with runtime world coordinates, face winding,
and vertex colors. The full layout is a review/editing file, not a game asset.
