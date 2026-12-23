# Stormline Megacity roadside detail kit

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build.py
python3 assets-src/track-atlas-volcanic-crown/verify.py stormline-megacity
```

Match the [existing imagery and detail sheet](../../docs/designs/3d-pipeline/track-profiles/stormline-megacity/TODO.md):
four original mesh assemblies for the rain-boulevard façade/drains, flood
retaining wall and rail, double-level service canopy, and substation fencing and
transformer insulators. Cyan and amber colour accents are painted surface
detail, not lights, lightning or emissive overlays.

The editable Blender master lays out the stations for review. At runtime use
one of the four named root meshes, all export at the origin with a centered
X/Z footprint and Y=0 base. Authored frontage faces GLB +Z. All four use one
shared opaque PBR vertex-colour material. Use as offset visual-only modules;
they do not change the raced road, flood surface, bridge clearance or collision.
`-- /absolute/review-folder` adds Blender-only renders; it does not do WebGL QA.

## Flood-street
`stormline-runtime-floodway.blend` exports the same one opaque mesh used on
the 1.996–3.223 km street. Concrete and water share the draw; the water
vertices are marked with `WaterMask` and carry `FlowUV`. Both ends join a concrete culvert mouth with a recessed throat, in the same mesh. Ripples only run in
the game shader; this Blender file is a stationary, editable runtime source. Nine cast-iron catch basins sit on the dry coping.
Each has a named vertex group and shares the opaque bank draw. Low omits the
grate faces; High adds 126 triangles with no change to draw, texture or geometry counts.
The right bank under the bridge (2.212–3.223 km) and the flood outlet at the street's end, a
headwall with piers, an iron rack and amber lamps, are two more vertex groups; Low omits both.

`stormline-runtime-entry-streetside.blend` holds the signals, collectors and drain outlets of
0–1.996 km as 199 placements of one linked box: six signal pods, eight single signals, five
grate-only outlets and eleven outlets with a headwall. Low omits them.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-floodway.py
```

## Editable route layout

`stormline-megacity-route-layout.blend` collects the 14.458 km measured race alignment,
three shortcut guides or deck footprints, and 1,717 placed scenery
objects using 118 editable mesh datablocks. It is a portable authoring
file, not a browser download. Full procedural terrain, real-time effects and
physics still belong to the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-route-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-measured-layout.py -- stormline-megacity
```

## Exact shortcut structures

The route layout includes the two actual solid side-and-soffit slabs and
25 warning pylons using one linked mesh. Runtime UVs are kept; Blender uses
static versions of the game materials. Review footprints remain selectable
as wireframes, with the third corridor remaining non-solid.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-shortcuts.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-route-layout.py
blender -b assets-src/track-atlas-stormline-megacity/stormline-megacity-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/verify-runtime-shortcuts.py
```

## Midcity rain shelters

The grounded shelter columns, roofs, gutters and amber markers share the
same existing opaque city instance draw. The native archive contains
all 99 parts on one linked box mesh with exact linear tint and transforms.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-canopies.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-route-layout.py
blender -b assets-src/track-atlas-stormline-megacity/stormline-megacity-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/verify-runtime-canopies.py
```

### Exact complete mainline and finish runway

The static `stormline-runtime-pavement.blend` includes every actual race
road (53 pieces), 53 lane-marking meshes, the city ground and the 1,500 m
finish runway. Existing wet-road coordinates are kept; rainfall and
reflections are not baked. The runway’s center dashes share one mesh.
All three shortcut paths remain in the portable route, including the
two independently editable exact solid decks.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-pavement.py
python3 assets-src/verify-track-atlas-layouts.py --runtime stormline-megacity
```

## Service-deck parapets

`stormline-runtime-deck-parapets.blend` preserves both sides of the downcity,
east hairpin, west hairpin and north arterial in 23 editable chunks. The meshes
replace the line draw on Medium/High; Low keeps its original rail. The last two
streets also carry the battered concrete bank and amber kerb lamps that follow the
flood channel (`src/courses/stormline-flood-slabs.ts`). No road surface or
collider changes.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-deck-parapets.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-route-layout.py
blender -b assets-src/track-atlas-stormline-megacity/stormline-megacity-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/verify-runtime-deck-parapets.py
```

### Floodway far-bank backing

The first floodway keeps its existing water, coping and front of bank. The
six far-bank buttresses live in the same Mid/High opaque batch; each retains
an editable vertex group. The 14 west flood-street towers clear the dry bank,
without changing the shared facade mesh or eastern row. The native floodway,
339-tower skyline and full-route layout are rebuilt from runtime sources.
The two verifiers below also accept the editable full-route layout.

The floodway archive uses the detailed geometry: on Medium and High the
upstream mouth's four rear-wall vertices sit 1.9 m behind the approach lip,
with the original wet throat, lintel, jambs, indices and downstream opening
intact. The game restores the original upstream rear positions in Low.
The editable preview does not model renderer-driven water motion.

```sh
blender -b assets-src/track-atlas-stormline-megacity/stormline-megacity-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/verify-runtime-floodway.py
blender -b assets-src/track-atlas-stormline-megacity/stormline-runtime-skyline.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/verify-runtime-city-skyline.py
```
