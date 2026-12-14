# Sky Spiral 天際螺旋：可編輯賽道路線

用 Blender 5.2.5 LTS 開啟 **sky-spiral-route-layout.blend**。路線檔以相對連結 **//../spiral-landmarks/spiral-landmarks.blend** 讀取同一儲存庫中的原始地標庫。解壓時請保留兩個子目錄的位置；地標庫未修改，也沒有複製進路線檔。174 個 outlet 的位置、角度、比例可在路線檔中編輯，網格資料仍來自獨立的原始地標庫。遠塔 LOD 與雲群參考另分收藏集，預設不和近景重疊。

| 內容 | 可編輯快照 |
| --- | --- |
| 主線 pavement | 遊戲里程 10,000 m、寬 24 m。1.850–3.250 km 的螺旋升高 104 m，最高傾角約 6.30°。保留 218c3d4 實際串流道路的三角面、法線與里程 UV。 |
| 三處斷橋 | 4.720–4.880、5.625–5.790、6.430–6.600 km。缺口沒有鋪面，只有獨立、不渲染的定位參考線。 |
| 選用飛行捷徑 | 7.220–7.720 km，中心車道 −7.5 m，高度 +6 m，容許範圍左右各 3 m、上下各 2.5 m。只有參考曲線，不是額外路面。相同遊戲物理重跑捕捉 303 個飛行點，累計 500.300 m。 |
| 終點後 runout | 匯出至 +180 m，與先前實際遊戲的 +30、+95、+180 m 採樣核對。快照在此結束，不代表遊戲道路在此中止。 |

以公尺為單位，Three.js (x, y, z) 轉為 Blender (x, −z, y)，保留手性。Blender 獨立重開及移到另一個資料夾重開都通過：1,938 片鋪面、頂點與源法線、飛行導引與 174 個真正連結的模型出口均核對過。16 種原生模型和已解碼遊戲 GLB 的外框最多差 1.57 公分（大型雲塊），不代表材質或最終畫面完全相同。

**Scope / 範圍**：原始概念圖 01–05 是畫面參考，不是道路幾何資料。道路漆線、護欄著色、KTX2 路面、高畫質雲海、天光/霧、飛鳥/飛艇、遊戲相機、碰撞/競速邏輯及 HUD 仍由遊戲處理，未烘烤成可編輯場景。這補的是可編輯道路與地標來源，不是全圖美術、效能或實機驗收。

## Regenerate / 重建與驗證

From the repository root, use a checkout with the 218c3d4 route/asset inputs (the exporter checks exact hashes), Node 24 and the installed project dependencies. Keep the generated JSON outside the repo if all you need is the published layout.

```sh
d=assets-src/track-atlas-spiral
json=/tmp/sky-spiral-route-layout-runtime.json
ATLAS_SPIRAL_OUTPUT_FILE="$json" node --experimental-strip-types "$d/tools/export-layout.mjs"
blender -b -t 1 --factory-startup --python-exit-code 71 \
  -P "$d/tools/build-route-native.py" -- \
  "$json" "$d/sky-spiral-route-layout.generated.blend"
```

使用同一 Blender 指令、改選現有 Blender 檔並在最後加上 `--verify-only`，可單獨驗證，不會覆寫。擺放位置取自實際遊戲，未從概念圖描路。

- 道路布局 SHA-256：`9e4b5a14535f10f336c40725dd6c4ef9aecd77526c74e2512e448e8b46aa1755`
- 原生地標庫 SHA-256：`2913e7a5e7e1b31a01f2f16afb66305ea655df960431fe883ca1d02dc0149ef5`
- 遊戲地標 GLB SHA-256：`2488ff2b84a22d8cb75b6a99a69240f5d8bb0aaa848f6df441c49fff02bd919d`
- 可重建的座標 JSON SHA-256：`d148681f930d3f382d990ed75ab13ae01e910ebaa346e7ea25250ca9327ed574`

## 第一跳接橋下緣（獨立可編輯場景）

