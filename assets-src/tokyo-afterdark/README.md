# Tokyo Afterdark / 東京夜行：可編輯賽道來源

這兩份檔案從 Skyline Rush Atlas 的遊戲座標更新，供 Blender 5.2.5 LTS 編輯及檢查。遊戲不會載入這兩份 Blender 檔。依 [賽道設計](../../docs/designs/3d-pipeline/track-profiles/route-designs.json) 了解場景配置；以 `src/` 中的路線和賽道規則為有效幾何來源，不從概念圖描路。

| Editable source | 內容 |
| --- | --- |
| `tokyo-route-blockout.blend` | 10,000 m 主線、24 m 路寬及終點後到 +1,656 m 的取樣；保留 5,830 個原本就正確的路面頂點。地面捷徑 A（1.950–2.830 km）與 B（7.210–8.080 km）各自使用目前遊戲的幾何資料。 |
| `tokyo-night-scene.blend` | 同一道路和捷徑、14 架檢查相機、1,367 個核心遊戲配置。額外的塔與六節車廂只是預覽物件，不代表列車行為或目前運行數量。 |
| 2.450–2.950 km 飛行捷徑 | 2 m 間距，共 251 點，橫向 +7.5 m、高度 +6 m。曲線及收藏集都停用渲染；這是飛行資格的中心線，不是實測飛行軌跡，不是鋪面或碰撞。 |

主線以目前賽道座標每 4 m 取樣，不是執行期串流三角面逐幀複製。地面 A、B 保留實際頂點與三角面順序，分別為 6,864 頂點／3,432 面和 10,280 頂點／5,140 面。Blender 在另一個目錄單獨重開兩份檔案後，A、B、主線與飛行導線座標誤差均為 0；主場景 1,367 個核心配置全部對得上。兩份檔案都是 Zstandard 壓縮的原生 Blender 資料。

## Source ownership / 原始模型

核心 [地標原檔](./tokyo-afterdark.blend) 與 [遊戲 GLB](../../public/models/tokyo-afterdark/tokyo-afterdark.glb) 是獨立來源，這次未更動。`render.py` 在本機讀取同目錄的地標原檔並附加網格，便於獨立重開及調整預覽材質；不是 Blender 的動態外部連結。編輯原檔後應重新組裝，不要假設預覽檔會自動刷新。這也不宣稱預覽場景包含所有額外套件的即時串流配置。

其餘可編輯來源：[民宅](../tokyo-homes/tokyo-homes.blend)、[店舖](../tokyo-shops/tokyo-shops.blend)、[屋台](../tokyo-yatai/tokyo-yatai.blend)、[街道設施](../tokyo-street-infra/tokyo-street-infra.blend)、[路側](../tokyo-roadside/tokyo-roadside.blend)、[巴士](../tokyo-bus/tokyo-bus.blend)、[計程車](../tokyo-taxi/tokyo-taxi.blend)（[原始車型參考](../../docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/taxi-turnaround.webp)）。這八組原檔和對應 GLB 的 Git blob 已核對；過去的獨立原檔檢查共找到 209 個可對應的遊戲網格名稱，不代表材質著色或動態已完全等同。

1,367 個直接從原檔附加的配置，重用 26 種網格；這些網格的頂點、面順序及材質槽相符。檢視場景刻意加入預覽材質節點，不保證與遊戲 GLB 的 Meshopt 量化、貼圖、著色或燈光相同。民宅 GLB 的兩張 KTX2 貼圖已隨同原始 GLB 內嵌，這次沒有重新壓縮或替換；[住宅原型](../tokyo-homes/jp-house.blend)、[圍牆原型](../tokyo-homes/jp-perimeter.blend) 和[原始掃描（Git LFS）](../../docs/designs/3d-pipeline/track-profiles/tokyo/jp_house.blend) 是獨立的上游來源。這次確認原始掃描的 LFS 指標存在，未下載掃描本體或重烘焙住宅貼圖。

## Regenerate / 重建

從本儲存庫的可寫工作副本執行，使用 Node 24 與 Blender 5.2.5 LTS；須已安裝本專案相依套件。會覆寫工作副本中的兩份產物，不改地標原檔。不要在無備份的個人編輯檔上執行。

```sh
d=assets-src/tokyo-afterdark
blender -b -t 1 --disable-autoexec --python-exit-code 71 -P "$d/blockout.py"
blender -b -t 1 --disable-autoexec --python-exit-code 71 -P "$d/render.py"
```

先前獨立遊戲物理重播的飛行通過紀錄為 500.300 m，終點後 +30/+95/+180 m 有獨立輪胎與位置證據。兩者不由 Blender 曲線證明。本更新未更動賽道程式、列車邏輯、光效或遊戲資產，也不會關閉全圖美術／效能／實機驗收。

- Night scene SHA-256: `c9aa840ed278e09d76824f8100c2ee6fb3f1be80c124bf6c786393fea561b81d`
- Route blockout SHA-256: `e4705ef7c6111a783da5d489dd7428603df10583e24e44674d4b8716368570c0`
