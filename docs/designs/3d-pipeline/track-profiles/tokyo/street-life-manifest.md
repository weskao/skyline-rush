# Tokyo Night Run street-life manifest

These models use original Skyline Rush geometry. The asset briefs document the concept references, Blender masters and build steps. Numbers below are measured on the shipped, decoded GLBs. Dimensions are width × height × depth unless labeled otherwise. Each listed GLB uses Meshopt and embeds zero textures. Concepts and optional showcase clips are indexed in the [art direction](09-street-life-art-direction.md).

| Asset | Shipped geometry and dimension | Placement and verification reference |
| --- | --- | --- |
| TOK-BUS-01 | City bus hull 10.0 m long × 2.49 m wide, 3.30 m overall height. Full/Low 5,056/3,890 triangles, 94,144/86,660 B. | Physical road traffic and a parked copy using the paved left-side bay. [Original six-view study](vehicles/city-bus-turnaround.webp) · [Master notes](../../../../../assets-src/tokyo-bus/asset-brief.md) |
| TOK-YATAI-01 | Ramen cart 3.98 × 2.65 × 2.10 m, 1,236/92 triangles including the separate near mounts. | Sheltered left alley near 637 m and sparse side pavement further along the course. [Stall reference](neighborhood-yatai-stalls.webp) · [Source](../../../../../assets-src/tokyo-yatai/) |
| TOK-YATAI-02 | Oden cart 2.76 × 2.32 × 1.71 m, 796/92 triangles including the separate near mounts. | Right alley near 791 m and scattered side pavement. [Close-up reference](street-details/closeup-yatai.webp) · [Source](../../../../../assets-src/tokyo-yatai/) |
| TOK-TAXI-01 | 4.75 m long × 1.695 m body width, 1.49 m to the roof and 1.645 m to the lit sign. Full/Low 12,316/8,452 triangles, 158,348/133,076 B. | Physical road traffic and a parked copy using the paved right-side bay. [Original six-view study](vehicles/taxi-turnaround.webp) · [Master notes](../../../../../assets-src/tokyo-taxi/asset-brief.md) |
| TOK-VEND-01 | White vending cabinet 0.78 × 1.83 × 0.75 m, 102 triangles. Wide variant 1.59 m wide, 204 triangles. | Façade attachments and side pavement. [Utility reference](street-details/curb-utility-detail.webp) · [Source](../../../../../assets-src/tokyo-yatai/) |
| TOK-IZAKAYA-01 | Frontage 8.28 × 6.71 × 6.39 m, 514/124 triangles before shared accessories. | Setback storefront plots; near lantern and noren mounts use the vendor kit. [Frontage reference](street-details/storefront-kit.webp) · [Master notes](../../../../../assets-src/tokyo-shops/asset-brief.md) |
| TOK-KOBAN-01 | Police box 5.10 × 3.03 × 4.20 m, 178/148 triangles; same-plot procedural fallback costs 96 triangles in two batches. | Left intersection plot at 655 m. [Master notes](../../../../../assets-src/tokyo-shops/asset-brief.md) |
| TOK-RAIL-01 | Commuter car 3.85 × 3.56 × 23.47 m, 538/494 triangles. | Existing elevated, station and deck sections. [Rail scene review](scene-review/rail.webp) · [Master notes](../../../../../assets-src/tokyo-afterdark/asset-brief.md) |
| TOK-STREET-01 | 7 m signal mast, 3.6 m pedestrian signal, 11 m utility pole. Infrastructure pack 4,208 triangles and 73,676 B; crosswalk paint and collision geometry use the existing road systems. | Signal posts, crossing and kerb furniture outside the playable envelope. [Furniture reference](street-details/street-furniture-kit.webp) · [Master notes](../../../../../assets-src/tokyo-street-infra/asset-brief.md) |
| TOK-CONBINI-01 | Frontage 8.28 × 6.71 × 6.46 m, 428/144 triangles, including original 24h lettering and two refrigerator silhouettes. | Existing far sidewalk storefront plots. [Frontage reference](street-details/storefront-kit.webp) · [Master notes](../../../../../assets-src/tokyo-shops/asset-brief.md) |

