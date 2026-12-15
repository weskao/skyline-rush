# Alpine Rail Pass rack-rail bed

`alpine-runtime-rack-bed.blend` contains the exact runtime ballast shelf,
two running rails, central rack and sleepers from km 3.180 to 4.920.
The 15 editable sections preserve their world placement and vertex
colors. There is no new collision or race asset download; each section
is baked into the existing left terrain draw.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-bed
```

The road-facing fascia stores `AtlasRackStation` on exactly 872 points in
the 15 existing sections. The Blender material is a static mortar
preview. The game reuses the existing terrain mask and mesh, with
derivative-faded joints using the actual station and elevation.
The rails, sleepers, track alignment, and race collision are unchanged.
