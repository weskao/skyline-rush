# 共用輪框：圖集、商品與 3D 資產

## 裂月三孔對照參考圖

![左起為參考圖正視、修改前、修改後，三者同一鏡頭框景；後兩張以同一組 Blender Cycles 棚燈重讀 GLB。](review/arc-3-reference-match.jpg)

依 [參考圖](concepts/arc-3-concept@3x.webp) 的正視圖重描孔型：窗孔由頭至尾都寬，弦側是一道往內傾的切削銀壁，青綠倒角在外弧與圓頭最寬、弦側收成髮絲線。盤面改成較深的鈷藍 #1034A0，金屬度／粗糙度 .80／.28，每片葉面只留一道由窗頭切向輪心的柔和摺線；中心是青綠束環、黑色凹槽與中灰切削鎖環。新版 GLB（SHA-256 前八碼 `beaa12f4`）2,444 三角面，商品圖由同一 GLB 烘製。

離線棚拍量測（正視，鈷藍像素的中位數／第 95 百分位）：參考圖 #032C71／#307AE4，修改後 #0A397E／#2064CB。尚存差異：內桶只有一階車削環（參考圖三至四階），窗頭轉角與輪唇受 2,500 面上限而略見折線，髮絲紋與棚拍倒影未烘入頂點色，中心鎖的凹口是全長楔形而非外半圈的矩形缺口；參考圖三個窗孔彼此不完全對稱，模型取其平均。

![裂月三孔遊戲內近拍：前版、修改後（Low）、修改後（High）](review/arc-3-in-game.jpg)

遊戲內實拍（本機 Chromium 軟體 WebGL，390 × 844 車庫輪框近拍，青色寬體 GT，圖上標示 GLB 的 SHA-256 前八碼與畫質）：窗孔由頭到尾都變寬，煞車碟與卡鉗露出更多。車庫環境光偏暗，鈷藍中位數在 Low 為前版 #00104B、修改後 #00094C，High 為 #00003F，都比參考圖 #032C71 深，修改後亮度與前版相當而色相略偏紫。要在遊戲內再提亮，需改車庫燈光或把底色調得比參考圖更亮，兩者都會讓棚拍商品圖偏離參考圖，留待美術決定。實體手機與平板尚未確認。

## 六組分叉輻的深金內框

![左起為參考圖、修改前、修改後及斜視。下排放大六點鐘位置的內框、凹槽和桶壁。](review/fork-6-inner-ring.jpg)

第二款的深金斜面沿內桶繞一整圈，與前方銅橘桶壁之間留一道凹槽。下排框線標出兩層交界。前後兩版以相同鏡頭與棚燈重讀 GLB，右下為新版 GLB（SHA-256 前八碼 `10d8bd74`）烘製的 216 px 商品圖及 72 px 縮小檢視。原圖有更細的髮絲紋與倒角，實際遊戲反光待驗。

## 五款歷次對照

![五款概念圖、初版、前版及內框修改前的正視與斜視](review/finish-comparison.jpg)

左欄取自概念 WebP。後四欄用同一組 Blender Cycles 燈光重讀 GLB，依序為初版 `2d461f6a`、[前版](review/comparison.jpg) `07456fde`、`dc87ed9d` 正視與斜視。第三列五橋式肋保留前版模型與商品圖，方便直接對照。

[五輪修整過程](review/iterations.jpg) 依序檢視孔型與厚度、金屬度與粗糙度、曲面法線、切削邊與中心鎖、同光源配色。[正面、斜視及實際商品圖](review/sections.webp) 的末欄是深鈦灰審稿用圖。五款商城卡使用各自實裝 GLB 離線烘製的 216×216 WebP。原圖的細密車削紋與攝影棚倒影仍有差異，裝車後的反光另需在遊戲內確認。

## 初版遊戲截圖

下列 Chrome 畫面記錄初版 `2d461f6a` 的遊戲整合。依要求停止瀏覽器測試後，修正版只做離線審圖，未重拍遊戲畫面。

![天航 R2 的五款車庫實拍](review/garage-marked.png)

[五橋改版前後](review/before-after.png) · [商城實拍](review/store-marked.png) · [其他三車](review/cars.webp) · [開場切換與出賽](review/race.webp)

## 商品目錄與早期原圖

| Chrome 模擬 | 車庫近看 | 試玩商城 |
| --- | --- | --- |
| 1440 × 900 | [桌面](review/desktop-bridge-5.webp) | [桌面](review/desktop-store.webp) |
| 390 × 844 | [手機直向](review/portrait-bridge-5.webp) | [手機直向](review/portrait-store.webp) |
| 844 × 390 | [手機橫向](review/landscape-bridge-5.webp) | [手機橫向](review/landscape-store.webp) |
| 820 × 1180 | [平板](review/tablet-bridge-5.webp) | [平板](review/tablet-store.webp) |

畫面使用本機試玩測試存檔。蒼鋒 GT 的側裙在此視角遮到輪圈左下方。追車鏡頭看不到完整輪面，比賽的輪組身分與轉動另用場景節點驗證。

