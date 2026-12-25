# 東京夜行 · 日式街區參考圖

這組 ImageGen 概念圖取材於當代東京的日常街區。住宅、窄巷、商店街與站前沿著同一套路緣、人行道與臨街門面銜接。圖像可用來決定房型、用色、燈光與視線。精確里程、彎道和地標位置以[賽道路線規劃](../../phases/task-8e-tokyo-neighborhood-revision.md)為準。

| 檔案 | 尺寸 | 用途 |
| --- | --- | --- |
| [鳥瞰總覽](neighborhood-aerial.webp) | 1536 × 1024 | 住宅街、路口、工區、鐵塔廣場、鐵道和終段的關係 |
| [住宅巷口與路口](neighborhood-scramble-crossing.webp) | 1536 × 1024 | 住宅門口、人行道、燈號與沿街店面如何銜接 |
| [工區 S／U 彎](neighborhood-construction-s-u.webp) | 1536 × 1024 | 工區內島、反光導引和外側鐵塔廣場 |
| [車站與鐵塔雙視圖](neighborhood-rail-and-tower.webp) | 2172 × 724 | 站前通勤線索、高架下穿與完整鐵塔輪廓 |
| [選擇賽道封面原圖](neighborhood-chooser-source.webp) | 2087 × 753 | 日式住宅街接沿街店面與雨夜賽道，完整東京鐵塔入鏡 |
| [選擇賽道封面候選](neighborhood-chooser-candidate.jpg) | 1136 × 410 | 依既有經典賽道卡尺寸輸出的 JPEG，供後續比對 |
| [現行小地圖](06-route-plan.svg) | SVG | 遊戲路線、青藍充電路及 A／B 琥珀色虛線捷徑 |

五張 PNG 都保留所選 ImageGen 輸出的原始尺寸與位元組。封面 JPEG 採用等比縮小和置中裁切。[場景圖集](concept-references.md)記錄本版 Blender 夜景。

## 東京夜行 · 日常街景與交通

新增三張 1536 × 1024 原始 ImageGen PNG，以上方住宅巷口與路口圖為風格參考，延續藍調雨夜、濕地倒影、暖色店面及當代東京的生活尺度。

| 檔案 | 主要建模參考 |
| --- | --- |
| [東京路線巴士與候車站](neighborhood-city-bus.webp) | 綠白低地板巴士、渋谷駅 LED 方向幕、候車亭、站牌、車門、車窗與路側停靠區 |
| [拉麵與關東煮屋台](neighborhood-yatai-stalls.webp) | 移動式屋台、暖簾、燈籠、木凳、金屬料理台與蒸氣 |
| [計程車與日常商店街](neighborhood-street-life.webp) | 日式計程車、自動販賣機、便利商店、居酒屋、自行車架、植栽與連續人行道 |

這些圖僅供街景構件、材質、照明和未來動畫製作參考，並非實際遊戲截圖或已完成的 3D 資產。建置時將車輛和攤販置於主競速車道以外，維持既有賽道路線、碰撞、視距及觸覺鋪面通行空間。巴士和攤販的動態可分別參考車輪、方向燈、蒸氣與暖簾；本次不含影片或執行期動畫。

[東京夜行專屬交通車六視角建模參考](vehicles/README.md)：日式低地板巴士與黑色計程車。

## 高低差與接地細節

這兩張 1536 × 1024 圖由 ChatGPT ImageGen 補繪，供材質、構件和照明取樣。坡度、道路淨寬與支線高程以[施工彎縱剖面](10-construction-tower.svg)和[捷徑縱剖面](09-shortcut-details.svg)為準。

- [施工彎坡面與內側工區](detail-construction-grade.webp)呈現沿坡路緣、截水溝、擋土牆、工區平台、反光板和琥珀色工作燈。
- [捷徑 B 高架接地](detail-shortcut-b-viaduct.webp)呈現低高差橋面、伸縮縫、護欄、排水和下層街廓。

<details>
<summary>補繪提示詞</summary>

施工彎

