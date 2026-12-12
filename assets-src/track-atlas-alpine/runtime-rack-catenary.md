# Alpine rack railway overhead line

The game builds the overhead line from its measured Alpine railway frame. The
two exposed spans, 3.194–3.491 km and 3.697–4.901 km, run into the portal or
snow gallery at each end. The messenger drops below the opening at the
tunnel mouths; offset contact wire, droppers, steel cantilevers and plinths
stay along the uphill railway, outside the asphalt. Low omits this detail.

`alpine-runtime-rack-catenary.blend` is an editable export of the actual 15
merged terrain sections. Vertex paint is under `AtlasColor`; the same
geometry is linked into the portable `alpine-route-layout.blend`.

```sh
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-catenary
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/build-alpine-layout.py
blender -b -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-alpine-layout.py
```
