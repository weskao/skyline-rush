# Alpine Rail Pass · continuous slopes

The standalone `alpine-runtime-slope-banks.blend` contains the exact two
terrain banks from each 120 m race chunk through the runout: 176 editable
meshes. The exported stream rows have no road, rails, walls or signs; those
are separate assets in the portable course layout. The original race frame,
collision and all approach widths are unchanged.

`AtlasColor` carries the baked terrain palette; `AtlasAlpineSlope` is the
same point mask used for exposed granite and gentle frost relief in the game.
The Blender material has a lightweight preview of the mask. The game adds its
own derivative-faded fine strata on the existing terrain draw, not a
downloaded texture. The portable file imports both slope banks without links.

The left bank at 8.430–9.060 km carries a tapered slate tint on its two
middle slope rings. The road shoulder and high snow ring retain their
original colors. The native verifier checks all 176 banks against the
runtime vertex positions, face winding, palette and rock mask.

To rebuild with Node 22.18+ and Blender 4.3+:

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-alpine/build-runtime-slope-banks.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
