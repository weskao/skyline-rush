# Taipei riverside quay

`taipei-runtime-riverbank.blend` contains 105 editable sections of the
walkway, parapet, amber fittings and level water from 7.040 to 9.560 km.
Coordinates, face winding and colors match the runtime. The `RiverCode`
point attribute retains route distance, lateral offset and surface type.
The Blender preview is static; the race uses one material and draw-range
updates for the cached mesh, with ripples on Medium/High and no downloads
from this directory.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-riverbank.py
```
