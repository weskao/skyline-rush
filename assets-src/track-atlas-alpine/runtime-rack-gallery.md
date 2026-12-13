# Alpine Rail Pass rack snow canopy

`alpine-runtime-rack-gallery.blend` contains the exact opaque race geometry
for the 3.480–3.708 km open-sided snow gallery above the railway.
Its snow slab, retaining wall, twelve posts, and warm fixtures share
the existing left bank's vertex-color material. It does not change
collision, the road, or train motion. Low quality keeps the structure
and omits its small fixtures and warning plates.

The Blender file holds both editable streamed sections at their race
coordinates. These are source assets; the game loads no new GLB.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-gallery
```
