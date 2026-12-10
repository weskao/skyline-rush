# 東京夜行 — Three.js 商店街過渡版本

本文記錄 `9f8d58f2` 的歷史基準。現行資產、遊戲畫面與驗證請見 [Blender 店面](README.md#blender-店面與遊戲驗證)。

以 [六款獨立參考圖](shopfront-details/README.md) 為基準，先在既有遊戲 Three.js 店面串流實作可直接遊玩的過渡版本。這不是 Blender master 或匯出的新 GLB，也不代表概念圖已達像素級還原。

## 實作與交接

- `src/tokyo-shop-variants.ts`：以帶正負號的里程指定 23 個已清空的原地塊，保留房屋的座標、朝向、尺度、道路／人行道淨距及畫質條件。0.540–0.880 km 著重昭和風喫茶、青果、古本；4.620–5.300 km 混合現代便利店、藥局、麵包店與生活商店。保留原有拉麵、居酒屋、交番、鐵捲門、商店街雨棚，沒有擴大道路或鐵道結構。
- `src/tokyo-shop-detail-geometry.ts`：六種實際 3D 幾何，正側背面、不同樓高／屋頂、門窗與框架、內退入口、櫃檯、貨架、青果箱、雨棚、排水管、空調、外部樓梯及陽台、屋頂欄杆。高畫質可能看到室內色塊與貨品，而非一張店面照片。Medium 使用簡化幾何；High 與 Ultra 共用細節。
- `src/tokyo-shop-lettering.ts`：以 Noto Sans CJK JP Bold (SIL OFL 1.1) 產生「コンビニ、薬局、珈琲、八百屋、古本、パン」字形的渲染矩形資料；無執行時字型或貼圖載入。`src/tokyo-shops.ts` 重用現有 GLB 素材的 Street structure、Shop glow 和 instanced pooling；保證貼合原地塊，變體幾何由串流器釋放。Low 與 GLB 載入失敗路徑原樣保留。選中變體的舊附屬品 socket 不重複出現（`src/tokyo-yatai-plan.ts`）。
- `tests/tokyo-shop-variants.test.js`：真實 GLB + Three.js 物件的分區、畫質、原地塊姿態、淨距、鄰物體、幾何及資源釋放驗證。`tests/tokyo-shops-browser.spec.js` 加入實際畫面中應有的商店種類查核。
- [離線幾何檢視](threejs-shopfront-review.webp)：直接使用過渡模型的 position/index/vertex color，另以離線渲染器打光檢視，不是遊戲實拍。實際 WebGL 及物理裝置驗收仍待完成。

## 可重現的靜態測量

每 100 m 的商店地塊數是 24/3.4 = 7.1 和 38/6.8 = 5.6 （兩側合計，High/Ultra）。本次改善地塊的店型分布而不是增加占地；原有地塊數、碰撞與道路淨距維持不變。以下為各完整區間串流後的店面層名義 draw batch 和實例三角面，未計鏡面反射 pass、視錐剔除或其他場景；不是 FPS／裝置效能測量。

| 區間 | 畫質 | 店面總數 / 變體 | 變更前批次 / 三角面 | 變更後批次 / 三角面 |
|---|---|---:|---:|---:|
| 540–880 m | Medium | 10 / 3 | 12 / 1,270 | 16 / 2,758 |
| 540–880 m | High/Ultra | 24 / 7 | 14 / 10,566 | 22 / 18,904 |
| 4620–5300 m | Medium | 25 / 11 | 12 / 2,988 | 20 / 9,478 |
| 4620–5300 m | High/Ultra | 38 / 16 | 12 / 17,080 | 24 / 37,959 |

單一變體兩個合併幾何批次，High 1,442–2,254 triangles、Medium 538–998 triangles；共用現有材質／零新增 runtime 紋理／零逐店動態光。真實 frame time、GPU memory、thermal、整體 draw calls （含反射）仍需實機驗證。

## 後續 Blender

從 [implementation-prompt.md](implementation-prompt.md) 接手。使用現有六張建模圖及離線預覽，維持既有 `shop_detail_<kind>` 與 `_lod1` 識別、座標、尺度、材質及有效地塊；以高品質 Blender GLB 取代同位置的過渡幾何而非疊加。保持可編輯 master、可重建腳本及測試。

## 驗證紀錄

- TDD 新測試先失敗（缺少變體、幾何和模型），完成實作後通過；最後一次細節修正後，變體與模組尺寸測試 6/6 通過。
- 最後版本完整單元測試 pnpm test：4,936 項，4,932 通過、4 跳過、0 失敗。最後版本的 typecheck (TS/Vue/JS) 與 production build 通過，Vite 顯示大 bundle 警告。
- 瀏覽器測試已增補判斷，但本機 Chromium 執行檔不存在，Playwright 下載回應 403；不能宣稱 WebGL 視覺、Ultra 實機或手機效能已驗收。
