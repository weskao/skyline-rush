# 東京夜行 · 商店街多樣化參考圖

本批為 2026-12-09 新增的美術概念參考，不取代原有 [商店街](../shopping-street.png)、[店面模組](../storefront-kit.png) 或 [屋台、居酒屋精修](../model-details/README.md)。延續原有半寫實 3D 雨夜、深藍天色、濕柏油、冷暖光及日本生活街景。僅供 Blender 建模及場景配置，不直接載入玩家的遊戲資產包。

| 檔案 | 參考用途 |
| --- | --- |
| [station-front-shopping-street.webp](station-front-shopping-street.webp) | 現代站前街：藥局、麵包店、咖啡店、花店、便利商店；不同層高、玻璃面及退縮入口 |
| [showa-shotengai-street.webp](showa-shotengai-street.webp) | 昭和風老街：烤雞串、喫茶、古書店、青果店、閉店鐵捲門及巷口；不同材質、屋簷、明暗節奏 |
| [railway-underpass-shopping-street.webp](railway-underpass-shopping-street.webp) | 鐵道高架下商街：依柱跨配置各異的餐飲、修理店、售貨亭和設備；高架結構保持原有淨距 |
| [shopfront-variation-model-sheet.webp](shopfront-variation-model-sheet.webp) | 六種店型的正面與斜視參考，供共用構造與獨特輪廓建模 |

## 後續實作規格

- 現有商店配置來自 `src/tokyo-shops-plan.ts`，商店區間為 540–880 m 與 4620–5300 m；以各區可替換的地塊、軌道／道路淨距及遊戲攝影機為準。高架下概念只在實際可用的退縮地／柱跨配置，不為圖板改變鐵道或道路拓撲。站前現代風與老街風可依實際地塊作區域區分，不將圖中任意建物位置當作工程座標。
- 優先深化既有 `assets-src/tokyo-shops/tokyo-shops.blend`、`assets-src/tokyo-shops/build.py`、`src/tokyo-shops-manifest.ts`；避免一套平行資產系統。保留現有拉麵、居酒屋、蕎麥、便利商店、交番、鐵捲門與雨棚的美術成果。
- 打破固定店型循環及連續同樣屋頂／樓高：採用可重用的底層門面、窗戶與屋頂輪廓變體；變化立面寬度、退縮、材質、暖色／白色光及開閉店狀態。招牌文字以日文原意校對，不使用真實品牌；以圖板作美術參考而非精準圖寸，錯字不得照抄。
- 保持人行通道和導盲磚連續，不把招牌、腳踏車、盆栽、攤位、雨棚支柱伸進車道；保留碰撞、地鐵、路線、既有交通與捷徑行為。
- 中／高／Ultra 依現有 LOD、共享材質及批次載入；Low 維持程序式 fallback。避免大量個別點光源、新貼圖下載、重複 meshes 和持續額外更新。先檢查現有 manifest 的預算，新增細節以共享幾何、材質、頂點色及 emissive 為主。
- 用配置、資產清冊、GLB 幾何／LOD、道路淨距回歸測試及相同里程實際 WebGL 截圖完成驗證，再標記遊戲實作完成；保留手機效能驗收。

參考圖由 ChatGPT ImageGen 產出；詳細提示詞見 [prompts.md](prompts.md)。

## 六款獨立店面細部圖與實作交接

- [六款獨立細部圖索引](shopfront-details/README.md)：正面、側背面、細部構造與可重用配件。
- [生成提示詞](shopfront-details/prompts.md)。
- [Blender 建模、東京街景密度與 TDD 實作交接 Prompt](implementation-prompt.md)：依段落密度、地塊、淨距及 LOD 規劃。

## Three.js 遊戲過渡實作（`9f8d58f2`）

- [實作、密度與效能測量](threejs-implementation.md)
- [六種過渡模型離線幾何檢視](threejs-shopfront-review.webp)（非 WebGL 實拍）。
## Blender 店面與遊戲驗證

