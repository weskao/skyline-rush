# 賽道圖集：合併後軟體驗收基準（2026-12-11）

本頁的軟體 WebGL 結果可以重跑，但不代表實體 GPU 或手機的幀率、溫升與整體效能。整體驗收仍以[60 項清單](detail-atlas-acceptance.md)為準。

## 三畫質固定鏡位

以合併後 `ea8d2ca` 的遊戲與診斷程式進行同一張圖的首站測試。12 張圖 × 3 畫質共 36 組：無 WebGL 錯誤；低畫質的首站不顯示圖集地標，中高畫質首站地標已載入且在視野內。每格以「繪製次數／三角面」表示；這是各圖首站快照，不是全程峰值。

| 賽道 | 低 | 中 | 高 |
|---|---:|---:|---:|
| canyon | 142／62,071 | 159／66,291 | 159／68,907 |
| aurora | 145／56,231 | 164／61,915 | 164／63,747 |
| taipei | 219／53,697 | 332／69,767 | 367／83,199 |
| alpine | 194／58,742 | 267／70,206 | 282／76,344 |
| coastal | 207／54,675 | 279／62,951 | 298／70,227 |
| cosmic | 192／51,791 | 256／57,235 | 275／63,683 |
| dune-tempest | 155／70,113 | 172／71,861 | 172／71,861 |
| monsoon-ruins | 181／78,373 | 198／118,573 | 198／118,573 |
| skyfall-archipelago | 131／36,433 | 150／41,449 | 150／44,009 |
| volcanic-crown | 161／49,089 | 178／50,645 | 178／50,645 |
| stormline-megacity | 222／41,919 | 239／46,003 | 239／46,003 |
| frostbite-canyon | 155／62,851 | 172／63,975 | 172／63,975 |

## 反覆進場

高畫質按固定順序輪流進入 12 張圖三次。36 次都載入地標且畫面有效，無 WebGL 錯誤；比對後兩輪同場景、同鏡位的 12 組重進，幾何與貼圖計數都沒有增加或減少。這項檢查不量測實際 VRAM 或手機溫升。

## 合併後的飛行與全線複驗

| 路線 | 已跑距離 | 輪心探測 | 最大車身遮擋 |
|---|---:|---:|---:|
| 沙暴裂谷飛行（1 處缺口，`0bf59d9` 遊戲） | 11.365 km | 536 | 1.2% |
| 浮空群島飛行（3 處缺口，`3edbc6d` 遊戲） | 11.793 km | 608 | 1.6% |
| 山岳鐵道橫式主線（`ea8d2ca`） | 10.000 km | 716 | 0.1% |
| 山岳鐵道直式捷徑（`ea8d2ca`，實際進入捷徑 501 m） | 10.000 km | 684 | 0.9% |

上述回放均載入四站地標，輪心無穿入、無碰撞或墜落、無 WebGL 或頁面錯誤。山岳鐵道診斷針對彎道的自動駕駛新增正常煞車輸入；不改玩家操控或比賽物理。

## 路側批次試驗（未套用）

試驗把台北古都有限賽程的高畫質批次由相鄰兩塊擴成三塊。桌面固定追車鏡位在 0.030 km 從 367 次繪製降到 315 次，三角面維持 86,935；但 3.225 km 雖從 380 次降到 328 次，三角面由 98,863 增至 103,775（約 +5.0%）。超過事先設定的 3% 上限，故未套用；保留原來較細的視野裁切。不要把較少繪製視作實機效能必然提升。

### 只調整起點大道的批次

保留後段兩塊配對，只把 **0–720 m** 的前六個路側區塊按三塊分組，僅適用有限賽程的高畫質。0.030 km 桌面與直式的實際繪製分別由 **367→342**、**362→337**，三角面完全不變；0.610 km 桌面繪製不變，三角面 +2.53%，低於 3% 上限。0.730 km 少一次繪製和 24 個三角面。3.225 與 8.830 km 的兩種視窗繪製與三角面皆不變。

八組配對的車身深度覆蓋、車模三角面及輪心安全不變；無 WebGL 錯誤。七組畫面逐像素相同，起點桌面圖只有一個像素的色差超過 8 級。未更改地形、模型、道路、碰撞、低中畫質或無盡賽道。

## 重跑

在專案根目錄安裝依賴後操作；用 `ATLAS_CHROMIUM` 指定可用的 Chromium 路徑。請逐次執行，避免多個軟體渲染瀏覽器擠占記憶體。

```sh
ATLAS_SOFTWARE_WEBGL=1 ATLAS_MOTION=reduce ATLAS_RENDER_BUDGET=1 ATLAS_CAPTURE_DIR=audits/atlas-quality node scripts/verify-track-atlas-browser.mjs
ATLAS_SOFTWARE_WEBGL=1 ATLAS_MOTION=reduce ATLAS_QUALITY=high ATLAS_RENDER_REENTRY=1 ATLAS_CAPTURE_DIR=audits/atlas-reentry node scripts/verify-track-atlas-browser.mjs
ATLAS_SOFTWARE_WEBGL=1 ATLAS_QUALITY=high ATLAS_TOUR_DRIVE=alpine ATLAS_TOUR_ROUTE=road ATLAS_CAPTURE_DIR=audits/alpine-road node scripts/verify-track-atlas-browser.mjs alpine
ATLAS_SOFTWARE_WEBGL=1 ATLAS_QUALITY=high ATLAS_TOUR_DRIVE=alpine ATLAS_TOUR_ROUTE=shortcut ATLAS_VIEW=portrait ATLAS_CAPTURE_DIR=audits/alpine-shortcut node scripts/verify-track-atlas-browser.mjs alpine
```
