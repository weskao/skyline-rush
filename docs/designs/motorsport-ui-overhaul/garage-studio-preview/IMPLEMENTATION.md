# Skyline Studio：車庫與試玩商城設計交接

本交付是可開啟的設計原型與獨立概念稿，不是遊戲實機畫面。以桌機 1440×810、手機直向 390×844、平板直向 820×1180 為首批驗收面；試玩兌換示意不實際結算。

## 參考取捨
- [Gran Turismo 7：GT Auto](https://www.gran-turismo.com/gb/gt7/manual/gtauto/02)：把車輛、車漆與輪框作為同一車輛個人化流程中清楚分工的工作區。
- [Forza Horizon 5：Autoshow 與 Garage](https://support.forza.net/hc/en-us/articles/4410403589395-How-to-Add-Your-DLC-Cars-to-Your-Garage-on-FH5)：把目錄、詳情及回到車庫分為可預期的層級。本設計不使用 DLC、真實價格或付費擁有權。
- [Need for Speed Unbound：個人化與 Driving Effects](https://www.ea.com/en/games/need-for-speed/need-for-speed-unbound/features)：效果是可獨立檢視的車輛個性；保有舞台、不複製其遊戲圖像。
- [Project Hub HUD](https://github.com/weskao/project-hub/blob/9e17dd4736d1ed083b01a3d162adf78679126368/src/styles/hud.css)：切角、冰青選取邊、暖色細底線、掃光。所有遊戲圖示沿用 Skyline Rush。

## 版型合約
| 工作區 | 桌機／平板橫向 | 手機直向／較窄平板 |
|---|---|---|
| 共用導覽 | 76 px 品牌頂帶、61 px 六分頁底列；內容兩側 clamp(14px,3vw,48px)。 | 50 px 頂帶、62 px 固定底列、44 px 最小操作區；底列不可遮住內容。 |
| 車款／車漆／特效 | minmax(0,1.64fr) minmax(310px,1fr)：左車輛舞台，右邊可捲動的工作欄。 | 舞台約 29svh、不低於 146px，平板直向 37svh；內容獨立捲動。既有車門與視角用膠囊工具列。 |
| 試玩商城 | Garage 內的獨立全寬工作區（無新付費路由）；一次顯示三種餘額；約 17% / 1fr / 27% 導覽、目錄、詳情。 | 分類橫向滑動、商品兩欄（窄屏必要時一欄）；手機按商品摘要開啟底部詳情。平板直向可保留目錄和詳情兩欄。 |
| 任務／收藏 | 以完整閱讀板取代永遠常駐大車模，三欄任務、四欄收藏是最大目標。 | 兩欄、窄屏必要時一欄；保留狀態文字、進度條與空狀態導向。 |
| 摺疊 | 垂直鉸鏈左右接管不同工作欄，避免操作區跨鉸鏈。 | 水平鉸鏈上方為車輛或摘要，下方為目錄與操作；需另做實機驗收。 |

## 互動落地
1. 六個既有分頁事件、aria-pressed 與單一導覽 instance 不變。商城不是新付費路由；返回保留所選車輛及既有裝備。手機詳情關閉後把焦點送回商品。
2. 保留 Project Hub 冷色選取加暖色薄底線；240ms 只動局部光層，掃光僅細指標。焦點獨立，44 CSS px hit target 不縮。分類、選車及裝備不得播放鏡頭移動、全區淡入或閃光。
3. 額外頁面：明確開啟車輛檢視才出現相機／車門工具，依當前車款支援；商品詳情與確認可在窄屏用底部表層，約 180ms／位移不超過 5 px。減少動態、舒適模式及停用特效時立即進入。
4. 選取不扣點；沿用現有試玩 port、確認、取消、餘額不足、重試、取得、套用與結果。暖色是主要動作，冰青是焦點跟選取；已取得、已套用要有文字及圖示。
5. 只使用待驗收的 UI 尺寸與構圖，不以概念畫取代 runtime 控制，也不新增 renderer／生成圖進遊戲 bundle。實機先驗證 1440×810、390×844、820×1180 與 844×390，前後用同車與同商品。

## 圖片來源和可重現性
- index.html、studio.css、studio.mjs 是可執行比較原型；各裝置的圖由原型直接繪製，不由總覽裁切，不靠點陣放大。
- source/showroom.png、source/store.png 是 ImageGen 原始場景板，無 UI、虛構文字、車款；無法確認生成模型的具體版號。
- 蒼鋒 GT 主視角／檢視角使用遊戲 GLB、Three.js 及燈光繪製，其他車輛、色票、輪框與效果取用官版圖庫。
- WAVE3_DEMO_ITEMS、WHEEL_RIMS 擷取的試玩資料僅供校對。初始餘額 20／0／0，賽事完成示意 40／70／0，取得與套用分開。
- masters 是直接輸出的 PNG；screens 是同原生像素的 WebP。文件顯示寬高最多取原生圖的 1/3，3× 密度指文件實際預覽，不混用 viewport 尺寸。