> Use case: precise-object-edit. Create a photoreal Blender modeling reference for the original Skyline Rush Tokyo Afterdark track, horizontal 3:2. Image 1 is the editable project-render target: keep its elevated oblique approach, sweeping racing-road bend, four continuous lanes, crane on the inside right, and entire full-height red-white tower on the outer left. Image 2 guides architectural scale, blue hour and wet materials. Refine the construction side of the curve so the existing descent is readable in 3D: low flush curb and grated drainage follow the road grade, outside sidewalk and planting form stepped levels beyond the curb, inner crane and shed use graded concrete platforms separated from racing lanes by a continuous steel-gray zinc fence, a low retaining stem wall with form ties, fine rail, restrained red/white reflector boards and a few ochre work lamps. Model the useful transitions at curb height, including an expansion joint where grade changes and a narrow rain gutter. Blend in coherent warm local Japanese shops, shallow wood shutters, individual roofs and low planting, no giant billboards. Damp blue-gray pavement with restrained specular, amber working lights, blue hour sky, no cars or pedestrians on track, no overlays, words, branding, arrows or measurement labels. Keep the same major 3D geometry and direction of travel as image 1. An aesthetic reference for details, not a technical survey.

捷徑 B

> Use case: precise-object-edit. Produce a photoreal Blender reference of shortcut B in the original Skyline Rush Tokyo Afterdark track, horizontal 3:2. Image 1 is the rendering to develop: keep the single two-lane left-bending shortcut ramp, driver-height travel direction and narrow racetrack boundaries, preserve the left-curving silhouette and unobstructed racing deck. Image 2 is visual vocabulary only for concrete steel weathering, tactile urban infrastructure and cool wet Tokyo blue hour. Use a mildly more oblique low three-quarter angle from the right shoulder so the change in height is visible at human eye level. This is a local shallow rise over an adjacent lower main road, only about 4 m at maximum, with retaining wall at grade and simple structural support where the gap is open. Show believable concrete parapets, an asphalt expansion joint, galvanized low crash rails, faded width and merge markings, restrained warm reflector lamps, grates and dark damp concrete. Visible neighborhood below with low buildings contrasting with the modest elevated deck. No big aerial motorway, separate flyover, added railway, beams blocking road, artificial neon, labels or icons. The ramp must feel naturally driveable with consistent grade and direct rejoin, no jump. One image with a readable local detail, design reference only.

</details>

## 街景密度對照

第二輪依[鳥瞰總覽](neighborhood-aerial.webp)、[車站與鐵塔雙視圖](neighborhood-rail-and-tower.webp)和[捷徑 B 高架接地](detail-shortcut-b-viaduct.webp)補齊留白最大的路段。新增物件全部重用既有 kit 的街屋、暖簾店和自行車架，每排輪替三種門面並帶個別縮放，每七格留一個巷口。

| 路段 | 參考圖依據 | 補上的街景 |
| --- | --- | --- |
| 鐵道下穿 4.88–5.30 km | 站前通勤街與高架下的低層店面 | 兩側路緣連續窄面寬街屋，中畫質保留隔一棟的較疏街牆 |
| 捷徑 B 主線 7.15–8.15 km | 鳥瞰圖的住宅街廓 | 主線兩側街牆；架空線延伸到這段 |
| 捷徑 B 高架兩側 | 高架接地圖的下層街廓 | 住宅站在橋下街面，兩端都不懸空，避開分流口與主線路緣 |
| 工區後街 3.79–4.48 km | 工區 S／U 彎圖的內島外緣 | 廠房與吊車後方、平台上的一排面向賽道的住宅 |
| 鐵塔廣場之後 4.17–4.62 km | 雙視圖的外側街廓 | 外側路緣街牆接回，鐵塔廣場本身保持開闊 |
| 商店街 | 住宅巷口圖的店前單車 | 每三家暖簾店旁一組自行車架（僅高畫質） |

自動販賣機與排水沿用既有的路旁道具和路面網格，低畫質的程序化街景不變。

## 生成提示詞

### 空拍總覽

[生成原圖](neighborhood-aerial.webp)

