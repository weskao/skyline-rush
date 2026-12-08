# Alpine atlas detail kit

Original modular scenery authored in Blender against the [course detail atlas](../../docs/designs/3d-pipeline/track-profiles/alpine/detail-atlas/sector-detail-board.webp) and the existing course panels. These are visual pieces, not drivable or collision surfaces. They do not replace terrain, routes or landmarks wholesale.

| GLB node | Detail |
|---|---|
| `station_0` | Granite hairpin retaining wall |
| `station_1` | Side rack railway and granite portal |
| `station_2` | Snow fence with slope anchors |
| `station_3` | Ridge parapet and snow reflectors |

The editable `.blend` separates the four meshes in one inspection layout. GLB nodes export without transforms; X/Z bounds are centered and the floor is at Y=0. Long modules use local X; the detailed side faces +Z. Solid and lit surfaces share vertex colours without external textures. Lit trim is emissive, not a game light. See the course TODO for placement, QA and pending work.

Rebuild from the repository root with Blender 4.3.2. The final argument is an optional preview path:

```sh
blender -b -t 2 --python assets-src/track-atlas-alpine/build.py -- /tmp/atlas-alpine.png
```
