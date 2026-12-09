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

本批只完成參考圖，尚未修改商店模型、遊戲物件配置或執行時渲染。生成來源為本次 ChatGPT ImageGen；詳細提示詞見 [prompts.md](prompts.md)。

## 六款獨立店面細部圖與實作交接

- [六款獨立細部圖索引](shopfront-details/README.md)：正面、側背面、細部構造與可重用配件。
- [生成提示詞](shopfront-details/prompts.md)。
- [Blender 建模、東京街景密度與 TDD 實作交接 Prompt](implementation-prompt.md)：依段落密度、地塊、淨距及 LOD 規劃。

## Three.js 遊戲過渡實作

- [實作、密度與效能測量](threejs-implementation.md)
- [六種過渡模型離線幾何檢視](threejs-shopfront-review.webp)（非 WebGL 實拍）。
- 下一步為 Blender 精修及 GLB 整合，請先讀取更新後的 [implementation-prompt.md](implementation-prompt.md)。
