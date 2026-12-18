# 共用輪框：圖集、商品與 3D 資產

![五款共用輪框總覽](00-overview.jpg)

這五款是 Skyline Rush 的原創輪框參考圖，只有輪框，不包含輪胎或車身。圖中的中心鎖是共同的視覺語彙，不代表現有車型已經相容，也不作為工程尺寸。本功能在 Wave 3 試玩開啟時提供；金幣為遊戲內試玩貨幣，不代表正式付費權限。

| 款式 | 原圖 | 造型特徵 | 試玩金幣 | GLB |
| --- | --- | --- | ---: | --- |
| `rim-arc-3` 裂月三孔 | [01](01-arc-3.png) | 石墨灰半封閉氣動盤，三道方向性的月牙孔 | 160 | [`arc-3.glb`](../../../../public/models/wheel-rims/arc-3.glb) |
| `rim-fork-6` 六組分叉輻 | [02](02-fork-6.png) | 香檳金，六組 Y 字分叉，輻間保留大開口 | 260 | [`fork-6.glb`](../../../../public/models/wheel-rims/fork-6.glb) |
| `rim-bridge-5` 五橋式肋 | [03](03-bridge-5.png) | 銀黑雙色，五根寬輻各有細長鑿孔 | 340 | [`bridge-5.glb`](../../../../public/models/wheel-rims/bridge-5.glb) |
| `rim-lattice` 雙層網格 | [04](04-lattice.png) | 內輪輻與外圈交叉肋，冷灰切削面 | 460 | [`lattice.glb`](../../../../public/models/wheel-rims/lattice.glb) |
| `rim-slot-8` 八窗厚盤 | [05](05-slot-8.png) | 深罐輪桶與八個圓角矩形窗，中心有低調橘環 | 580 | [`slot-8.glb`](../../../../public/models/wheel-rims/slot-8.glb) |

## Blender 建模概念圖（WebP）

以下是新一輪造型參考，不代表現行遊戲模型。每張為原生 1536 × 1024，以下以 512 像素寬展示，可點圖看原尺寸。三格依序是正視、斜視與細部，可對照輪輻厚薄、內凹深度、倒角、輪唇與表面材質。尺寸、輪心、胎壁和煞車間隙以遊戲資產／建模契約為準，不可從概念圖直接量測。

雙層網格的兩個版本共用造型，皆不用紫色；深鈦灰版本也不用金黃色。它們不是新增商城款式。原始圖、現行 GLB 及依 GLB 烘製的縮圖均另行保留。

### 裂月三孔／鈷藍與青綠倒角

<a href="concepts/arc-3-concept@3x.webp"><img src="concepts/arc-3-concept@3x.webp" width="512" alt="裂月三孔／鈷藍與青綠倒角：正視、斜視與細部特寫"></a>

### 六組分叉輻／香檳金與銅橘

<a href="concepts/fork-6-concept@3x.webp"><img src="concepts/fork-6-concept@3x.webp" width="512" alt="六組分叉輻／香檳金與銅橘：正視、斜視與細部特寫"></a>

### 五橋式肋／切削銀與紅色凹槽

<a href="concepts/bridge-5-concept@3x.webp"><img src="concepts/bridge-5-concept@3x.webp" width="512" alt="五橋式肋／切削銀與紅色凹槽：正視、斜視與細部特寫"></a>

### 雙層網格／青綠與暖銅色交叉肋

<a href="concepts/lattice-copper-concept@3x.webp"><img src="concepts/lattice-copper-concept@3x.webp" width="512" alt="雙層網格／青綠與暖銅色交叉肋：正視、斜視與細部特寫"></a>

### 雙層網格備選／深鈦灰交叉肋，無紫色或金黃色

<a href="concepts/lattice-titanium-concept@3x.webp"><img src="concepts/lattice-titanium-concept@3x.webp" width="512" alt="雙層網格備選／深鈦灰交叉肋，無紫色或金黃色：正視、斜視與細部特寫"></a>

### 八窗厚盤／梅紅紫盤與橘色中心鎖

<a href="concepts/slot-8-concept@3x.webp"><img src="concepts/slot-8-concept@3x.webp" width="512" alt="八窗厚盤／梅紅紫盤與橘色中心鎖：正視、斜視與細部特寫"></a>

## 使用方式

