# Coastal Horizon race terrain

`coastal-headland-bay-race.blend` is an editable authoring snapshot of the
terrain actually drawn by the race. It includes both banks of the windward
headland, seawall approach and sheltered bay, continuing into the finish
runoff. Its collections contain the original 120 m segments, world placement
and baked vertex color; this is not a new game download.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-headland-bay.py
```

The file is terrain only. It does not replace the four station GLBs, the
asphalt and guardrail meshes, physics, or the visual review checklist.

### Lighthouse approach

Both archives contain 12 editable banks around the lighthouse approach.
The dry inland bluff eases down only across 1.340–1.700 km; its road shoulder
and seaward bank retain their original height. The geometry is the same
streamed mesh that the game uses. The warm ochre strata, dark seams
and olive ground cover across 1.260–1.850 km are baked as native vertex colors.
The fine anti-aliased rock grain is part of the shared runtime material, not
a baked image, a new mesh or a Blender shader dependency.

From 1.440 to 1.800 km the finite Medium/High race adds a continuous rock
shelf under the lighthouse compound. The approach archive preserves the
terrain; the portable route layout also includes the exact raised runtime
compound as 66 editable parts with five shared paints. Low quality and
Endless retain the original landmark placement and terrain. Neither file
adds a collision surface or a second runtime terrain draw.


### Windward headland rockfall net

Four opaque lattice panels on the inland cliff are sampled directly on the
race terrain triangles, with pale tension plates kept clear of the road.
Both archives preserve the editable lattice geometry on the four affected
bank objects. The race submits them in the existing finite Medium/High
bank draw, with no separate material pass, simulation or obstacle.

### Seaward sheltered-bay path

Thirty editable shore mesh chunks carry the same absolute distance and lateral
coordinate pairs as the game. They use the named `AtlasCoastalPath` UV layer.
The native material previews the same narrow curve and faded endpoints without
moving vertices. Screen-space anti-aliasing of the path edge is runtime-only.
The portable route layout includes the same layer and needs no external links.

### Seawall weathering

Both standalone banks and the portable route bake the finite race palette
from 4.550 to 6.560 km. The wet mineral bands sit on the original slope
vertices, fade through the stream boundaries and do not change the shoulder
contour, mesh topology or standalone seawall material.


### Inland retaining face

Three continuous inland cuts (4.920–5.160, 5.520–5.760, and 6.240–6.600 km)
add a sloped concrete face with dark expansion seams. The seven editable bank
sections share the runtime geometry and colors, preserve the existing
inland bank beneath, and do not change the offshore seawall or crest
animation. The race uses only the existing finite Medium/High terrain draw.

### Offshore natural rock arch

The portable route layout includes the 5.060 km finite-race arch as one
editable mesh with the original anchoring distance, runtime vertex colors
and both feet below the fixed sea level. Low quality and Endless retain
the legacy landmark. The terrain-only archive is unchanged.

### Sheltered bay verge markers

`coastal-runtime-bay-posts.blend` holds 29 short painted waymarkers in
15 editable route sections. They hug the inland verge outside the road,
leaving an opening at the existing buoy. The seaward path remains unchanged. The race packs the posts into the existing opaque
bank draw with no textures. Low quality and Endless keep the old bank.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-bay-scrub.py -- --posts
```


## 背風灣崖腳

`coastal-runtime-bay-bluff.blend` 是從遊戲同一批岸坡三角面擷取的 33 段海側崖腳。每段以現有外側崖口為頂點，旁邊兩段共享岩腳座標；原海線、上層岸坡、沙徑與草地保留在各自來源。這份原檔不額外下載到遊戲，`coastal-route-layout.blend` 已把它收進可編輯全線。

從專案根目錄重建並驗證：

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-tidal-bluff.py -- --bay
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-coastal-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/verify-coastal-layout.py
```
