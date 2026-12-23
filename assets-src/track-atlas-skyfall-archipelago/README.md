# Skyfall Archipelago — floating-island roadside kit

Four Blender-authored roadside props, derived from the corresponding original scene
boards and [four-panel atlas](../../docs/designs/3d-pipeline/track-profiles/skyfall-archipelago/detail-atlas/sector-detail-board.webp).
These are stylized dressing modules, not entire drivable environments or collision meshes.

| Runtime node | Sector detail | GLB triangles |
| --- | --- | ---: |
| `station_0` | Tephra ledge with hanging vines and a brushed-metal rail anchor repeat. | 1,206 |
| `station_1` | Twin anchor towers with steel cable stays/gussets and repeated edge rail. | 892 |
| `station_2` | Separated roadside landing-beacon markers and low island border, no driveable span. | 1,476 |
| `station_3` | Stepped waterfall ledge/outlet and switchback drain detail; existing runtime owns the actual falling water. | 1,788 |

The single **418,112-byte** GLB contains four top-level meshes. Each has one
opaque palette-colored material and one primitive with baked vertex colors.
Mesh origin: center in X/Z and ground at Y=0; road-facing side is local +Z.
Source Blender components are kept individually editable in four named collections.

Rebuild from the repository root with Blender 4.3.2 or newer:

```sh
blender -b -t 2 --python-exit-code 1 --python assets-src/track-atlas-skyfall-archipelago/build.py
```

The exporter writes the playable GLB and editable `.blend`. All geometry and
palette colors are procedural and original; the concept art is not sampled as a texture.

## Editable route layout

`skyfall-archipelago-route-layout.blend` combines the 16.462 km mainline, the course's
measured branch geometry, and 93 scenery placements using 91
editable meshes. The 3 open flight gaps have no deck across them;
the gap is marked by an editor-only curve. The file does not
replace runtime terrain, effects, rendering or gameplay collision.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-route-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-graph-layout.py -- skyfall-archipelago
```

The 302 runtime strata/turf placements share four editable meshes (two of them for the flight banks). Turf carries the same linear vertex colours and five short hanging strips as medium/high Three.js; the layout also retains the three original flight gaps.

### Actual banked roads, landing guides and finish runway

`skyfall-runtime-pavement.blend` captures all 50 nonempty runtime ribbons,
three sets of landing markings, the big sky ring and the 840 m finish
runway. The three open flight gaps stay empty, and all 70 runway markings
share one mesh. Road wear and moving clouds remain runtime graphics.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-runtime-pavement.py
python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago
```