Landscape native 1536×1024 production concept for original Skyline Rush track Tokyo Afterdark, current-day Tokyo at blue hour immediately after rain. Photoreal architectural visualization with the composition and readable surfaces of a premium racing game. A coherent ordinary Japanese urban ward: asymmetrical narrow plots, several two-storey detached homes with charcoal kawara tile or standing-seam pitched roofs, light plaster with dark timber screens, small concrete block garden walls with planters and recessed entries, compact steel utility poles and disciplined overhead service wires along the local streets, then three- to six-storey cream tile and concrete mixed-use buildings with shallow recessed retail and simple Japanese noren. Street-facing doors and windows, sidewalk with tactile yellow paving at crossings and side streets, silver pedestrian guardrails and drainage channels form a continuous believable transition from homes through alleys into neighborhood shops and the broad race road. Modest warm natural shop and apartment light over cool blue wet pavement, with restrained amber, red and cyan as local accents. Use sparse legitimate short Japanese lettering only where specifically requested, no brands, no UI, no captions, no fake lettering, no futuristic cyberpunk megacity, no fantasy pagodas or torii added, no repeated pasted houses, no crowds or vehicles in the playable lanes. Streets are cleanly connected; keep the clear main racing lanes wide, props outside the kerbs, and no road ends terminating at barriers or buildings except a normal side-street T junction. Render as one polished, believable place with real-scale modular elements, readable where building meets pavement. Shot 1: oblique aerial architectural survey, wide landscape, from above the residential quarter, with the full continuous stylized course visible diagonally across the urban fabric without map labels. In scene / racing order foreground a broad zebra scramble crossing opening from narrow homes and shopping streets, middle a shallow S flowing into a broad 180-degree U around an amber construction island, warm orange-vermilion Tokyo Tower as the principal vertical landmark placed on the outside-left plaza beside that U around 40% along the route, later a pale commuter train and its overpass, then a final open boulevard continuing into the far city. Tower should be recognizably Tokyo Tower with its characteristic splayed red/white steel lattice legs, two observation platforms and thin broadcast antenna. It is clearly in the middle of the scene beside the turn, on its own walkable plaza and nowhere near the distant finish. Show several side streets clearly connecting residential lots with the shops, race sidewalks and station. Let residential rooflines, plot boundaries and street continuity occupy the lower half, not the night sky. No posters or labels.

二次調整保留街廓和路線構圖，把視點稍微拉遠，補足鐵塔尖端上方的天空。

Use case: precise-object-edit. Input image is the edit target, a wide cinematic architectural shot of Tokyo Afterdark. Pull the camera back slightly and give the composition a band of real blue-hour sky at the top. Preserve the current street topology, crosswalk in foreground, gently curving road, worksite island, small Japanese residential houses on the left and the railway in the distance, normal Japanese neighborhood scale and wet-blue-hour rendering. The Tokyo Tower red-white antenna tip is clipped at the top in the input. Show the entire authentic Tokyo Tower and its base on its left-side midcourse plaza, with 7–10% of clear sky above the full antenna. Place it in the same relative position to the land and road. Preserve the residential lane, sidewalk, garden walls and retail street junction in the foreground. No border, UI, lettering, watermark or vehicles on the main race road. Landscape photograph-like concept art.

### 住宅巷口與行人穿越道

[生成原圖](neighborhood-scramble-crossing.webp)

