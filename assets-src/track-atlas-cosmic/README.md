# Cosmic atlas detail kit

Original modular scenery authored in Blender against the [course detail atlas](../../docs/designs/3d-pipeline/track-profiles/cosmic/detail-atlas/sector-detail-board.webp) and the existing course panels. These are visual pieces, not drivable or collision surfaces. They do not replace terrain, routes or landmarks wholesale.

| GLB node | Detail |
|---|---|
| `station_0` | Plated bulkhead |
| `station_1` | Flight relay ring and supports |
| `station_2` | Hyperdrive portal ribs |
| `station_3` | Docking gate and guide lights |

The editable `.blend` separates the four meshes in one inspection layout. GLB nodes export without transforms; X/Z bounds are centered and the floor is at Y=0. Long modules use local X; the detailed side faces +Z. Solid and lit surfaces share vertex colours without external textures. Lit trim is emissive, not a game light. See the course TODO for placement, QA and pending work.

Rebuild from the repository root with Blender 4.3.2. The final argument is an optional preview path:

```sh
blender -b -t 2 --python assets-src/track-atlas-cosmic/build.py -- /tmp/atlas-cosmic.png
```

## Editable route layout

`cosmic-route-layout.blend` combines the 10 km track alignment, orbital
panels, placed approach gate, curved hyperdrive tunnel sections and docking
frames. Its 728 scene placements use 15 fully editable meshes without
external Blender links. The 500 m flight corridor is a non-solid review
guide. The runtime continues to own lighting, the animated effects, terrain
and collision; no new browser download is needed.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-cosmic-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/verify-cosmic-layout.py
```

## Open-deck service spines

The 48 open-deck support assemblies share a single editable mesh in the
native race layout. They leave the flight windows open and sit outside
the road. In the game neighbouring blocks use the existing static pool.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-runtime-open-deck.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-cosmic-layout.py
blender -b assets-src/track-atlas-cosmic/cosmic-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/verify-runtime-open-deck.py
```

### Continuous docking runway rails

The native assembly includes 520 exact panels from 8.520 to 11.640 km on
both sides, using a single editable geometry and original vertex colors.
In finite races each panel sits on a two-step plinth that covers 90% of its span,
leaving a joint between panels; Endless keeps the plain panel.
These authoring transforms do not add any game downloads, draws or
colliders; track lighting and effects remain in the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-runtime-docking-rails.py
python3 assets-src/verify-track-atlas-layouts.py --runtime cosmic
```

### Elevated open-deck curbs

`cosmic-runtime-open-curbs.blend` mirrors the elevated sections of the existing
shoulders at 1.080–2.772, 3.624–4.920, 5.536–7.250 and 7.700–8.520 km.
The launch, landings, hyperdrive tunnel and second low-gravity gap remain clear.
`build-runtime-open-curbs.py` reads the rendered shoulder instance matrices
directly from Three.js. All 918 editable placements link to a single unit mesh;
no separate model is downloaded or submitted as an extra runtime draw.
The inset violet lamps are drawn by the existing game shader.
