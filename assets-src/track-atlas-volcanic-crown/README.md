# Volcanic Crown roadside detail kit

Build from repository root with Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build.py
python3 assets-src/track-atlas-volcanic-crown/verify.py volcanic-crown
```

The four station assemblies are original procedural geometry matched to the
[existing imagery and detail sheet](../../docs/designs/3d-pipeline/track-profiles/volcanic-crown/TODO.md):
fractured basalt, steam-gallery frame/manifold, crusted lava runnel/guardrail,
and caldera pocket/retaining wall. Orange surface tones are static material
detail; the runtime's lava or fire effect is separate.

The editable Blender master parks the four objects in a review grid. The GLB
intentionally exports all station pivots at the origin; the caller selects the
node it needs. The four roots have one opaque lit primitive each, a single
shared texture-free vertex-colour material, metre units, bounds centered on
GLB X/Z, and support at Y=0. Authored frontage faces GLB +Z. These are offset
visual-only parts, not drivable surfaces or collision meshes.

The optional `-- /absolute/review-folder` after the build script renders the
four separate review angles. Those views verify the Blender assets only, not
the game camera, route clearance, effects or device performance. The builder
also supplies a shared mesh utility for the Stormline and Frostbite kits.

## Editable route layout

`volcanic-crown-route-layout.blend` collects the 15.963 km measured race alignment,
three shortcut guides or deck footprints, and 591 placed
objects using 423 editable mesh datablocks. It is a portable authoring
file, not a browser download. The base geometry is editable here; dynamic lava,
live lighting, effects and physics remain in the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-route-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-measured-layout.py -- volcanic-crown
```

## Runtime caldera

The native caldera contains the exact wall and lake meshes from the measured
race, including the wall's per-vertex strata. The native lake is a static
emissive preview of the animated game shader. The portable route uses both
editable meshes and keeps the three verified shortcut windows.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-crater.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-route-layout.py
blender -b assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/verify-runtime-crater.py
```

### Exact mainline, foundation and finish runway

The 495 m finishing shelves sit beyond both rails on the existing bed draw.
The pavement archive preserves the original finish deck and rails, and includes
the shelves' exact vertex colours. The 1.5 km visual buffer is not a playable
extension of the race.

`volcanic-crown-runtime-pavement.blend` preserves 71 road pieces, 71 basalt
foundation pieces and the 1,500 m post-finish runway from the game’s
actual scene. The two rails share a mesh; all 125 dash markings share
another. One flyover slab retains its approximate 38% material opacity;
the other two navigation corridors are wire guides only. Asphalt wear,
real-time lava lighting and active warning pylons remain in the game.
The low broken basalt beside the climb to the steam gallery (left bank from
2.973 km, right bank from 3.339 km, both to 3.86 km) is part of its foundation pieces,
and so are the stones on the bare right edge at 4.829-6.189, 7.665-7.865, 7.897-9.207,
11.521-12.141, 12.918-13.478, 13.858-14.188 and 15.392-15.742 km, the rock hillside
on the right from 7.677 km to the finish approach and the twelve vent mouths before and after the gallery.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-pavement.py
blender -b assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/verify-runtime-pavement.py
```

### Base slopes and lava ribbons

`volcanic-crown-runtime-valley.blend` adds 79 editable underlying slopes
and all 71 lava ribbons. Scenery already included in the complete gallery
or basalt shoulder geometry is not duplicated. Bank and kerb decorations
remain separate parts. Lava carries the race UVs with a static emissive
preview only; ash, flowing magma and moving light are game effects.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-valley.py
blender -b assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/verify-runtime-valley.py
```

### Basalt arch and shortcut warning placement

`volcanic-crown-runtime-markers.blend` stores the real arch in three pieces
(two feet share their shape) and 43 original warning pylons using one shared
mesh. The warning distances are editable metadata. In-game culling after
passing a pylon remains a visual effect, not part of the static Blender file.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-markers.py
python3 assets-src/verify-track-atlas-layouts.py --runtime volcanic-crown
```