六種店面由同一份 Blender master 匯出。圖中依序為便利商店、藥局、喫茶、青果、古書店、麵包店。店面朝向及淨距以實際地塊驗證，日文字形已烘焙成幾何。[資產規格與重建命令](../../../../../../../assets-src/tokyo-shops/asset-brief.md#blender-shopping-street-variants)

[![六款正式 GLB 的正面斜視](blender-glb-models.webp)](blender-glb-models.webp)

| 店面 | 依細部圖補足的構造 | High / Medium 三角面 |
| --- | --- | ---: |
| コンビニ | 藍白燈箱、連續上層窗帶及百葉、退縮冷藏架、門框與門前回收箱 | 1,345 / 633 |
| 薬局 | 灰藍磚縫延伸至側牆、十字燈箱、布棚支架、櫥窗與陳列架 | 1,814 / 768 |
| 珈琲 | 窗洞拱磚、瓦面與簷溝、木門和窗框、後退木櫃檯與座凳 | 2,064 / 866 |
| 八百屋 | 木格與瓦頂、綠色垂邊布棚、木箱與前後深度不同的青果陳列 | 2,573 / 939 |
| 古本 | 門側捲門及金屬肋、鏽色棚、攀藤、室內層架與路側書架 | 1,980 / 588 |
| パン | 紅色招牌與雨棚、麵包展示、陽台與屋頂欄杆、兩段落地外梯及接門平台 | 2,471 / 975 |

Chrome WebGL 配對畫面左列為 `9f8d58f2`，右列為 Blender 版本。由上至下為 610 m 追車與喫茶近景、4,780 m 追車與麵包店近景。交通與撿拾物在定點對照時暫停，近景使用同一遊戲場景的檢視攝影機。Desktop High 另通過兩處行進畫面；Chrome 手機直向 Medium 和橫向 Ultra 測試覆蓋兩區，並驗證 Daylight、Low、商店 GLB 缺檔及地標 GLB 缺檔。

[![正式遊戲的兩區追車與店面近景對照](blender-gameplay-comparison.webp)](blender-gameplay-comparison.webp)

在 540–880 m 保有 24 個可用地塊，其中 7 個為變體。左右各 12 個，最大同側間隔為 80／61 m，每百公尺共 7.1 個。在 4,620–5,300 m 保有 38 個，其中 16 個為變體。左右各 19 個，最大同側間隔為 132／102 m，每百公尺共 5.6 個。兩區同側相鄰店型的重複數為零。High／Ultra 保留 23 個原定朝向與座標，Medium 保留 14 個。兩個 LOD 的實際幾何均檢查與車道、人行道、側街及鐵道設施的淨距。

下表是上述 Chrome 鏡位的可串流店面成本，包含店面層內實例，未計其它場景、視錐剔除與反射 pass。壓縮 GLB 從 85,388 B 增至 287,388 B，含七個原件與六個新店型的兩套 LOD，共 20,763 個儲存三角面及零貼圖。以 mesh cache 共用幾何，店面每個 LOD 有兩種共用材質。

| 鏡位 | 畫質 | 批次，舊 → 新 | 實例三角面，舊 → 新 |
| --- | --- | ---: | ---: |
| 535 m | Medium | 16 → 16 | 2,758 → 3,280 |
| 610 m | High／Ultra | 22 → 22 | 18,904 → 22,550 |
| 4,780 m | Medium | 20 → 20 | 9,478 → 10,382 |
| 4,780 m | High／Ultra | 24 → 24 | 37,959 → 41,851 |

從相同場景的 Chrome `requestAnimationFrame` 取樣 18 幀，Desktop High 在 610 m 的 p50/p95 前後均為 16.7/16.8 ms。在 4,780 m，p50 前後為 16.7 ms，p95 為 33.3/33.4 ms。這些短樣本只有整體幀間隔。GPU 計時、長時間幀穩定、手機實機與熱效能仍待驗收。

重現遊戲畫面時先執行 `pnpm run build`，再設定 `TOKYO_SHOP_SHOTS` 指向已建立的目錄並執行 `pnpm exec playwright test tests/tokyo-shops-browser.spec.js`。模型與地塊回歸見 `tests/tokyo-shop-variants.test.js`、`tests/tokyo-shops-fidelity.test.js`。

## 依六張細部圖精修店面

以 `4f73b7c2` 的 Blender 版本為比較基準。兩區仍為 23 個 High／Ultra 及 14 個 Medium 的變體地塊。

| 店面 | 新增或精修構造 | High／Medium 三角面 |
| --- | --- | ---: |
| 便利商店 | 入門金屬滑門框、回收箱投入口、防撞欄，上層窗簾與窗台植栽 | 1,463／777 |
| 藥局 | 獨立「薬」標牌、藍布棚及支架、櫃檯、入口植栽與凹入側窗 | 1,862／960 |
| 喫茶 | 拱窗植栽與窗簾、臨街菜單板、盆栽、咖啡機與杯具 | 1,969／923 |
| 青果店 | 綠布棚波邊、木招牌、前後兩層斜面木架與分色蔬果 | 2,231／955 |
| 古書店 | 壓摺半幅捲門、帶鏽色肋條的斜棚、前排立體書架與藤葉 | 1,594／677 |
| 麵包店 | 分層亮邊展示櫃、長短麵包、陽台花槽與外梯平台遮棚 | 2,349／995 |

正式 Meshopt GLB 為 289,004 B、20,486 個儲存三角面、零貼圖，每店每 LOD 使用兩個材質批次。解碼測試量測藥局標牌、門口視線、陳列架及樓梯遮棚的位置，並對照七件舊模型的兩個 LOD。後側按地塊與共用公用設施推定。門窗與櫥櫃以框架、光色和可見的室內幾何表現透視。