Landscape native 1536×1024 production concept for original Skyline Rush track Tokyo Afterdark, current-day Tokyo at blue hour immediately after rain. Photoreal architectural visualization with the composition and readable surfaces of a premium racing game. A coherent ordinary Japanese urban ward: asymmetrical narrow plots, several two-storey detached homes with charcoal kawara tile or standing-seam pitched roofs, light plaster with dark timber screens, small concrete block garden walls with planters and recessed entries, compact steel utility poles and disciplined overhead service wires along the local streets, then three- to six-storey cream tile and concrete mixed-use buildings with shallow recessed retail and simple Japanese noren. Street-facing doors and windows, sidewalk with tactile yellow paving at crossings and side streets, silver pedestrian guardrails and drainage channels form a continuous believable transition from homes through alleys into neighborhood shops and the broad race road. Modest warm natural shop and apartment light over cool blue wet pavement, with restrained amber, red and cyan as local accents. Use sparse legitimate short Japanese lettering only where specifically requested, no brands, no UI, no captions, no fake lettering, no futuristic cyberpunk megacity, no fantasy pagodas or torii added, no repeated pasted houses, no crowds or vehicles in the playable lanes. Streets are cleanly connected; keep the clear main racing lanes wide, props outside the kerbs, and no road ends terminating at barriers or buildings except a normal side-street T junction. Render as one polished, believable place with real-scale modular elements, readable where building meets pavement. Shot 2: street-level oblique 28 mm camera from the edge of a broad four-lane zebra scramble crossing around the first kilometre. From lower left show a believable connected sequence within the frame of house front door and timber fence, sidewalk drainage channel, a narrow side street junction with overhead utility wires, then warm ramen counter under dark indigo noren, an older two-story shop and compact five-story local retail apartments alongside the crossing. Opposite curb use recognizably Japanese horizontal signal lights, yellow tactile paving and silver rail. A modest white vertical sign can read exactly ‘そば’, a second small sign ‘喫茶’; no other prominent text. Clean wet road in full perspective, stripe scale clear, darker navy sky limited to upper quarter. Landmark distant optional and do not add another giant lattice object; housing to street continuity is the shot's primary subject.

### S／U 彎、工區和鐵塔廣場

[生成原圖](neighborhood-construction-s-u.webp)

Landscape native 1536×1024 production concept for original Skyline Rush track Tokyo Afterdark, current-day Tokyo at blue hour immediately after rain. Photoreal architectural visualization with the composition and readable surfaces of a premium racing game. A coherent ordinary Japanese urban ward: asymmetrical narrow plots, several two-storey detached homes with charcoal kawara tile or standing-seam pitched roofs, light plaster with dark timber screens, small concrete block garden walls with planters and recessed entries, compact steel utility poles and disciplined overhead service wires along the local streets, then three- to six-storey cream tile and concrete mixed-use buildings with shallow recessed retail and simple Japanese noren. Street-facing doors and windows, sidewalk with tactile yellow paving at crossings and side streets, silver pedestrian guardrails and drainage channels form a continuous believable transition from homes through alleys into neighborhood shops and the broad race road. Modest warm natural shop and apartment light over cool blue wet pavement, with restrained amber, red and cyan as local accents. Use sparse legitimate short Japanese lettering only where specifically requested, no brands, no UI, no captions, no fake lettering, no futuristic cyberpunk megacity, no fantasy pagodas or torii added, no repeated pasted houses, no crowds or vehicles in the playable lanes. Streets are cleanly connected; keep the clear main racing lanes wide, props outside the kerbs, and no road ends terminating at barriers or buildings except a normal side-street T junction. Render as one polished, believable place with real-scale modular elements, readable where building meets pavement. Shot 3: slightly elevated 3/4 wide chase-angle looking from the S-bend exit into an amber-lit U-turn wrapping a localized construction island. Put recognizable vermilion-white Tokyo Tower on the left outer plaza beyond the exit as the focal landmark, complete tip and base, with warm illuminated decks. Real fenced construction with one yellow crane, site shed, convex safety mirrors and chevron panels stays on the inside paving. Across the outer curb visibly connect two-storey Tokyo houses and their planted concrete-block walls to a compact conbini-like unbranded shop and a narrow local street; mid-rise tiled apartments behind. Keep the continuous S approach and visible part of 180-degree driveable return separated from the homes by realistic kerb and sidewalk. Cool rain-night blue with a few amber perimeter work lights and recognizable Japanese details; no signs required, no game car, isolate the shape of the racing corridor visually.

### 站前與東京鐵塔駕駛視角

[生成原圖](neighborhood-rail-and-tower.webp)

