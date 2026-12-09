# Coastal atlas detail kit

Original modular scenery authored in Blender against the [course detail atlas](../../docs/designs/3d-pipeline/track-profiles/coastal/detail-atlas/sector-detail-board.webp) and the existing course panels. These are visual pieces, not drivable or collision surfaces. They do not replace terrain, routes or landmarks wholesale.

| GLB node | Detail |
|---|---|
| `station_0` | Working-look lighthouse beacon |
| `station_1` | Windward rockfall mesh and anchors |
| `station_2` | Sea-wall joint details and coastal drains |
| `station_3` | Sheltered bay curb, grass and markers |

The editable `.blend` separates the four meshes in one inspection layout. GLB nodes export without transforms; X/Z bounds are centered and the floor is at Y=0. Long modules use local X; the detailed side faces +Z. Solid and lit surfaces share vertex colours without external textures. Lit trim is emissive, not a game light. See the course TODO for placement, QA and pending work.

Rebuild from the repository root with Blender 4.3.2. The final argument is an optional preview path:

```sh
blender -b -t 2 --python assets-src/track-atlas-coastal/build.py -- /tmp/atlas-coastal.png
```

## Seawall cap joints and outlets
`coastal-runtime-seawall.blend` includes 24 deployed sea-side wall units in
the 4.700–6.650 km sector. The cap joints and recessed openings are native
geometry. The 528 editable blocks use one linked unit mesh; the existing
material palette and landscaped footings remain in the race.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-seawall.py
```