這五款是 Skyline Rush 的原創輪框參考圖，只有輪框，不包含輪胎或車身。圖中的中心鎖是共同的視覺語彙，不代表現有車型已經相容，也不作為工程尺寸。本功能在 Wave 3 試玩開啟時提供；金幣為遊戲內試玩貨幣，不代表正式付費權限。

| 款式 | 原圖 | 造型特徵 | 試玩金幣 | GLB |
| --- | --- | --- | ---: | --- |
| `rim-arc-3` 裂月三孔 | [01](01-arc-3.png) | 鈷藍半封閉氣動盤，三道方向性的月牙孔 | 160 | [`arc-3.glb`](../../../../public/models/wheel-rims/arc-3.glb) |
| `rim-fork-6` 六組分叉輻 | [02](02-fork-6.png) | 香檳金，六組 Y 字分叉，輻間保留大開口 | 260 | [`fork-6.glb`](../../../../public/models/wheel-rims/fork-6.glb) |
| `rim-bridge-5` 五橋式肋 | [03](03-bridge-5.png) | 銀黑雙色，五根寬輻各有細長鑿孔 | 340 | [`bridge-5.glb`](../../../../public/models/wheel-rims/bridge-5.glb) |
| `rim-lattice` 雙層網格 | [04](04-lattice.png) | 青綠主輻、暖銅交叉肋與切削銀輪唇 | 460 | [`lattice.glb`](../../../../public/models/wheel-rims/lattice.glb) |
| `rim-slot-8` 八窗厚盤 | [05](05-slot-8.png) | 梅紫面盤與八個圓角矩形窗，中心有低調橘環 | 580 | [`slot-8.glb`](../../../../public/models/wheel-rims/slot-8.glb) |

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
- 每款買一次，所有車共用已購買資格。天航 R2、夜鋒 GT、裂鰭 T2、蒼鋒 GT 各記錄自己的已套用款式，檢視和比賽讀同一份選擇。車款本身的星數與試駕資格不變。
- 餘額、購買、按車設定沿用 Wave 3 checkpoint，遵守原本儲存、帳號切換、試玩到期和重設規則。不用鑽石、試玩點數或真實付款。舊存檔沒有輪框欄位時維持原廠。

定價以現有約 40–65 金幣的典型賽事獎勵為基準。160 為入門，260、340 為中階，460、580 為後續目標。購買不影響車速、抓地力、空力、煞車、碰撞或任何獎勵倍率。

## 維護與效能

- **單一目錄**：價格、名稱、永久 ID 與路徑只定義在 `src/wheel-rim-catalog.ts`。新增車款時，在 `wheel-rim-fit.ts` 驗證四個 `wheel_{fl,fr,rl,rr}_spin` 的輪心、正負向及前後輪包絡。
- **資產**：GLB 的輪面朝 +Z、半徑 1，執行期以各車輪組的原始尺度調整、左右鏡像。原廠胎、固定卡鉗、煞車盤、軸偏移不改。裂鰭 T2 新版輪組分開輪胎與輪框，只置換輪框；仍相容舊版合併網格，保留原頂點與胎壁、只裁去替換區的外側三角面。復原時回到完整原檔。
- **預算**：每款 1 個 primitive、1 個 PBR 材質、最多 2,500 個三角面。使用頂點色，不增加輪框貼圖、光暈、發光、投影或後處理。四輪共用幾何和場景材質；每款每 renderer 最多 fetch／parse 一次，GLB 及材質由 renderer 清理。Ghost Phase 隨車體透明度，不另做特效。
- **失敗回退**：已套用的輪框與車身平行準備，不讓輪框阻塞開賽。下載、編譯或輪組契約失敗，保留原廠輪框；GO 後不新增輪框或編譯。高、低畫質用同一款模型，不複製五款三份。
- **外觀**：五款各有粗糙度、金屬度與凹面深度。輪面與車銑倒角受光，內桶和開窗側壁較暗。封閉式輪面在中心鎖周圍留出座孔，輪輻旋轉時與固定卡鉗保持間隙。縮圖由同一份 GLB 沿輪面軸線正交烘製，五款共用置中構圖；原廠圖示不變。造型參考使用 [Apex SM-10RS 的凹面和輪輻側銑](https://apexwheels.com/wheels/forged/sprint-line/sm-10rs) 與 [Enkei RPF1RS 的深輪面、外唇和螺栓座](https://enkei.com/shop/wheels/racing/rpf1rs/)。
- **重建**：依 [建模規格](blender-modeling-spec.md) 從共享 Blender 母檔匯出候選。遊戲只讀正式 GLB，商品卡由 Blender Cycles 讀取同一份 GLB 離線烘製。

## 驗收

`node --test tests/wheel-rims.test.js` 驗證經濟／舊存檔契約、資產預算、4 車 × 5 款 × 2 畫質裝配，以及蒼鋒 GT 和夜鋒 GT 的卡鉗間隙。`tests/wheel-rims-browser.spec.js` 驗證實際介面流程與輪組；實體 iOS／Android、低階 GPU 效能和正式發佈仍需獨立驗收。請勿把軟體 WebGL 或靜態資產測試視為實機效能證明。