Landscape native 1536×1024 production concept for original Skyline Rush track Tokyo Afterdark, current-day Tokyo at blue hour immediately after rain. Photoreal architectural visualization with the composition and readable surfaces of a premium racing game. A coherent ordinary Japanese urban ward: asymmetrical narrow plots, several two-storey detached homes with charcoal kawara tile or standing-seam pitched roofs, light plaster with dark timber screens, small concrete block garden walls with planters and recessed entries, compact steel utility poles and disciplined overhead service wires along the local streets, then three- to six-storey cream tile and concrete mixed-use buildings with shallow recessed retail and simple Japanese noren. Street-facing doors and windows, sidewalk with tactile yellow paving at crossings and side streets, silver pedestrian guardrails and drainage channels form a continuous believable transition from homes through alleys into neighborhood shops and the broad race road. Modest warm natural shop and apartment light over cool blue wet pavement, with restrained amber, red and cyan as local accents. Use sparse legitimate short Japanese lettering only where specifically requested, no brands, no UI, no captions, no fake lettering, no futuristic cyberpunk megacity, no fantasy pagodas or torii added, no repeated pasted houses, no crowds or vehicles in the playable lanes. Streets are cleanly connected; keep the clear main racing lanes wide, props outside the kerbs, and no road ends terminating at barriers or buildings except a normal side-street T junction. Render as one polished, believable place with real-scale modular elements, readable where building meets pavement. Shot 4: two uncropped equal side-by-side driver-height vignettes on one landscape reference sheet, no lettering above or frame labels. This is the same Japanese neighborhood and the same lens, night air and grey-blue rain. LEFT panel rail and local street around kilometre 4.9: straight road under an overhead riveted steel rail deck with low concrete piers outside both shoulders, pale commuter train with a jade stripe, warm ribbed underside, a canopy station stair with stairs actually visible, small lantern kiosk, tactile paving, bicycle rack and a connecting residential side street with modest modern Japanese homes. RIGHT panel Tokyo Tower approach around 3.6 km: full recognizable warm red/white steel lattice Tokyo Tower with open X bracing, two observation decks and thin spire standing on its independent outer-left paved plaza around the 4.02 km bend. Residential and shop row creates a coherent sidewalk and simple frontage on the opposite edge, with road curving visibly beside the base. Tower is the dominant but complete silhouette; sharp readable outlines and base separated from the asphalt. No finish banner. If needed a small station direction sign may read exactly ‘駅’ in the rail panel only. Keep horizons aligned, no blended boundary between views.

### 選擇賽道封面

Use case: stylized-concept. Create a panoramic cinematic Japanese neighborhood at rainy blue hour for the vehicle-free Tokyo Afterdark race selection thumbnail in the fictional Skyline Rush game. Required final card ratio 1136:410 (2.77:1). If the native canvas is 1536×1024 or any taller landscape, compose EVERY essential detail inside its central 52% of height. Upper and lower extra area may be natural sky and asphalt to crop; no black bars or borders. Use a broad eye-level wide shot with distant horizon around vertical center. Japanese everyday design across the whole scene: detached two-storey Tokyo homes with charcoal tiled pitched roofs, ivory siding, dark wooden screens, concrete block garden walls and small magnolia/potted foliage, visibly linked by one narrow intersecting alley and sidewalk to individually varied three- to five-storey mixed-use shops, warm noren storefronts, slim utility posts, overhead service wiring, ordinary silver pedestrian railings, tactile paving and a precise zebra crossing. The empty wet main street bends to the right past a distinct left-side paved plaza. Recognizable red-white Tokyo Tower stands behind the plaza in the middle distance, around horizontal 42%, 30% of the native image height maximum from plaza base to antenna so the ENTIRE red lattice tower fits inside center crop, with quiet indigo sky space above its antenna inside the crop. Dark blue and damp asphalt, natural amber storefront glow and crimson tower accents, selective cyan. Modern Tokyo domestic scale with old and new architecture integrated realistically, lovingly observed and equivalent to a good grounded architectural night photograph. The rail structure, if glimpsed in distance, stays a small secondary trace well past the tower, with no bridge dividing the thumbnail. Keep complete silhouette readable even at a very small size and realistic depth. No vehicle of any kind, people, brand, readable embedded text, race text, game UI, watermark, frame, blossom festival props, shrine gate or generic cyberpunk. This is one uninterrupted scene, no panels.

## 新增街景與近照建模參考（2026-12-07）

- [街景與細部物件圖像索引](street-details/README.md)：8 張新增街景、模型造型參考與近照。
- [東京專屬交通車](vehicles/README.md)：巴士方向幕修正版與不透明車窗計程車六視圖。