[sky-spiral-first-landing-fascia.blend](sky-spiral-first-landing-fascia.blend) 只包含 4.880 km 接橋下方的裝飾橋緣，座標直接從遊戲同一個護欄實例讀取。物件上緣在原路面以下，接橋仍保留完全相同的缺口與碰撞。這份檔可以附加到原生路線檔，既有路線與地標庫未覆寫；遊戲中仍由 Three.js 共用原護欄批次及材質，不載入這份 `.blend`。

```sh
d=assets-src/track-atlas-spiral
json=/tmp/sky-spiral-first-landing-fascia.json
node --experimental-strip-types "$d/tools/export-first-landing-fascia.mjs" "$json"
blender -b -t 1 --factory-startup --python-exit-code 71 \
  -P "$d/tools/build-first-landing-fascia.py" -- \
  "$json" /tmp/sky-spiral-first-landing-fascia.blend
```

目標網格開啟時驗證 8 頂點、6 四邊面及無碰撞標記。相同指令指定已建好的檔案並加 `--verify-only` 可重驗，不覆寫。



## 第二跳接橋下緣（獨立可編輯場景）

[sky-spiral-second-landing-fascia.blend](sky-spiral-second-landing-fascia.blend) 只包含 5.790 km 接橋下方的一段裝飾橋緣，與第一跳補件分開。源自中、高畫質的既有護欄實例矩陣，未改原道路、缺口、碰撞、主布局或地標 GLB。此檔可附加到原生路線檔；遊戲不會載入此 Blender 補件。

與上方共用同一組匯出與驗證工具；匯出時加上 `--second`，其餘命令不用更換：
 
```sh
d=assets-src/track-atlas-spiral
json=/tmp/sky-spiral-second-landing-fascia.json
node --experimental-strip-types "$d/tools/export-first-landing-fascia.mjs" "$json" --second
blender -b -t 1 --factory-startup --python-exit-code 71 \
  -P "$d/tools/build-first-landing-fascia.py" -- \
  "$json" /tmp/sky-spiral-second-landing-fascia.blend
```

省略 `--second` 仍會匯出第一跳。驗證既有檔案時，將最後路徑換成對應的 Blender 檔並加上 `--verify-only`，不會覆寫檔案。

## 第三跳內縮接橋梁（獨立可編輯場景）

[sky-spiral-third-landing-fascia.blend](sky-spiral-third-landing-fascia.blend) 只包含 6.600 km 接橋的內縮短梁。它以既有護欄批次中最後缺口一列的另一側停放實例定位；兩側橋肩保留原本外伸，碰撞、主布局和遊戲 GLB 不變。使用第一跳的同一組工具，匯出時加上 `--third`；已有的第一、第二跳用法不變。Blender 此檔獨立存檔及重開後都核對 8 頂點、6 四邊面及原執行時矩陣。

傾斜螺旋橋的白天分段藍燈是遊戲串流效果，由 `src/spiral-edge-modules.ts` 調整既有發光實例，無新模型或貼圖；不是上述 Blender 靜態補件的一部分。

## 白天塔前引道：兩個替代站體

在原道路布局附加 [sky-spiral-day-approach-stations.blend](sky-spiral-day-approach-stations.blend) 中的 `Sky Spiral | daylight approach replacement stations` 收藏集，並隱藏原布局的 `Outlet 028 | station`、`Outlet 029 | station`，即可檢視有限賽事中高畫質的白天版本；不要把兩組站體疊放。可分別編輯兩個擺位，兩者共用原始地標庫的 `station` 網格。原布局、地標庫、遊戲 GLB、夜景、低畫質與無盡模式均未改。

從包含這次變更的儲存庫根目錄重建；Blender 已在全新程序重新開啟，確認兩個座標與角度、同一個相對連結及共用網格：

```sh
d=assets-src/track-atlas-spiral
json=/tmp/sky-spiral-day-approach.json
node "$d/tools/export-day-approach.mjs" "$json"
blender -b -t 1 --factory-startup --python-exit-code 71 \
  -P "$d/tools/build-day-approach.py" -- \
  "$json" "$d/sky-spiral-day-approach-stations.generated.blend"
```

在現有站體覆蓋檔執行相同指令並於最後加上 `--verify-only`，只重開驗證，不覆寫。
