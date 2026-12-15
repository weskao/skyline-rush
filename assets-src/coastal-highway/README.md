# 海岸公路 Coastal Highway｜可編輯賽道校對檔

遊戲 ID：`coast`（不是海岸地平線 `coastal`）。這是從現行遊戲資料匯出的 Blender 校對檔，不是遊戲載入的場景，不新增或更動任何道路、碰撞、材質、捷徑、賽事規則或發布素材。

- **路線與終點後**：`src/classic-road-routes.ts` 及 `src/classic-road-render.ts` 為主線權威。檔案保留 0–5,184 m 的 433 排遊戲網格（864 道路三角面）、標線、路肩與 5,000 m 計時線，以及 5,030／5,095／5,180 m 續行點。最後留到原繪製格點 5,184 m，不是新的完賽距離。遊戲道路由原串流程式繪製；Blender 一次顯示檢查範圍內的所有片段。
- **飛行捷徑**：`src/race-tracks.ts` 和 `src/road-falls.ts` 定義 2,200–2,700 m、車道偏移 −7.5 m、中心高度 6 m、橫向半寬 3 m 及高差容許 ±2.5 m。統計有 42 片原版 High 半透明引導幾何，另有可編輯的中心線與進出門框。它們不是實心支路或碰撞。實際操控飛行、計時取樣與支線長度的證據在遊戲測試，不能用靜態引導片取代。
- **船隻**：兩款帆船與一艘動力船的既有原檔保留。以 `coastBoatPlan`、`boatPose` 在固定路線的相關串流視窗匯出 51 條閉合導線及原 0 秒姿態，涵蓋所有視窗，不是 51 艘同時可見。導線低平固定在原海線，不模擬波浪、搖晃、碰撞、FPS 或音效。
- **原稿與資產**：[原始概念圖](../../docs/designs/3d-pipeline/track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg) 是清晝、黃昏、飛行與濕路的畫面參考，不是道路座標。模型原檔由 `../coast-scenery/coast-scenery.blend`、`../coast-greenery/coast-greenery.blend`、`../coast-boats/coast-boats.blend` 相對連結。預設隱藏這些原型，避免把它們當成道路擺位；可獨立開啟原檔改動。現在遊戲仍用原三組 GLB 和串流程式裝入實際場景；校對檔不是對遊戲外觀、LOD、材質、HDR 或固定建築位置的完整離線重製。

## 重新輸出與驗證

在專案根目錄，依專案鎖定檔安裝 Node 相依套件，需要 Node 24 與 Blender 5.2.5。不更動原模型，輸出只寫校對資料及此處的編輯檔。

```bash
tmp="$(mktemp -d)"
node --experimental-strip-types scripts/assets/export-coastal-highway-layout.mjs "$tmp/layout.json"
blender -b -t 1 --factory-startup --python-exit-code 1 \
  --python assets-src/coastal-highway/build-runtime-layout.py -- \
  "$tmp/layout.json" assets-src/coastal-highway/coastal-highway-runtime-layout.blend
blender -b assets-src/coastal-highway/coastal-highway-runtime-layout.blend -t 1 \
  --python-exit-code 1 --python assets-src/coastal-highway/verify-runtime-layout.py -- "$tmp/layout.json"
```

第一版由 `42bb6fac822af8edf60baf182f7132c1c37c3515` 的路線與資產來源取得。把資料夾換到別處重新開啟，三個相對連結和 17 張原生材質貼圖均載入；路面、引導片、閉合導線及定位點的最大座標誤差低於 0.25 mm。這證明可編輯的原生來源與遊戲程序資料可對應，不代表整圖畫面、動態或實機驗收完成。
