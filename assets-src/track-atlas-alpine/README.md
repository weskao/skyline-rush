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

## Editable route layout

`alpine-route-layout.blend` puts the 10 km carriageway, four atlas stations,
granite walls, rack rail bed, rail snow gallery, portals, snow fences and the
6.060 km avalanche crest in their route positions. It contains 1,158 editable
scenery placements without outside Blender dependencies. **Rack rail gallery inspection** and
**Layout overview** are saved cameras. The 500 m flying corridor is a
non-solid review guide, not a new road deck. This scene doesn't replace
streamed terrain, lighting, weather, rolling stock or collision in the game.

The [avalanche crest source](alpine-runtime-avalanche-landmark.blend) mirrors
the visible finite Medium/High landmark's mesh, transform and baked vertex
colours. Its extra rock fractures are applied only by the game shader. The
crest is visual-only and has no role in driving or collision.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-avalanche-landmark.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