- 在車庫的「車款 → 輪框工作室」，或在「試玩商城 → 輪框」選擇樣式。選擇先預覽，未購買時可查看金幣差額及確認後餘額。購買不會改動車輛；按「套用到此車」才儲存。選原廠款可免費復原。
- 每款買一次，三台車共用已購買資格。天航 R2、夜鋒 GT、裂鰭 T2 各記錄自己的已套用款式，檢視和比賽讀同一份選擇。車款本身的星數與試駕資格不變。
- 餘額、購買、按車設定沿用 Wave 3 checkpoint，遵守原本儲存、帳號切換、試玩到期和重設規則。不用鑽石、試玩點數或真實付款。舊存檔沒有輪框欄位時維持原廠。

定價以現有約 40–65 金幣的典型賽事獎勵為基準。160 為入門，260、340 為中階，460、580 為後續目標。購買不影響車速、抓地力、空力、煞車、碰撞或任何獎勵倍率。

## 維護與效能

- **單一目錄**：價格、名稱、永久 ID 與路徑只定義在 `src/wheel-rim-catalog.ts`。新增車款時，在 `wheel-rim-fit.ts` 驗證四個 `wheel_{fl,fr,rl,rr}_spin` 的輪心、正負向及前後輪包絡。
- **資產**：GLB 的輪面朝 +Z、半徑 1，執行期以各車輪組的原始尺度調整、左右鏡像。原廠胎、固定卡鉗、煞車盤、軸偏移不改。裂鰭 T2 新版輪組分開輪胎與輪框，只置換輪框；仍相容舊版合併網格，保留原頂點與胎壁、只裁去替換區的外側三角面。復原時回到完整原檔。
- **預算**：每款 1 個 primitive、1 個 PBR 材質、最多 2,500 個三角面。使用頂點色，不增加輪框貼圖、光暈、發光、投影或後處理。四輪共用幾何和場景材質；每款每 renderer 最多 fetch／parse 一次，GLB 及材質由 renderer 清理。Ghost Phase 隨車體透明度，不另做特效。
- **失敗回退**：已套用的輪框與車身平行準備，不讓輪框阻塞開賽。下載、編譯或輪組契約失敗，保留原廠輪框；GO 後不新增輪框或編譯。高、低畫質用同一款模型，不複製五款三份。
- **外觀**：五款各有粗糙度、金屬度與凹面深度。輪面與車銑倒角受光，內桶和開窗側壁較暗。封閉式輪面在中心鎖周圍留出座孔，輪輻旋轉時與固定卡鉗保持間隙。縮圖由同一份 GLB 以斜角重新打光烘製。造型參考使用 [Apex SM-10RS 的凹面和輪輻側銑](https://apexwheels.com/wheels/forged/sprint-line/sm-10rs) 與 [Enkei RPF1RS 的深輪面、外唇和螺栓座](https://enkei.com/shop/wheels/racing/rpf1rs/)。
- **重建**：`node scripts/assets/generate-wheel-rims.mjs`。由 Vite dev server 服務模型，再執行 `VITE_URL=http://localhost:5173 node scripts/assets/render-wheel-rim-thumbs.mjs`（可設 `CHROMIUM_PATH`）。216×216 WebP 為同一模型的 3×縮圖，車庫只使用現有的 WebGL 場景，不為各商品建立新 canvas。

## Blender 選用工作檔

遊戲不讀取 `.blend`，可直接維護 Three.js 產生器。需要 Blender 編修時，從目前 GLB 匯入，以獨立 collection 保存可編輯副本；往返匯出需檢查 `rim_finish` 網格、glTF +Z 朝外、中心原點、半徑 1、頂點色 `COLOR_0`、1 個 primitive、無貼圖與發光、最多 2,500 三角面。不要覆蓋正式 GLB，直到通過三車共用輪組驗證；確定取代後應同步維護產生器或清楚指定新的資產來源。

## 驗收

`node --test tests/wheel-rims.test.js` 驗證經濟／舊存檔契約、資產預算、4 車 × 5 款 × 2 畫質裝配，以及蒼鋒 GT 和夜鋒 GT 的卡鉗間隙。`tests/wheel-rims-browser.spec.js` 驗證實際介面流程與輪組；實體 iOS／Android、低階 GPU 效能和正式發佈仍需獨立驗收。請勿把軟體 WebGL 或靜態資產測試視為實機效能證明。
