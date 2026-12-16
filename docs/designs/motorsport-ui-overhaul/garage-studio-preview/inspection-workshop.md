# Skyline Rush：車輛檢視台

<img src="./inspection-board@3x.webp" width="557" alt="車庫檢視設計稿：桌面左側車模與鏡頭操作台、右側車款清單；手機直向依序顯示同一車模、操作與車款。" />

設計稿是構圖參考，不是正式場景圖片。車名、試用資格、裝備、鏡頭與分類來自遊戲本身。

- [Gran Turismo 7 的 Garage 操作](https://www.gran-turismo.com/nz/gt7/manual/home/01) 把選車保留在同一車庫；[Forza Motorsport 的無障礙介面](https://support.forza.net/hc/en-us/articles/46524064744851-Forza-Motorsport-Accessibility-Support) 提醒我們保留可辨識的控制名稱與多輸入操作。畫風沿用 Skyline Rush，不複製其他遊戲的 UI。
- 桌面：車模主區與較窄的車款欄；手機：車模、鏡頭、姿態及車款依序排列。鏡頭在車下方，不把按鈕疊在車上；頭部不重複顯示檢視標題。
- 沿用同一個世界 Canvas、原本的相機、車門、燈光、外觀、車款元件與底部導覽。新增的是檢視場景本身：金屬牆、工具櫃、捲門和實體燈條由一套可調尺寸的 3D 模組繪製；依鏡頭方向只描繪車後的牆，避免從另一側查看時遮住車。最多四個新增場景繪製批次，不另開 renderer、載入背景圖、或改動正式比賽場景。
- 初步驗收見 `tests/garage-inspection-bay.test.js`、`tests/garage-inspection-station-browser.spec.js` 與既有 Garage showroom 規格；涵蓋同一 Canvas、完整車身、實際鏡頭/分類操作、44px 按鈕、手機直橫向及平板。瀏覽器模擬與車庫設計稿不是實體裝置或逐像素驗收。