The 287,388 B shop pack contains 20,763 triangles across both stored LODs. The six Blender storefronts replace the interim Three.js geometry on 23 original plots. See the [model breakdown and matched WebGL views](street-details/shopping-street-variation/README.md#blender-店面與遊戲驗證). The 89,044 B yatai pack contains 3,578 triangles across all pieces and both stall LODs. The 338,896 B Tokyo Afterdark pack contains 18,920 triangles across all its pieces. Pack totals include geometry for alternate pieces and LODs. Per-frame scene totals also include the road, other streamed scenery, vehicles and render passes.

| Asset pack | Shipped GLB directory | Game integration |
| --- | --- | --- |
| Course, elevated rail | [tokyo-afterdark](../../../../../public/models/tokyo-afterdark/) | [Tokyo route kit](../../../../../src/tokyo-scenery.ts) |
| Shops, homes, street furniture | [shops](../../../../../public/models/tokyo-shops/) · [homes](../../../../../public/models/tokyo-homes/) · [infrastructure](../../../../../public/models/tokyo-street-infra/) | [World Tour asset loading](../../../../../src/coast-assets.ts) |
| Station forecourt | [tokyo-station-street](../../../../../public/models/tokyo-station-street/) | [Station trim and clearance](../../../../../src/tokyo-rail-station.ts) |
| Yatai and vending machines | [tokyo-yatai](../../../../../public/models/tokyo-yatai/) | [Yatai placement](../../../../../src/tokyo-yatai-plan.ts) |
| Bus and taxi | [bus](../../../../../public/models/tokyo-bus/) · [taxi](../../../../../public/models/tokyo-taxi/) | [Road traffic](../../../../../src/tokyo-traffic-vehicles.ts) · [Roadside parking](../../../../../src/tokyo-background-traffic.ts) |

## In-game review

The before-and-after views use Chrome WebGL on the same Mac with a pinned chase camera and the moving fleet
disabled for the street comparisons. The phones are Chrome viewport emulation. The race clock and timed pickups
can differ between runs. The separate finish test places the moving fleet on the road beyond the timing stripe.

| View | 0.70 km, shopping street | 4.87 km, railway underpass |
| --- | --- | --- |
| Desktop High, 1440×900 | [Before and after](scene-review/street-life-integration/wide-700.webp) | [Before and after](scene-review/street-life-integration/wide-4870.webp) |
| Phone portrait High, 390×844 | [Before and after](scene-review/street-life-integration/portrait-700.webp) | [Before and after](scene-review/street-life-integration/portrait-4870.webp) |
| Phone landscape High, 844×390 | [Before and after](scene-review/street-life-integration/landscape-700.webp) | [Before and after](scene-review/street-life-integration/landscape-4870.webp) |

[Traffic beyond the finish](scene-review/street-life-integration/finish-traffic.webp) · [Station, yatai, housing and rail in day, night and rain](scene-review/street-life-integration/station-yatai-weather.webp) · [Matched shop and housing details](scene-review/street-life-integration/shop-housing-details.webp) · [Matched station and oden details](scene-review/street-life-integration/station-oden-details.webp) · [Performance results](../../../../performance/tokyo-street-models.md)

The shop detail comparison covers ramen and soba noren/signage, shutter-side planting and arcade lanterns.
The housing comparison shows the new alley utility poles and the AC and planter details. The shop and
vendor props reuse the [yatai Blender master and generator](../../../../../assets-src/tokyo-yatai/), and the
poles reuse the [street furniture pack](../../../../../assets-src/tokyo-street-infra/). The placement checks are in
[shops](../../../../../tests/tokyo-shops-plan.test.js), [homes](../../../../../tests/tokyo-homes.test.js),
[infrastructure](../../../../../tests/tokyo-street-infra.test.js) and [yatai](../../../../../tests/tokyo-yatai-plan.test.js).

The second storefront pass reuses round lanterns on the 804 m arcade, a taller planter by the 835 m shutter and
the short noren and menu board at the 5.066 km soba shop. The [same-camera comparisons](scene-review/street-life-integration/staggered-storefronts.webp)
show before on the left, after on the right. The arcade and shutter use Medium; the soba shop uses High.
[Runtime sockets](../../../../../src/tokyo-yatai-plan.ts) and [clearance checks](../../../../../tests/tokyo-shops-plan.test.js) cover all three sites.

### Traffic vehicle dimensions

The bus body width follows the [Isuzu Erga low-floor bus](https://www.isuzu.co.jp/museum/tms/2007/pdf/tms2007.pdf#page=8).
The taxi body width follows the [Toyota Crown Comfort](https://www.toyota.co.jp/jpn/company/history/75years/vehicle_lineage/car/id60005626/).
Widths exclude mirrors. The model proportions used in the game are measured from both exported LODs.

| Model | Body width (before → after) | Overall length | Height | Wheelbase |
| --- | ---: | ---: | ---: | ---: |
| Bus | 2.600 → 2.490 m | 10.370 m | 3.296 m including rooftop equipment | 5.220 m |
| Taxi | 1.830 → 1.695 m | 4.747 m | 1.491 m roof, 1.645 m with roof sign | 2.770 m |

[Matched WebGL comparison](scene-review/street-life-integration/vehicle-body-width.jpg) shows the front views before and after, with wet-road views of the final models. The [model and collision checks](../../../../../tests/tokyo-traffic-vehicles.test.js) use the same body width for both LODs and the fallback. Chrome on desktop and emulated portrait and landscape views checked moving traffic, parked bays, tyre contact, and collisions at the finish.

### First alley curb

The left curb at 621.8 m has a 5.2 m slotted drain and a 2.8 m tubular guardrail with exposed base bolts. The
drain sits outside the 11.05 m road envelope, and the rail leaves the side lane open. High adds one draw and
472 triangles. The matched samples used the same 17 infrastructure draws on Medium and 14 on Low.

[Corner reference](street-details/closeup-street-corner.webp) · [Blender generator](../../../../../assets-src/tokyo-street-infra/build.py) · [Shipped GLB](../../../../../public/models/tokyo-street-infra/tokyo-street-infra.glb) · [Runtime placement](../../../../../src/tokyo-street-infra-plan.ts) · [Placement and tier regression](../../../../../tests/tokyo-street-infra.test.js)

Chrome WebGL, High, rain, 1440×900. The upper image is the earlier curb. [Approach](scene-review/street-life-integration/alley-curb-approach.webp) · [Reverse](scene-review/street-life-integration/alley-curb-reverse.webp)

## What's New gameplay collage

The Tokyo Afterdark rebuild highlight uses a [single bilingual WebP](../../../../../public/whats-new/tokyo-afterdark-rebuilt/tokyo-afterdark-rebuilt.webp), with no text baked in. It combines native 1280×720 High-quality night race captures from `3c0b95dfd`, not the concept boards: tower approach (3.640 km), the shopping-street crossing (camera at 0.695 km), lit rail underpass (5.000 km), and the residential B shortcut (7.750 km). The capture used the existing `scripts/capture-tokyo-relief.mjs` setup with the gameplay HUD hidden. No buildings, road geometry, lighting or vehicles were repainted or generated for the announcement.
