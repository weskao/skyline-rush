# Frostbite Canyon roadside detail kit

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build.py
python3 assets-src/track-atlas-volcanic-crown/verify.py frostbite-canyon
```

Four original mesh assemblies derived from the
[existing imagery and detail sheet](../../docs/designs/3d-pipeline/track-profiles/frostbite-canyon/TODO.md):
crystal sentinels in snow/talus, layered frozen cascade, anchored hairpin wall
and snow-covered crevasse fins, and basin seracs with roadway-edge markers.
Facet colours suggest icy depth without alpha blending, transmission,
real-time refraction or extra layered draws.

The editable Blender master lays out the stations for review; each named GLB
root exports separately available at the origin, centered X/Z, ground at Y=0,
frontage facing GLB +Z. All use one opaque PBR vertex-colour material. Offset
these visual-only objects from the live road and leave collisions unchanged.
`-- /absolute/review-folder` adds Blender-only renders, not game acceptance.

## Frozen waterfalls
`frostbite-runtime-waterfall.blend` contains only the waterfall detail as it
is merged into the two existing terrain tiles. Three frozen curtains meet
six buried slate supports. No collider, driving surface, material or draw is
added by the backing.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-waterfall.py
```

## Basin and runout ice
`frostbite-runtime-basin-ice.blend` contains seven editable terrain tiles with
675 runtime vertices, including two new foreground groups around 11.9 km.
The faceted clusters stay outside the drivable surface, share the opaque tile
draws, and add no collider. The new groups retain the original Low draw range.
Six matched High game frames add at most 230 triangles with no new draw.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-basin-ice.py
```

## Glacier cliff terraces

Twenty new glacier ledges extend the inland wall from 12.965 km through the
finish approach and to the existing runout. They use the same opaque tile
draws and leave the outer sightline, base terrain and collision untouched.
Another 65 ledges between 4.65 and 9.79 km keep ice in the chase view
between the anchored hairpins.
The left approach to the 5.1 km hairpin adds a separate stepped ice shelf,
with two breaks in the snow cut and an editable shear mask. Its 64 vertices
and 98 triangles append to an existing opaque terrain tile for Medium/High;
Low keeps the original terrain draw range and culling bounds. The archive
contains 20 terrace tiles plus the left hairpin shelf, the
opposite slate bank at 3.474–3.930 km and the 15 tiles of the stepped ice
band that joins the separate ledges between 4.09 and 9.84 km (7,664 of the
9,755 vertices; Medium/High only). The slate bank
uses 77 vertices and 120 triangles from an existing terrain tile, with the
editable V mask reserved for the rock joints and bedding.
Reopen the archive or layout and use the exporter in verification mode to
check the geometry and its editable ice-shear UV mask.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-cliff-terraces.py
```

## Editable route layout

The hairpin shoulder anchors are separate editable meshes exported from the actual
opaque race terrain tiles. Their pivots match 14 existing cyan reflector positions.
The dark cast feet are buried in snow; the housing overlaps only the existing
reflector base, outside the asphalt. They add no separate terrain draw.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-shoulder-anchors.py
```

`frostbite-canyon-route-layout.blend` collects the 13.799 km measured race alignment,
three exact shortcut structures, and 1,923 editable placements (217 mesh
datablocks), including 87 base terrain tiles with the race vertex colours.
The 26 road and 26 paint tiles preserve the original meshes through the 1.5 km
finish runout; the measured ribbon and shortcut outlines stay selectable as
wireframes. The three ice bridges include 395 placements for slabs, rails,
piers, beams, icicles, cables and warning pylons using 18 mesh datablocks. The
ice arch, crystal field and mainline reflectors add 1,317 placements on five
meshes without duplicating the separate finish markers. The
waterfall, basin ice, cliff terraces and shoulder anchors remain independent
editable layers. This is a portable authoring file, not a browser download;
real-time effects and physics still belong to the game.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-terrain.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-road.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-shortcuts.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-landmarks.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-route-layout.py
blender -b assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/verify-runtime-terrain.py
blender -b assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/verify-runtime-road.py
blender -b assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/verify-runtime-shortcuts.py
blender -b assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend \
  -t 2 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/verify-runtime-landmarks.py
blender -b -t 2 --python-exit-code 1 -P assets-src/verify-measured-layout.py -- frostbite-canyon
```


For the portable file's model-to-runtime agreement, run:

```sh
python3 assets-src/verify-track-atlas-layouts.py --runtime frostbite-canyon
```

The four comparisons verify actual race-road meshes and paint, all three
ice shortcut shapes, the runtime terrain grid and the placed landmarks.
The game still owns streamed graphics behavior, animated mist and physics.

The finite race crystal field stores its shared local color gradient in
`AtlasCrystalPigment` on the editable 28-vertex crystal mesh. The Blender
surface multiplies that attribute into the original material's base color.
The browser switches the pigment to neutral white on Low, without moving or
adding instances. The rotation, opacity, sorting and terrain clearance
remain on the same authored assets. The layout verifier checks this
attribute as well as all instance transforms.
