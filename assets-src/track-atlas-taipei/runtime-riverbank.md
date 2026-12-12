# Taipei riverside quay

`taipei-runtime-riverbank.blend` contains 133 editable sections of the
walkway, parapet, amber fittings and level water from 7.040 to 10.220 km.
Coordinates, face winding and colors match the runtime. The `RiverCode`
point attribute retains route distance, lateral offset and surface type.
The Blender preview is static; the race uses one material and draw-range
updates for the cached mesh, with ripples on Medium/High and no downloads
from this directory.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-riverbank.py
```

A second, low parapet follows the right curb after the tunnel. It keeps the
original water-edge wall and level river intact. Road-facing amber inserts
share the same material and streamed index range; bus shelters, shop entries
and periodic access points remain open. In the mesh attribute `RiverCode`,
`5` identifies nearby stonework and `-2` identifies the amber faces.


The stepped jade skyline anchor on the opposite bank follows the supplied
concept silhouette, not real building measurements. Its eight surrounding
shelves, shoulders and cap are editable in the section anchored at 8.816 km.
`RiverCode` 6 is its glazed facade and 7 is its crown and stone bands.


The terminal extension begins exactly at 9.560 km and keeps the previous
water elevation and shore join. It extends only the outer wall, promenade
and water beyond the finish. The near-road rail, gate, lane markings,
collision and original braking runout remain unchanged.
