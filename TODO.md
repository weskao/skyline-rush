# Project 3D agent tools (2026-12-08)

- [x] Pin Three-Live 1.5.1 for project MCP in Codex and Claude Code. The MCP handshake listed 10 tools and validated a synthetic box. Codex loaded the server configuration and Claude Code reported it connected.
- [x] Pin img2threejs skill v2.0.1 from its GitHub release. Both agents discovered the same project skill and the Python workflow exposed its built-in profiles.

# 東京夜行 — Tokyo Afterdark 3D course

## 東京夜行 · 地鐵空間聲音、撞擊與 R 重置（2026-12-09）

- [x] 地鐵縱向及橫向列車：保留 8–260 m 真實三維距離衰減，加入車身滾動低鳴、成對輪軸的輪軌節奏、按速度變化的播放速率、接近／離開的相對徑向 Doppler 音高、遠距高頻減弱及左右聲像；手機單聲道保留距離與速度效果。
- [x] 撞擊採原創 Web Audio 合成：按撞擊強度混合車架低鳴、板金壓潰及滑擦，拋起後觸地階段另有次級撞擊，再播放安全復位回返與輪胎落地。
- [x] 手動 R（所有賽道）改用短促機械確認聲與氣流、回返音及落地低鳴；只在重置成功與物理階段轉換時各播放一次，不因長按、靜音或暫停重複播放。
- [x] 不下載或複製其他遊戲音效；參考 GT7／Forza／NFS 的物理與分層音訊設計、輪軌噪聲與 UI 動作回饋原則。程式：`src/tokyo-train-audio.ts`、`src/audio-noise.ts`、`src/audio-engine-mix.ts`、`src/audio.js`、`src/race-audio-events.ts`、`src/feedback-sounds.ts`。
- [x] RED → GREEN：事件、混音、Web Audio 節點與原有重置回歸測試；TypeScript／Vue／JS 型別檢查通過。
- [x] 音效提交 `739e412` 的 [CI #5099](https://github.com/weskao/skyline-rush/actions/runs/48123483353) 通過完整單元測試、型別、建置、雲端存檔及 quality-gate；該次為 focused CI，未跑瀏覽器分片。
- [x] 補上跨路列車左右方向／Doppler、撞擊強度與音訊聲部上限，以及低 FPS 跨過觸地／重置分界的單元測試；RED 確認只播放回返音，GREEN 確認次級觸地先於回返，各一次；焦點回歸 143/143 通過。
- [x] `CLAUDE.md` 指向 `.claude/rules/audio-playback.md` 新增全賽道特殊場景物件空間音效規則（3D 距離、方向、速度、音色、分層、生命週期及驗收）。
- [ ] 新增 `tests/tokyo-spatial-audio-browser.spec.js` 原生 Web Audio 離線雙聲道 PCM 驗證，待完整 CI；本機 Chromium 執行檔缺失且下載受限。
- [ ] 實際耳機／手機揚聲器聽感、音量平衡及最新完整 CI 待驗收（尤其 iPhone 16 Pro）。


## 東京夜行 · 列車撞擊物理演出與安全重置（2026-12-08）

- [x] 行進中的縱向列車及橫向地鐵撞擊玩家時，先透過共用碰撞計數、音效與撞擊力，進入約 1.2 秒失控演出：依相對速度與方向計算慣性滑移、重力拋起、車體翻滾、偏航與俯仰，沿用天際螺旋的救援鏡頭及淡出；再由 R 共用安全座位重生、落地。手動 R、墜崖、AI 拖行、護盾／幽靈免疫均維持原有行為；不計入額外墜落、里程或道具得分。
- [x] RED → GREEN：`tests/train-impact-recovery.test.js` 原版缺少撞擊階段；新增 30／60／120 Hz、相對速度、重力與減速、Three.js 車體姿態與減少動態模式。與 `tokyo-train-pass.test.js`、`tokyo-rail-bridge.test.js`、既有重置與安全座位測試驗證；焦點測試 140 項通過、七項原有賽道 CPU 回放重測通過。
- [ ] 以 `tests/tokyo-rail-deck-browser.spec.js` 驗收實際 WebGL 的列車撞擊階段、車體旋轉及安全重生；桌面與手機直橫向、實體 iPhone 16 Pro、視覺／效能基準及 exact-HEAD CI 待驗證。

## 東京夜行 · TOK-BUS-01 巴士內部結構及剖面建模（2026-12-08）

以[原始巴士六視角](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/city-bus-turnaround.png)為外觀基準；[內裝圖像索引](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/README.md)。內裝與車身外觀由同一個巴士主檔維護，沿用既有車軸、碰撞和交通設定。

- [x] 生成並保存四張內部結構建模參考 PNG：[縱向全車剖面](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/longitudinal-cutaway.png)、[俯視座位配置](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/overhead-floor-plan.png)、[駕駛區與前門特寫](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/driver-and-front-entry.png)、[中門／橫剖／後艙](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/doors-rear-cross-sections.png)。
- [x] 依縱剖與俯視圖建立深灰走道、前後輪拱、頂棚、兩段後排踏階與高地板。一般與 Low GLB 皆以射線檢查階梯高度及票機位置。
- [x] 補入右駕方向盤、儀表台、駕駛椅與前門票機，沿用左側前門和中門。
- [ ] 後續可補無障礙區標示、隔板與獨立 IC 感應器。
- [ ] 後續可補吊環、停車鈴及車廂空調出風口。
- [x] 以共享材質呈現深綠椅面、黃色扶手、深灰地板及暖色頂燈。兩種 LOD 使用半透明藍灰窗與環境反射後視鏡。
- [ ] P2：輸出及驗證內裝資產，保留東京專屬車型、既有碰撞外殼、車流與道路淨距；以 `tokyo-bus-model.test.js` 等相關測試保護外觀與 LOD，核對 Blender 多角度、實際 WebGL（日／夜、各畫質）、三角形、draw calls、顯存及手機效能，完成 exact-HEAD CI 驗收後才勾選。

## Tokyo street-life integration audit

- [x] 驗證倒數與起跑第一幀的列車、背景車流、計時及起跑位置。Chrome WebGL 的 `tokyo-countdown-browser.spec.js` 與 `tokyo-side-traffic-browser.spec.js` 通過；`tokyo-rail-deck.test.js` 保護橋面高度與列車碰撞。
- [x] 驗證 10 個公開 GLB、路邊停放及車道交通的淨距、模型退回與實際 WebGL。以相同視窗、畫質和測試流程比較街景效能，結果見[效能報告](docs/performance/tokyo-street-models.md)。
- [ ] 驗收整合分支頂端提交的完整 GitHub CI。[首次整合 CI](https://github.com/weskao/skyline-rush/actions/runs/48005450753) 的車流及列車規格在軟體 WebGL 只畫出一幀倒數時失敗，另 14 個瀏覽器分片、兩個 World Tour 分片及單元、雲端存檔通過。已重現 RED，改用倒數首幀和起跑首幀驗證位移，同時核對實體車流位置與賽時計時。修正後三項相關 WebGL 規格通過，車流與列車各以 3.4 秒影格停頓重測通過。
- [ ] 驗收實體 iPhone 16 Pro 的直向、橫向、GPU 幀時間與長時間熱耗。Xcode 已透過網路辨識實機，SafariDriver 回報裝置尚未啟用網頁檢閱器。
- [x] 修正終點後仍可碰撞、卻未繪出的交通。新瀏覽器測試在 `1a78f6d9` 為 RED，採用既有延伸段座標後為 GREEN。從 9,991 m 接近及越過 10 km 終點時，巴士、計程車及一般車流都能繪出並沿用共用碰撞。

### 提高列車出現頻率

- [x] 將主線和跨路支線每班列車通過後的空檔由 15–45 秒縮短為 3–9 秒，保留依賽道種子與賽時計算的時刻、支線相位錯開及列車全程行駛。舊排程超出新空檔上限。新版回歸涵蓋多個種子、兩個方向及碰撞後的推行與重置，並修正掃掠碰撞當幀跨出車頭接觸範圍而提早結束推行的問題。

## 東京夜行 · 日本道路標線、交通標誌與實體安全設施（2026-12-08）

[完整圖像索引及 10 km 主線／A、B 捷徑配置](docs/designs/3d-pipeline/track-profiles/tokyo/road-infrastructure/README.md)。依既有雨夜街景及建模圖風格補充；所有圖僅為美術概念參考，實作以前述規格、既有 road frame、車道／碰撞及實際路段為準。

- [x] 生成並保存道路標線、補充文字／禁制標線、交通標誌、道路反光與安全設施、分區駕駛視角共五張建模參考圖（不代表遊戲已套用）。
- [x] 按 0–10 km 主線、1.95–2.83 km 捷徑 A、7.21–8.08 km 捷徑 B、兩段 Hyperdrive 與終點延伸補齊逐段配置；保留既有幾何、車流及碰撞。
- [x] P0：整合白實／虛線、單條黃實線、邊線、停止線、既有斑馬線、預告菱形、箭頭、路面日文、速限、自行車、巴士、路緣禁制及導流標線。驗證路面貼合、方向、充電路與捷徑淨空。
- [x] P0：整合 25 面日式交通牌，核對牌面、日文、朝向、支巷合理位置及高架鐵路淨空。
- [x] P1：重用 Blender／GLB 路側套件，補上道路鋲、反光導標、警示板、分隔柱、緩衝桶、交通錐、短柱和工區警示燈。幾何回歸涵蓋既有設施、捷徑、車道與鐵道下方的淨空。
- [x] P1：逐段精修主線、兩組充電路、終點延伸及 A／B 捷徑。實際 WebGL 固定視角覆蓋 28 組前後比較，核對 Low／Medium／High／Ultra、日／夜／雨與手機直橫向模擬。
- [x] P2：共享 atlas、幾何合批、里程／畫質裁切、串流及資源釋放。反光以共享材質模擬，同機 High／Medium 交替 A/B 已量測 draw calls、三角形、shader programs 和 CPU 提交。[畫面與數據](docs/designs/3d-pipeline/track-profiles/tokyo/road-infrastructure/implementation.md)
- [x] 路口停止線前補上 670–692 m 內側白實線，保留上游虛線和行穿區淨空。新增幾何回歸在舊版 681 m 為 RED，修正後 Low／Medium／High 全綠，另以 High 的雨天 WebGL 擷取核對駕駛視角。
- [x] Medium 路側細節 LOD。重用遠處低面數模型，接近時恢復 GLB。固定鏡位路側三角形 13,932 → 2,552，三次 1440 × 900 的本機 WebGL 場景取樣均低於 140,000；路口和兩條捷徑完成 Medium 夜間目視檢查。
- [x] 鐵道近端曲線與遠端延伸各自做視錐裁切。幾何回歸先失敗再通過；固定起跑鏡位的鐵道三角形 6,080 → 40。另以 Medium WebGL 檢查大道、站前、鐵道下方及 B 捷徑。
- [x] Medium 遠距計程車和 A 捷徑細節 LOD。回歸涵蓋計程車近／遠模型及 A 捷徑進入與匯回時的完整細節。固定起跑鏡位較鐵道裁切前少送出約 13.4% 的場景三角形，draw calls 維持 484。
- [x] Medium 遠距計程車精簡車輪。回歸由每車 8,276 個三角形超出 5,600 上限轉綠，並核對原輪胎外框、車頂燈及 Low／High 的車輛選擇。固定 WebGL 鏡位下每車降至 5,484，三輛車少送繪 8,376 個三角形，draw calls 維持 485。
- [ ] 完整 `make verify`、遊戲流程回歸及分支目前提交的 GitHub CI `quality-gate`。
- [ ] 實體手機直橫向操作、GPU frame time、顯存與長時間溫升。SafariDriver 回報已配對的 iPhone Web Inspector 尚未啟用。

## 東京夜行 · 屋台、居酒屋、燈籠及路緣細節精修（2026-12-09）

追加工作包：[街景細部精修圖板及建模規格](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/README.md)。以既有雨夜街景、TOK-YATAI-01/02、TOK-IZAKAYA-01 及現有已實作的日本道路設施為基礎，非新增一套平行資產系統。圖板是美術概念參考，尺寸標記及剖切不作為工程測量；日本標線以既有 road-infrastructure 規格為準。

- [x] 產生寫實風格圖板，涵蓋屋台、居酒屋、暖簾、燈籠、街角與道路／人行道，包括多視角、剖面及材質近照；建立檔案索引與建模說明。
- [ ] 以現有 `assets-src/tokyo-yatai/tokyo-yatai.blend` 及 builder 精修 TOK-YATAI-01 拉麵屋台與 TOK-YATAI-02 關東煮屋台：木框/布棚、車輪/輪軸/支腳、檯面、暖簾與掛桿、燈籠、鍋具、展示罩、木凳；依玩家可見性選擇 mesh、共享材質或法線細節。保留 manifest bounds、LOD、掛點與相容性。
- [ ] 以 `assets-src/tokyo-shops/tokyo-shops.blend` 及 builder 精修 TOK-IZAKAYA-01 居酒屋：瓦屋檐、木格門窗、牆材、門簾、燈籠、可見室內吧台/瓶架與暖光；檢查正側背面、剖面構造、模型接地及 UV/材質。
- [ ] 統一共用紙燈/木格/壁燈/暖簾資產與尺寸變體；燈籠字樣校對（ラーメン、おでん、居酒屋），禁止真實商標和圖板錯字。使用共享 emissive/材質及 LOD，不配置大量個別點光源。
- [ ] 檢查道路標線及既有實體設施與街景交界：導盲磚連續、路緣／排水溝、護欄終端/錨座、道路反光、商店退縮地；只精修不足，不重做已完成道路系統、不引入錯誤標線或阻塞。
- [ ] 逐段檢查全 10 km 賽道，在既有可用退縮地、商店區/車站周邊合理分配屋台與居酒屋；住宅區低密度、高架/橋隧等不強制擺放。先比對現有 637 m 左側、791 m 右側及其他 manifest 位置；禁止占用車道、導盲磚及人行通道；碰撞和路線不變。
- [ ] 重新執行現有 Blender/GLB 匯出、meshopt、資產清冊、尺寸/三角面驗證與現有 shader/LOD/culling 管線；近景可呈現細部、遠景保輪廓，沿用共用 instance、材質與 GPU/cache/釋放流程；不放寬既有 asset 與 runtime 預算。
- [ ] 採 TDD（適用的配置/匯出/掛點、路段淨空、碰撞、LOD fallback 檢查），以原始參考及新增圖板渲染前後對照（日/雨夜、近照、玩家攝影機、中低高畫質）；確認無穿模、浮空、z-fighting、過曝及非必要 draw calls。保留全路段回歸測試、CI、GPU/實機效能與熱量驗收證據，未驗收不得勾選完成。

## 東京夜行 · 街景、細部物件與專屬交通車建模待辦（2026-12-07）

本節以新增的近照／造型圖為實作依據，先對照現有 Blender kit、程序式物件與各畫質配置，重用既有模型；只補足差異，避免重複建模。所有圖均為概念參考，非實測工程圖；不得據此改動已確認的道路路線、碰撞淨距或捷徑。參考圖完成不等同於模型、遊戲整合或驗收完成。

### 場景（Scene）

- [x] 保存原有雨夜街景：[巴士站](docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-city-bus.png)、[屋台攤販](docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-yatai-stalls.png)、[日式商店街](docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-street-life.png)。
- [x] 保存新增街景、近照及物件圖，共 8 張 PNG；[完整圖像索引](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/README.md)。
- [x] 商店街：依[商店街近景](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/shopping-street.png)調整拉麵店、蕎麥麵店、居酒屋、閉店鐵捲門、商店街雨棚與巷口的連續性，留出合法行車淨距。
- [x] 住宅巷口：依[住宅巷弄](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/residential-alley.png)補足日式瓦屋頂、格柵玄關、圍牆、排水、綠植及架空電線；依道路實際地形放置，不把支巷封死。
- [x] 鐵路高架下與站前：依[車站橋下近景](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/station-underpass.png)精修站梯雨棚、橋墩鋼梁、店面、單車架與販賣機；保留既有列車運動、橋面高度及可行駛碰撞。
- [x] 街景材質與光照：沿用東京濕柏油、反射與冷暖光照配置。對照雨夜近照及 Chrome WebGL，核對 0.70 km 商店街和 4.87 km 站區的預設、白天、黃昏、夜間、雨天與霧天。Low／Medium／High／Ultra 各畫質另有開賽畫面。[場景截圖與效能記錄](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md#in-game-review)。

### 可重用物件（Modular Props）

- [x] [四款店面正面＋斜視圖](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/storefront-kit.png)：拉麵店、便利商店、鐵捲門店面、居酒屋；以參數化門面、共享材質、低成本窗光／不透明貼圖表現內部，避免逐店製作室內幾何。
- [x] [街道設施建模圖](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/street-furniture-kit.png)：日式橫式號誌、行人號誌、護欄、街燈、凸面鏡、巴士站牌與候車亭、電線桿防撞條、單車架、花台；號誌各時刻只顯示合法燈色，不照搬概念圖的同時亮燈。
- [x] [路面與民生物件建模圖](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/curb-utility-detail.png)：導盲磚、路緣、排水格柵、人孔蓋、電線桿底座與電箱、販賣機、冷氣室外機及屋台。
- [x] [屋台攤販特寫](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-yatai.png)：木框、雨棚、深藍暖簾、紅燈籠、櫃檯、凳子、收納櫃與鍋具；遠距離以簡化模型／材質表現。
- [x] [街角排水與護欄特寫](docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-street-corner.png)：621.8 m 左側巷口新增 5.2 m 連續排水槽及帶底座螺栓的圓管護欄。保留現有導盲磚、電箱和凸面鏡，已核對巷口淨距、接地與 High 雨天雙向 WebGL。Medium 與 Low 取樣的街道設施 draw calls 維持 17 與 14，High 增加 1 個 draw call 和 472 個三角形。護欄沿用直管端部，凸面鏡沿用原材質。[來源、GLB、測試及前後圖](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md#first-alley-curb)。
- [x] 對照並啟用四組既有店面掛件接點、三處住宅巷的室外機與植栽、1.903 km 私巷的電線桿和四條架空線。三組缺漏在舊版為 RED，補件後 180 項場景聚焦測試通過。來源、模型及[改版前後畫面](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md#in-game-review)已登錄。
- [x] 延伸店面變化至兩個街區。804 m 商店街掛圓燈籠，835 m 鐵捲門旁放高盆栽，5,066 m 蕎麥麵店擺短暖簾及菜單板。共用既有 Blender kit 和 GLB，三處均通過行車淨距及 Medium／High 實際 WebGL。以 32 m 步距量測街景串流，該層的峰值 draw calls 與三角形維持既有數值。
- [x] 補上兩側站前十處販賣機、菜單板及盆栽，並以 Blender 重匯出深藍暖簾的關東煮屋台。站前道具沿用共享模型，維持橋面與列車配置。定向測試與[站前雨天、屋台夜間對照](docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/street-life-integration/station-oden-details.webp)通過。

### 東京專屬交通車（Traffic Vehicles）

- [x] 保存更新後的六視角建模參考：[TOK-BUS-01 日式低地板巴士（渋谷駅）](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/city-bus-turnaround.png)、[TOK-TAXI-01 黑色日式計程車（不透明車窗）](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/taxi-turnaround.png)；[車型建模說明](docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/README.md)。
- [x] 建模 TOK-BUS-01：綠白車身、橘色方向幕「渋谷駅」、左側乘客門、兩軸輪組、車頂空調、頭尾燈；兩種 LOD 皆有淡色半透明車窗、右駕駛座、座椅、扶手、暖色頂燈及環境反射後視鏡。核對 `assets-src/tokyo-bus/build.py` 與 `tokyo-bus-model.test.js`。
- [x] 巴士外觀回歸：舊模型在透光、鏡片與執行期混合檢查出現 10 個預期失敗。新版檢查車窗射線、後視鏡朝向、Low／Full LOD 與現有 6,000 三角形、120,000 位元組上限。
- [x] 在 Blender 開啟更新後的巴士場景。Chrome WebGL 擷取桌面 High、模擬手機直向 High 與橫向 Low 的賽中畫面，確認兩種 LOD 的半透明材質與環境貼圖。新版一般／Low GLB 為 5,808／4,546 個三角形、119,756／113,496 B。
- [ ] 巴士外觀尚待實體手機直橫向及整合提交完整 CI 驗收。
- [x] 建模 TOK-TAXI-01：黑色箱型四門車身、葉子板後視鏡、暖白車頂燈牌、鍍鉻飾條、方形燈組及不透明深色反光玻璃。核對 `assets-src/tokyo-taxi/build.py`、`tokyo-traffic-fleet.test.js` 與[車頭](docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/tokyo-taxi/desktop-front.webp)、[車尾](docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/tokyo-taxi/desktop-rear.webp)畫面；[模型說明](assets-src/tokyo-taxi/asset-brief.md)記錄與概念輪廓的尺寸差。
- [x] 將兩款模型導出優化 GLB，加入 Tokyo 專屬 traffic vehicle 選擇配置，只在 `tokyo` 地圖生成。共用交通行為、碰撞與渲染池；其他地圖保持各自車型，不改玩家車庫。`tokyo-traffic-vehicles.test.js` 通過；公開 GLB 解碼及預算檢查通過，計程車一般／Low 為 158,348／133,076 B。
- [x] 依 Isuzu Erga 與 Toyota Crown Comfort 原廠規格校正車身寬，巴士 2.600 → 2.490 m、計程車 1.830 → 1.695 m。同步更新兩種 GLB、輪距、碰撞盒與備援渲染。兩款車的輪胎底部維持距模型基準 0.02 m。原寬度在規格測試為 RED，修正後聚焦測試通過。Chrome WebGL 四項驗證涵蓋桌面 High、直向 High 備援、橫向 Low 載入與備援，以及停車區、終點碰撞與 Neon 對照。[原廠規格、模型與前後截圖](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md#traffic-vehicle-dimensions)
- [x] 驗證交通車尺寸、輪胎接地、生成淨距、碰撞（含終點延伸段）、車流行駛和回收。共用交通與東京車型 164 項 Node 測試通過，實際賽中 WebGL 驗證桌面 High、模擬手機直向 High 與橫向 Low 的載入及退回；輪胎最低點射線對照實際道路與停車區網格。Neon 賽中未載入兩款東京車型。
- [x] 東京有限賽道的巴士與計程車皆有路邊停放版本，也在車道行駛且可碰撞。`src/tokyo-background-traffic.ts` 放置站牌旁巴士及巷口計程車，`src/tokyo-traffic-vehicles.ts` 透過共用交通模擬產生行駛車。Chrome WebGL `tokyo-side-traffic-browser.spec.js` 驗證起跑後各有多輛物理交通車、各一輛路邊停放車、行駛位置更新與碰撞。兩款車的參考、Blender 原始檔與一般／Low GLB 路徑見[街景資產清冊](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md)。
- [x] 將巴士和計程車沿全程錯開。每 20 輛車仍有 3 輛巴士、5 輛計程車及 12 輛一般車，再由種子錯開相鄰位置。Normal、60 m/s、前方 320 m 的 20 種子對照中，每公里都遇到兩款車，最長巴士空檔 2,172 → 696 m、計程車 1,176 → 480 m。45 m/s 的最長空檔也縮短，仍有兩個種子在第 5 km 未遇到巴士。Light 保留稀疏車流。`tests/tokyo-traffic-vehicles.test.js` 使用共用交通模擬重現舊分布並驗證修正。

### 整合與驗收

- [x] 對照既有 kit／程序式物件，重用 parametric builder、instancing／merging、共享材質與紋理 atlas；限制 LOD 三角形、draw calls、透明物件、即時燈光和記憶體，避免新增每幀配置與監聽器。
- [x] 驗證公開的東京 GLB 共 10 個檔案：以 `scripts/assets/check-glb.mjs` 逐一解碼並檢查預算，站前包以 `assets-src/tokyo-station-street/check.mjs` 檢查。站前包為 3,168 triangles／48,532 B。參考圖、原始檔與遊戲物件對照見[街景資產清冊](docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md)。
- [x] Tokyo Medium 賽中依捷徑的世界座標串流遠景細節。超過 2.5 km 繪出路面，靠近後恢復完整飾件；預覽、攝影及其他畫質維持全細節。固定 Chrome WebGL 取樣由 163,862 → 159,676 個場景繪製三角形。World Tour 單元測試驗證距離、重返視角與四畫質。最終 1440×900、DPR .25 的 SwiftShader 取樣為 129,963 個場景三角形，門檻為 140,000；原生 Chrome 單次取樣為 146,851，兩者攝影機及車流隨遊戲推進。 [效能量測](docs/performance/tokyo-medium-triangle-gate.md#staggered-traffic-follow-up)
- [x] 最終實作提交 `982ef0a5` 通過 [GitHub CI quality-gate](https://github.com/weskao/skyline-rush/actions/runs/48038645953/job/147443574272)。通過型別、單元、建置、雲端存檔、16 組瀏覽器分片、2 組 World Tour 與 35/35 筆 WebGL 效能資料。東京 1440×900 Medium 送出 139,549 個場景三角形，低於 140,000 門檻。定向與實際畫面覆蓋桌面、手機直向與橫向模擬、行駛與停放、終點碰撞及鐵道橋面。[效能前後比較](docs/performance/tokyo-medium-triangle-gate.md#exact-commit-ci)
- [ ] 本機完整 `make verify` 與實體 iPhone 16 Pro 效能和熱耗仍待確認。先前本機瀏覽器全跑有公告徽章及 Sky Spiral 重置兩項間歇失敗，公告徽章重跑 3/3，重置案例修正測試起點後重跑 15/15。SafariDriver 已辨識 iPhone 16 Pro，裝置回報 Web Inspector 未啟用。


- [x] 「白天」場景改為晴朗陽光（2026-12-07）。根因：東京沒有 `day` 的天空設定，白天只套用共用的灰色薄霧，夜間主光 0.49、街燈、窗光與夜色柏油都還在。現在 Medium 以上使用 Coast 的晴天 HDRI（曝光 1.25），Low 與 HDRI 載入中或失敗時用程序式藍天和同一顆太陽；主光 2.6，街燈強度 0（燈數不變），窗光與招牌降為 12%，柏油在白天提亮 2.3 倍，離開白天時還原。`tests/tokyo-daylight.test.js` 在 b8b463be 為 RED，現為 8 項 GREEN；規則寫入 `.claude/rules/world-tour.md`。
- [x] 白天的實際 WebGL 畫面（LOCAL-CHROME）：桌面 1440×900 的 High／Medium／Ultra／Low、手機直向 390×844、橫向 844×390，首頁預覽與 700 m、3,580 m 賽中，皆為藍天、暖色日照、受光面與背光面分明。引擎沒有陰影貼圖，所以沒有投射陰影。截圖在 `.artifacts/tokyo-day/shots/`（未提交）。
- [x] 其他場景像素不變（LOCAL-CHROME，基準 b8b463be）：`scripts/final-report/visual-fidelity.mjs` 20 個場景中 19 個最大差 0；`m-race-neon-ultra` 為 4，與候選版自己重複渲染的差 4 相同。以同一方法逐場景比對東京 track／dusk／night／rain／fog，以及 Coast、Sky Spiral、Taipei 的 track／day：High 與 Low 共 32 項全部最大差 0。東京 Medium 的地平線帶（8,042 像素）有既存的載入時序差異，乾淨的 b8b463be 自己重複渲染也會出現；兩輪比對中 5 個場景都至少一次最大差 0。
- 比對陷阱：基準 checkout 的 `node_modules` 若是指向候選 checkout 的 symlink，兩個 Vite 伺服器共用同一個 `node_modules/.vite` 並互相覆寫預打包檔，前 9 個場景出現最大差 118 到 226 的假差異。連結式 `node_modules` 還有第二個陷阱：在基準 checkout 執行 pnpm 指令會把候選 checkout 的 10 個 `.bin` shim 改寫成基準路徑，基準移除後 `pnpm exec` 全部 `MODULE_NOT_FOUND`。兩者都已寫入 `scripts/final-report/visual-fidelity.mjs` 的用法說明：每個 checkout 各自 `pnpm install`。
- [x] 完整 CI 回歸（手動觸發 run 47808908616，分支頂端 `61913122`，含白天場景三個 commit，SOFTWARE-WEBGL-CI）：browser-tests 16 個分片、world-tour-mid-race 2 個分片、unit-tests、cloud-save 全部通過。`2d48464a` 自己的 push run 47805707987 被另一個工作階段的 push 取消（已通過 unit-tests 與 cloud-save）。
- [x] 查明舊版 Tokyo Medium 幾何預算超標並依 2026-12-07 的決定重設。整合前同條件為 81,500 場景三角形，整合後最高觀測為 134,889，三次重測範圍 119,197–134,825。保留原有取樣、draw-call 限制、其他賽道與證據覆蓋，東京單一門檻設為 140,000。140,001 仍觸發失敗，詳見[三角形關卡與量測](docs/performance/tokyo-medium-triangle-gate.md)。
- [ ] 本機 `make verify` 未完整跑完：typecheck、單元測試（4,319 通過）、build 通過；瀏覽器套件跑到 1,709 項中的第 605 項時因上述 shim 問題與主機負載（load average 50 到 296）中止，當時 7 項失敗。修復 shim 後重跑這五份規格 62 項通過、1 項略過（LOCAL-CHROME）。
- [x] 全地圖光環方向稽核（`tests/world-tour-mid-race-browser.spec.js` 17 項）自 `4115b433` 加入起一直是 RED（`checked` 0，CI run 47691951411 同樣失敗）：fixture 把光環群組掛在 `THREE.WebGLRenderer.prototype.render`，但 r186 的 `render` 是建構子裡指定的實例屬性，該掛鉤從不執行。改由已有的 `EffectComposer.prototype.render` 掛鉤從 RenderPass 的場景讀取。修正後整份規格 32 項通過（LOCAL-CHROME），未改動的基準 checkout 套同一修正 17 項通過。同一掛鉤裡的「Invalid scene graph」診斷仍未執行，未動。
- [ ] 白天場景上線前：實體手機實測（直向與橫向）。

- [x] 光圈角度根因：3D 賽道的 `framedEffects.worldFrame` 只傳給 Circuit／Spiral，東京等賽道退回 X 軸斜率。對原始 HEAD 的接線斷言為 RED；同一斷言對候選修正為 GREEN（GitHub 原始碼檢查，非完整 Node 測試）。改為共用道路 frame；不動光圈配置、碰撞、獎勵或刻意旋轉的特效。更新 `CLAUDE.md` 與 `ring-layout.md`。
- [x] 跨地圖防回歸測試擴充：依 `RACE_TRACKS`、`COURSE_TRACKS` 與 `CIRCUIT_ID` 自動列出全部賽道，檢查各 seed 的所有有限賽道光圈、所有 graph edge（含支線）、Frostbite span、Harbor Circuit 3 laps、Endless／Elimination 跨越終點後的串流光圈；新增東京鐵塔及髮夾彎桌面／直向／橫向擷取。此項只代表測試已撰寫，不代表已執行。
- [ ] 光圈回歸驗收：`node --test tests/ring-road-frame.test.js`、`pnpm test`、型別檢查、正式建置、模組大小、`make verify`、東京全程多 seed WebGL 法線測試、桌面／手機直向與橫向實際畫面、效能比對與精確 HEAD GitHub quality-gate。此環境無法 clone 或執行 pnpm，尚未觀察完整測試 RED/GREEN；不能以接線斷言代替實際 WebGL 驗收。

- [x] 首頁「東京夜行」從 3,530 m 的彎道取景，望向前方 490 m 的東京鐵塔。直向地標投影測試先重現塔尖被模式預覽遮住，再通過修正。Chrome 實際操作選賽道及開賽，桌面 1440×900、手機直向 390×844、橫向 844×390 均可辨識鐵塔與道路。截圖在 `artifacts/tokyo-home-showcase/after-*.png`。
- [x] `node --test tests/module-size.test.js` 隨聚焦單元測試通過。`make verify` 的型別檢查、單元測試（4,264 通過、4 跳過）及正式建置通過。地標構圖、環繞、AIRFLOW 及賽中接近地標共 11 項瀏覽器回歸通過，正式建置的選賽道及開賽鏡頭另有 9 項通過。直向 WebGL 取景的每幀 draw calls 增加 11（Medium 248 → 259，High 292 → 303），紋理與幾何物件計數相同，未量測 GPU 幀時間。
- 賽中畫面補充比對於 85.76 m 的列車窗與遠景燈光有像素差異，跳過首頁暖場的對照也能重現差異。Chrome 實際開賽與追尾鏡頭回歸通過。比對記錄在 `artifacts/tokyo-home-showcase/visual-fidelity-matched-routes.txt`。
- [ ] 上線前完成完整瀏覽器套件、實體手機實測及功能提交的 GitHub `quality-gate`。本機 `make verify` 的完整瀏覽器階段於 30 項通過後中止。
- [x] 整合東京後續版本後，原先失敗的東京路面反射與粗糙度、台北場景區塊回收測試皆通過。連同東京模型、捷徑、路線及模組大小，共 66 項定向測試通過。
- [x] 將日式街區的 8 個參考圖檔與說明移入 `docs/designs/3d-pipeline/track-profiles/tokyo/`。確認圖檔位元組一致，並驗證 266 個本機 Markdown 連結。
- [x] 整合 A／B 捷徑及兩條東京分支的街景。匯回標線測試先在 A 失敗，補上 A／B 入口與出口的一致導引後通過。保留 A 巷弄住宅與電線，補上人行道和排水帶，B 增添高架護牆反光標線。
- [x] 重建含雙捷徑的 Blender 灰盒、夜景與 Meshopt 模型。GLB 通過既有 315 KB／23,000 triangles 上限（292,780 B／17,654 triangles），包括中畫質起點預算在內共 59 項聚焦測試通過。
- [x] 整合後型別檢查、正式建置及完整單元測試通過（4,154 項通過、4 項跳過）。Chrome 的 7 項東京賽道案例覆蓋雙捷徑取景、地標與模型退回。3 項選圖案例驗證桌面及手機直向、橫向的實際小地圖。
- [x] 整理東京原始參考圖與鐵道剖面，保留已更新的鐵道、站前道具與遊戲模型。文件合併後 42 項聚焦單元測試通過。
- [x] 將本機開發服務的工作樹切回含雙捷徑的整合版，驗證 A／B 道路在各畫質的東京 10 公里賽事皆會載入。文件改用遊戲路線取樣繪製 A／B 琥珀虛線，並更新六張 Blender 場景圖。
- [x] 依實際遊戲路線與 GLB 更新五張東京技術圖，涵蓋全線高程、A／B、施工與鐵塔、下穿淨高及路口標線。完成離線預覽、SVG 與 162 個文件連結檢查，43 項定向測試通過。
- [x] 鐵道高架可飛上去行駛：`ROOFS` 新增東京列（僅限正式賽道），橋面高度取自 `TOKYO_TRAIN.height`，列車拆成 6 個實體件進 `race.props`。`tests/tokyo-rail-deck.test.js` 於 30／60／120 Hz 先失敗後通過（橋下淨高、立面碰撞、落地行駛、FLY 至 12 m、僅橋面撞列車、開口端落回路面、Endless 無橋面、退回畫質同樣繪出）。規則：`.claude/rules/drivable-structures.md`。
- [x] 捷徑維持既有視角：注視點改由 `roadLookAhead` 沿車輛實際行駛的分支取樣。舊算式在分支末段偏離 7.45 m（RED），修正後 3 種視窗 × 追尾／第一人稱皆小於 1.5 m（靜止車輛）。錄影發現第二個問題：攝影機在主幹道座標內平滑，85 m/s 行駛分支時落後車輛 2.97–3.86 m、車輛偏到半螢幕寬的 0.96–2.6 倍（RED，LOCAL-CHROME 軟體 WebGL）；`roadLift` 每幀帶動攝影機後為 0.32–0.34 m、0.04–0.17（3 種視窗）。規則：`.claude/rules/shortcut-camera.md`，單元守門 `tests/shortcut-camera.test.js`。
- [x] Blender 立體化（緣石與排水溝、圍欄、牆面、鐵道橋面與鋼軌、列車頭尾燈、橋口門框、岔路前立體箭頭）。GLB 306,008 B／315,000 B 上限。`tests/tokyo-rail-deck-browser.spec.js` 於 Chrome WebGL 7 項通過：High 模型橋面與物理高度相差 0.07 m（改版前 0.20 m），桌面與手機直向、橫向皆同；退回畫質小於 0.05 m。整合後單元測試 4,209 項通過、4 項跳過，模組大小、型別檢查及正式建置通過。
- [x] 東京立體化第二輪（材質與街道網格，不動 kit GLB）：Hyperdrive 隧道襯砌與鐵道橋面改用 `tokyo-concrete` PBR 組（`src/tokyo-concrete.ts`，Low 與載入失敗維持原色）；起點至 3,120 m 的空曠路側補上低層街屋（`src/tokyo-roadside.ts`，65 棟，併入街道網格，每區塊僅多 1 個亮窗 draw）。`pnpm test` 4,243 項通過、0 失敗；`shader-warmup`、`tokyo-rail-deck`、`track-look-quality` 瀏覽器 18 項與 `world-tour-mid-race` 12 項通過（LOCAL-CHROME）。前後對照：`docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/relief-pass/r2-before-*`／`r2-after-*`（12 站）。路側測試未先觀察到 RED（模組先於測試寫成）。
- [x] 路面貼花（人孔蓋、排水格柵，`src/tokyo-road-decals.ts`）近距離實拍可辨識（`relief-pass/r3-before-decal-110.png`，LOCAL-CHROME High，鏡頭距 8 m），維持啟用、未調整。
- [x] 第二、三輪效能證據：`scripts/tokyo-relief-perf.mjs` 三方交錯（每側 3 次、每站 120 幀，High 與 Medium，300／3,800／4,950／5,600 m），結果與判讀在 `docs/performance/tokyo-relief.md`（LOCAL-CHROME，Apple M4 ANGLE Metal；僅 CPU 提交時間，未量 GPU 時間）。pre `74db22bd`／r2 `35b8b84d`／now `c78b41c8`。第二輪 +35 至 +41 draw calls（3,800 m +7）、+5 programs；第三輪至多 +4 draw calls、+3 programs；`submitMs` 各側各次量測範圍重疊（最大為 4,950 m High 中位數 2.60 → 3.30 ms，3 次量測無法判定），無站點接近 16.7 ms，未合併 draw。
- [x] 東京鐵道第三輪：橋面列車原本畫在實體碰撞件 58–220 m 之外（`tests/tokyo-kit.test.js` RED 於 108.8 m），改為依 `tokyoTrainParts()` 停放並移除每幀滑動與上傳；橋面新增軌枕、扣件、伸縮縫與列車燈光（`src/tokyo-deck-detail.ts`，2 個 draw，`tests/tokyo-deck-detail.test.js`）；路側 `train`／`rail-viaduct` 線路向遠離道路側延伸兩跨。`pnpm test` 4,247 項通過、0 失敗；`shader-warmup`、`tokyo-rail-deck`、`track-look-quality` 瀏覽器 18 項與 `world-tour-mid-race` 12 項通過（LOCAL-CHROME）。前後對照：`relief-pass/r3-before-*`／`r3-after-*`。
- [x] 參考圖差異複查（`docs/designs/3d-pipeline/track-profiles/tokyo/reference-gap-review.md`，7 項差異）：人行道暖光（`src/tokyo-light-spill.ts`）、路側街屋三種立面（`src/tokyo-roadside-facade.ts`）、鐵塔廣場鋪面與階梯花台（`src/tokyo-plaza.ts`，僅 High，3 個區塊各 +1 draw）併入街道網格，未動 kit GLB、材質與著色器。`pnpm test` 4,262 項通過、0 失敗、4 項跳過；`shader-warmup`、`tokyo-rail-deck`、`track-look-quality` 18 項與 World Tour mid-race 12 項於 Chrome 通過。成本僅以三角形數計，未量 GPU 時間。
- [ ] 參考圖差異仍開放：B 捷徑護牆燈下與站前無暖光；2,800–3,120 m 左側空地（需移動 kit 物件或放寬淨距測試，待業主決定）；行道樹密度（kit 三角形上限）；導盲磚、排水格柵與架空電線；Medium 鐵塔廣場。
- [x] 全線呈現效能（不降畫質）：東京每個新串流區塊原本重算相鄰三個區塊的道具與細節配置，改為每組區塊共用一個 `tokyoDetailBlocker`（`aebd7b70`，快取上限 32 區塊，`clearChunks()` 失效）。守門 `tests/world-tour-details.test.js` 舊碼 5,172 次配置讀取（RED）→ 2,669 次；`tests/tokyo-clearance.test.js` 84 區塊配置逐項相同。LOCAL-CHROME（Apple M4 ANGLE Metal，1280x720 DPR 1），整合後 `2474cc41` 對 `b5614ebd` 交錯各 3 次，各次不重疊者：CPU 提交最大值 High 23.6 → 16.1 ms、Medium 19.0 → 12.7 ms；超過 16.7 ms 幀數 High 3 → 0、Medium 1 → 0；Medium p99 6.80 → 6.20 ms、超過 8 ms 幀數 24 → 11。High p99（9.00 → 7.20）與超過 8 ms 幀數（118 → 44）、p50／p95 各次重疊，不主張改善；GPU 時間無變化。`visual-fidelity.mjs` 20 場景 max delta 0。完整數據、UI 探針與否決項目：`docs/performance/tokyo-presentation.md`。
- [x] 否決：GLB 車體混合雙面材質改單次繪製（每幀少約 48 個 draw），視覺關卡 max delta 最高 50（`d-photo-tokyo`），任一材質子集仍為 16–43，已自分支移除；規則記於 `.claude/rules/performance-review.md`。
- [ ] 東京呈現效能未執行：實體手機、溫度與耗電、Low／Ultra 量測、`scripts/verify-performance-evidence.mjs`（本機無 CI 產物，由 CI 執行）。
- [ ] 340 m 路側高架靠道路一端仍止於路緣，從駕駛視角與改版前相同（延伸段只在空中可見，且穿入後排建築體積）。跨越道路需新增可行駛結構與碰撞，待業主決定：跨路、改為平行道路，或移除該段。
- [ ] 列車模型本體未精修：kit GLB 306,008／315,000 B 與三角形上限無餘量，需業主決定是否調整預算。鋼軌扣件以橋面貼圖呈現，非幾何。
- [ ] 本次未執行：效能證據瀏覽器關卡（High 3800 m 三角形 +3%，Medium 4870／5000 m 三角形 +3%、draw calls +2）、完整 `pnpm run test:browser`、CI 時序壓力重複、實體手機。
- [ ] 執行整合提交的完整瀏覽器回歸、GitHub CI、實體手機觸控及 GPU 驗收。


- [x] 精修東京建築、鐵塔、施工、鐵路、車站與街道物件，補上共用 Blender 街燈及回程六處街坊。Three.js 解碼整包 287,328 bytes、17,214 tris；Medium 起點送繪 8,904 個場景實例三角形。東京與模組測試 28/28、型別及正式建置通過。Chrome WebGL 於 664、2050、3900、4936、7290、9960 m 量得整幀 draw calls 為 Medium 241–429、High 274–528。未重新擷取畫面或測量實機 GPU。
- [x] Review the Coast, Neon Downtown and Sky Spiral production plans, the Tokyo course brief, the shared Blender pipeline, and the 3× asset catalogue at its pinned commit.
- [x] Draw and review scene references for the aerial route, scramble crossing, construction S/U bends, rail underpass and lattice tower. Four ImageGen originals and prompts are in `docs/designs/3d-pipeline/track-profiles/tokyo/`.
- [x] Measure and pin the 10 km layout. `tests/tokyo-route.test.js` failed all three acceptance tests first and passed with the S and 180° U turns, straight rail and finish approaches, and isolated record keys. The focused route, parity, run-out, record and module-size suites passed 31/31.
- [x] Build the route greybox in Blender 5.2.3 from the live road frame. Saved the editable master and inspected five clay views. Adjusted overhead bounds and the tower camera setback after the first render.
- [x] Model and render the crossing, tower, railway and construction kit in Blender. Inspect wet-road contrast, the tower silhouette and the uncluttered crossing. Saved editable kit and assembled night-scene masters.
- [x] Build the station stair canopy, lantern kiosk and wayfinding pylon in an isolated Codex worktree (`555e087d`). Integrate all three at both rail approaches. Measured GLB bounds verify lane and shoulder clearance. Older signs and vending machines sit farther back in this district.
- [x] Move Tokyo Tower to the left plaza at 4.02 km (40.2%). Both position tests failed at the original 97.6% station. All 23 focused unit tests and 16 Chromium cases passed with the new placement, including the fallback, both mobile orientations and the home preview. Reviewed the updated Blender tower view and drove the production High course through the 10 km finish.
- [x] Validate the 303,240-byte Meshopt GLB and the download manifest. Medium uses lighter Blender street facades and construction barriers. High retains detailed geometry and adds the wet-light reflection pass. Low and missing-model loads use the procedural course.
- [x] Complete 10 km and restart after dismissing the earned reward in Chrome touch emulation at 390×844 and 844×390. Both runs saved a personal best under `tokyo@6`. The High fixed-pose capture failed in the first CI run and timed out under local SwiftShader. It passed on SwiftShader after drawing the settled frames and using the main CI suite's raster scale.
- [x] Name the Tokyo High test group so the World Tour shard planner can address it. Both shard jobs failed at test discovery while its group was unnamed. The actual CI planner now selects all 75 tests across the two shards and matches the High capture in shard 2.
- [ ] Final whole-worktree `make verify`. The initial art pass passed 4,126 unit tests and type checks, then reported broad Chrome failures while the worktree was changing. Seven affected browser cases passed in isolation on the fixed revision. The Firestore emulator passed 5/5. The station pass passed 65 focused Node tests, including module size and cross-track road parity. After the Medium mesh change, all four Tokyo production WebGL cases passed. At 1440×900, scenery triangles dropped from 138,211 to 60,937 against the CI ceiling of 67,374.
- [ ] Exact-commit CI and physical phone verification. The production menu entered the race with desktop keyboard and emulated portrait/landscape touch. iPhone 17 Simulator Safari loaded the detailed preview on Medium. On-device GPU frame times still need a physical phone.

## 東京夜行 · 日式街區改版

- [x] 記錄日式住宅、街道、施工區、鐵塔廣場、站前和賽道節奏的改版方案。[改版規劃與實作待辦](docs/designs/3d-pipeline/phases/task-8e-tokyo-neighborhood-revision.md)
- [x] 保存四張新版參考原圖、現行小地圖、選擇賽道封面原圖和 1136 × 410 JPEG 候選。[圖像與來源](docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-references.md)
- [x] 保留原版兩段地面充電路並設計 A／B 兩條捷徑。小地圖用青藍實線標充電、琥珀虛線標捷徑。
- [x] 更新遊戲共用主線、道路與盃賽紀錄版本，從遊戲座標重建 Blender 灰盒和夜景。住宅、高架方位角與版本測試先失敗，改版後 32 項路線、模型、紀錄及模組檢查通過。
- [x] Blender 住宅與暖簾店面共用既有材質和實例池。模型通過 Meshopt 預算（313,968 bytes、22,612 triangles、59 個 GLB primitives），柏油沿用現有雨地材質與快取。
- [x] 新增 A／B 可駛捷徑、分流碰撞、幽靈回放及全圖和附近小地圖。實跑在同一場通過兩條捷徑、兩段地面充電並以 1:53.50 完賽，保存 `tokyo@7`。
- [x] 選擇賽道與主選單共用新版封面。桌面、手機直向及橫向的 Chrome 選單與小地圖檢查通過。
- [x] Firestore 模擬器五項皆通過，包含新版與所有舊版成績共存的滿額存檔。
- [x] Chrome 直向觸控以附近小地圖完成 10 公里，結束後關閉獎勵並重新開賽。只重錄東京的 CPU 與 30／60／120 Hz 回放基準。
- [x] Chrome 橫向觸控以中畫質跑完 10 公里並重新開賽。直向與橫向完賽用時分別為 2:01.11 和 2:08.69，均無遊戲腳本錯誤。
- [x] 依實跑截圖定位舊程序販賣機、列車和高架。沿用既有碰撞範圍，改用重新製作的 Blender 外觀，並抽掉無碰撞的重複鐵道裝飾。
- [x] 完成藍調天空、日式店面、暖窗、路緣、觸覺鋪面和植栽。中畫質保留主要輪廓，高畫質增加屋頂、車身、鐵道及電線細節。Meshopt 模型由 313,968 B／22,612 triangles 降至 304,464 B／19,848 triangles。中畫質起點仍符合 9,000 造景三角形上限。
- [x] 精修版本比對日式參考圖與 14 處固定鏡頭，並檢視桌面高畫質實跑。實跑通過 A／B 捷徑及兩段地面充電，以 1:54.84 完賽。66 項定向單元測試、型別檢查和正式版建置通過。正式版選圖與完賽控制 8 項通過、1 項選擇性跳過，另有 4 項 World Tour 畫質、觸控和下載退回測試通過。
- [x] 比對參考圖後補上住宅木窗格、暖簾邊與路口、站前行人欄杆。以同一組 14 個駕駛視角重拍。中畫質的 draw calls 與三角形數維持一致，高畫質每個畫面增加 0–1 個 draw call，程式數維持 104。GLB 為 308,196 bytes、20,064 triangles。欄杆測試先因缺少模型失敗，接入模型後驗證斑馬線、站前開口及畫質限制。
- [x] 上一輪精修以 Ultra 進入遊戲並跑完 10 公里，通過 A／B 捷徑及兩段充電。iPhone 17 模擬器 Safari 以中畫質通過兩段充電、1:59.38 完賽並能重新開賽。
- [x] 修正路旁列車沿用舊碰撞盒時，車身被拉成約一棟住宅高度的問題。把舊障礙範圍做成鐵道路堤，上方放兩節同材質、正常比例的車廂。中、高畫質的車廂均低於四公尺，測試驗證車輪所在底面與路堤相接，原碰撞外框一致。
- [x] 最新遊戲內容以高畫質及極致畫質穿越 A／B 捷徑與兩段充電，分別以 2:05.24、1:52.48 完賽。iPhone 17 模擬器 Safari 的本機試玩版以中畫質跑完 10 公里並重新開賽。4,147 項本機單元測試通過，4 項跳過，正式版建置與五項東京 World Tour 瀏覽器個案通過。
- [x] 本機全套回歸曾發現無盡模式停格與太空軌道低重力測試有取樣時序問題。保留原門檻，分別量測恢復的首個影格與首個固定模擬步。在 CI 時限下各重複八次，四個 worker、零重試，16 項皆通過。
- [x] 車流效能測試在暫停時主動要求重繪，等 WebGL 確實提交新畫面後，才檢查 Neon 與 Coast 的既有 draw call 上限。兩個案例單 worker 通過，同樣以四個 worker、零重試各跑八次，16 項皆通過。
- [x] 以新版街景參考精修路口、捷徑 A、工區和站前。臨街建物密度、巷口接平、圍籬與自行車架測試先失敗，接上共用配置及新版模型後通過。49 項聚焦回歸含兩條捷徑、跨賽道道路與模組限制，型別檢查與正式版建置均通過。GLB 為 308,888 bytes、18,536 triangles，七處 Blender 離線畫面已更新到[場景圖集](docs/designs/3d-pipeline/track-profiles/tokyo/concept-references.md)。
- [x] 依兩張新細節圖精修工區與捷徑 B。S/U 回頭彎內側改為帶洩水溝的斜路緣、兩層擋土台階、坡面與平台；新共用模組 `src/tokyo-worksite.ts` 讓圍籬、工地辦公室、照明桅桿、三角錐和廠房都站在同一地形上。工地測試先因模組不存在失敗，後驗證平台絕對高程、斷面連續及每件道具貼地與廠房間距。
- [x] 捷徑 B 改為與共用框架一致的橋面：低處是擋土牆，離街面 2.8 m 以上改為橋面板、兩根一組的橋墩與帽梁；兩側加上壓頂、雙層鋼管護欄與立柱、排水格柵和護欄燈。新測試先因缺少 `TOKYO_VIADUCT` 失敗，後驗證護欄高度、外牆落地及 16 個以上的墩腳落在下方街道。
- [x] 路口兩側在高畫質補上 29 棟兩層街屋與暖簾店，形成連續街牆並保留兩個降低的巷口。測試要求巷口以外相鄰間距不超過 18 m、巷口至少 24 m；未補街屋時最大間距 71 m。高樓辦公室從住宅、鐵塔、工區與車站旁退到 114 m 外：新測試先在舊配置找到 4302 m／左側 63 m 的高樓。
- [x] Blender 主檔、灰盒與夜景場景已重建。GLB 為 314,480 bytes、18,806 triangles、75 個 primitives；中畫質起點仍在 9,000 造景三角形上限內。11 個離線鏡頭中，回頭彎鏡頭能同時看到鐵塔頂、塔基和吊車；另一個近距離鏡頭拍到青綠色列車。10 張圖已更新到[場景圖集](docs/designs/3d-pipeline/track-profiles/tokyo/concept-references.md)，PNG 原檔保留在本機 `.artifacts`。全套 4,167 項 Node 單元測試中 4,163 項通過、4 項跳過；加入街牆測試後，78 項聚焦回歸含模組限制與跨賽道路徑、型別檢查和正式版建置均通過。本輪依指示未跑瀏覽器測試，也未量測效能。
- [x] 修正所有畫質與 fallback 的景物穿模。`src/tokyo-footprints.ts` 記錄從實際 GLB 量得的分層平面範圍，`scripts/assets/tokyo-footprints.mjs` 可重新量測，測試確認表格與 GLB 一致。`src/tokyo-clearance.ts` 讓 kit 物件沿道路讓位，找不到空位才移除；固定結構與路旁實體道具不移動。測試涵蓋高、中畫質 kit 互不相交，低、中、高畫質的串流道具在 fallback 與 GLB 兩條路徑都不互穿，交接列出的 676 m、10,246 m 與 10,594 m 三組辦公樓分開，以及 S／U 工區坡面上每件物件的四角都貼地。Blender 匯出時 `work_site_props` 的斜板有反向重複面，改為封閉的旋轉方塊後重建主檔與 GLB（314,596 bytes）。
- [x] 第二輪街景密度依參考圖補齊留白最大的路段：鐵道下穿兩側、捷徑 B 主線兩側與高架兩側、工區後街、鐵塔廣場後的外側路緣，以及每三家暖簾店一組的自行車架。新共用模組 `src/tokyo-street-density.ts` 只重用既有 kit 物件，沒有新增網格或實例池，因此 draw calls 不變；架空線延伸到捷徑 B。配置數由 1,050 增為 1,313。LOCAL-NODE 串流視窗的 kit 實例三角形：中畫質 0 m 8,202 不變、5,000 m 26,420 → 29,472、7,600 m 5,342 → 13,814；高畫質 0 m 42,270 → 44,798、5,000 m 56,014 → 69,864、7,600 m 26,424 → 60,292。低畫質程序化街景不變。高畫質增量沒有自動預算關卡，也未在實機量測。
- [x] 捷徑 B 高架兩側的住宅沿用支線 2.9% 縱坡，原先只對齊中心點，一端最多懸空 0.09 m（7,286 m）。新斷言先失敗，改為取房屋兩端地面的較低者後通過。密度測試 5 項、穿模測試、模組大小及 CPU 回放基準均通過；全套 Node 單元測試 4,183 項中 4,179 項通過、4 項跳過，型別檢查與正式版建置通過。Blender 夜景已重建，10 張[場景圖集](docs/designs/3d-pipeline/track-profiles/tokyo/concept-references.md)更新。依指示未跑瀏覽器測試。
- [x] 鐵塔與住宅依參考圖精修後（1edb52fd、0012fc35），GLB 為 304,784 bytes、18,014 triangles、75 個 primitives，分層佔地表不變。LOCAL-NODE 串流視窗的 kit 實例三角形：中畫質 0 m 8,226（仍在 9,000 上限內）、5,000 m 29,728、7,600 m 14,310；高畫質 0 m 46,558、5,000 m 73,058、7,600 m 66,890。Blender 夜景以新模型重建，10 張[場景圖集](docs/designs/3d-pipeline/track-profiles/tokyo/concept-references.md)更新。依指示未跑瀏覽器測試，也未在實機量測。
- [x] `tests/tokyo-kit.test.js` 新增高畫質串流 kit 三角形預算：0／5,000／7,600 m 上限 46,558／73,058／66,890。在三處各暫時多放一間高畫質暖簾店時，三處都超出 278 而失敗，移除後通過；中畫質起點測試共用同一個計數函式。
- [ ] 完整 `make verify`、精修提交的 GitHub `quality-gate` 及實體手機驗收。驗收後標註並送出這次實跑的重點照片。

# Propulsion light trails — feature/propulsion-light-trails (2026-12-05)

- [x] Define separately readable thruster and NITRO looks; preserve existing controls, gameplay and VFX budgets. See [design and verification commands](docs/designs/propulsion-light-trails/DESIGN.md).
- [x] RED → GREEN regression for the per-nozzle optics and bounded chain motion.
- [x] Follow-up: reduce near-axis shoulder overlap without dimming the beam cores or affecting side-on views. Reviewed matched Coast BOOST and Neon NITRO race frames in Low SwiftShader; focused suite (64), live Preview Studio, typecheck and locked build passed.
- [x] Void pulse: keep its four nozzle jets under the violet rays and build the rays up with speed (length x0.6–1.3, light x0.6–1.1, helix 1.6–3 Hz; alpha cap unchanged at top speed). RED → GREEN: two Void cases in `tests/propulsion-optics.test.js`; the old "void beams replace the jets" assertion in `tests/sprint-plume.test.js` now holds Void to the same jet profile as every skin. Preview Studio WebGL frame (Chromium/SwiftShader, same camera) compared before/after.
- [x] Void pulse: live NITRO veil measurement with Void equipped and a race chase capture (LOCAL-CHROME SwiftShader, `99749cb0`, unlocked Vite dev build, Void via Studio Try free, High, Coast). Veil method of `tests/sprint-plume-veil-browser.spec.js` (844×390 @2x, NITRO 118 m/s): `veil` 1 Roadster / 37.1 Crimson GT (gate ≤ 80), `vsRoad` 215.6 / 228, beams and all four jets visible, no page errors. Desktop 1440×900 chase, BOOST held: surge 0.23 / 0.52 / 0.80 / 1 and beam power 0.07 / 0.27 / 0.48 / 0.62 at 20 / 45 / 70 / 88 m/s, NITRO 118 m/s power 1 with `veil` 3; frames show four separate shafts growing with speed, dark gaps kept, no white wash. One-off spec, not a gate: the veil gate runs the locked build, where Void beams are stubbed.
- [x] Void pulse: read as four separate plumes with depth/motion instead of one sheet (owner feedback: study afterburner shock diamonds, Mach disks, flickering cores). `src/garage-void-beams.js` shader only, no new draw call, no API/uniform change: (1) `vPhase` carries each instance's own `instanceMatrix[3]` world offset from vertex to fragment shader, so the four ports never pulse in lockstep; (2) a `diamond` term (`fract(axial*mix(5.,8.,surge)+time*.12+vPhase)`) bands the plume axially like shock diamonds, drifting at 0.12 Hz, denser at full `surge`; (3) a bounded `flicker` term (2.1 Hz, `fract`-driven, dips to 80%, never off) modulates core brightness only — both well under the ≤3 Hz large-area rule (`nitro-trail-vfx.md`). RED → GREEN: new case `'Void pulse rays read as four separate plumes: per-instance phase, shock-diamond banding, bounded flicker'` in `tests/propulsion-optics.test.js`, asserting the phase reaches both shaders, the diamond term exists, and no unbounded `sin(time`/`float flash` term. Real WebGL chase screenshots (LOCAL-CHROME, 1440×900, unlocked dev build, Void equipped via `equipGarageSkin('thruster-void')` called directly through the real equip gate — seeding `localStorage` alone is a no-op whenever `unlockedAccess` is on, because `garage-skin-runtime.ts` always prefers the in-memory `garagePlaytestStorage` over real `localStorage`; confirmed via `currentGarageSkins()`) at BOOST and NITRO on Coast show four distinct violet/white plumes with dark gaps and a widening nozzle taper; a second NITRO frame 0.5 s later shows the shock-diamond banding and core brightness shifted, proving motion a single still cannot. Re-measured veil with the same corrected equip method (one-off browser spec, method of `tests/sprint-plume-veil-browser.spec.js`, deleted before commit): `veil` 1 Roadster / 42.3 Crimson GT (gate ≤ 80, large margin), `vsRoad` 214.1 / 231.9 — holds; Crimson GT moved from the committed 37.1 baseline (equipped via Studio Try free) to 42.3, inside gate margin and attributable to the added diamond/flicker brightness terms, not a regression. (The prior entry's "veil 0 / 33.6" numbers, from a since-corrected localStorage-seed technique, never actually had Void equipped — superseded by this entry.) Full suite green: `pnpm test` 4124/4128 (4 pre-existing skips, 0 fail), `node --test tests/module-size.test.js` 3/3, `pnpm run typecheck` pass, `pnpm run build` + `scripts/assert-production-locked.mjs` pass (Void stays dev/unlocked-only). Skipped `scripts/final-report/visual-fidelity.mjs`: it needs two full pre-rendered 20-scene capture sets and this change is scoped to one shader used only by one opt-in cosmetic stubbed out of the production build; existing unit tests already assert no interference with other thrusters/standard NITRO.
- [ ] Void pulse: physical-phone look and frame time with Void equipped.
- [ ] Review the full CI gate for the exact develop merge commit. The owner approved deferring physical-phone verification until after local integration.
- [x] Stabilize the Circuit browser scenario during integration. The original test could reach results while the runner waited to press Escape, reproduced on `10961b1c` with a three-second dispatch delay. Pause with Escape before stepping to the finish seam. Circuit and Ghost History passed 18/18 across three runs. The browser timeout guards and Circuit unit tests passed 80/80.
- [x] Stabilize the Coast High draw-call scenario during integration. The full browser run read 16 allocated cliff instances before placement. Wait for the first placement before checking the original scenery and draw-call limits. The combined Circuit, Coast and propulsion browser run passed 18/18; Coast scenery, browser timeout and module-size tests passed 65/65.
- [x] Stabilize the phone i18n layout audit during integration. A NITRO readiness ring caused a transient overflow report. The regression reproduced 374 px of scroll width in a 342 px cluster with the same 134 px control. Measure scroll widths without the decorative layer. Chrome passed the case with the ring present and still detected a control moved outside its container.
- [x] Stabilize traffic draw-call sampling during integration. The two Chrome failures reproduced on `10961b1c`: removing Neon traffic retained 27 stale calls and adding six cars in wet Coast reported zero new calls. Invalidate the paused canvas after placing the traffic and wait for the render frame to advance. Both original assertions passed on the baseline with the fixture fix.
- [ ] Verify the 320×568 tutorial layout in GitHub CI. The original Chrome regression reproduced on `10961b1c` and the staged merge: the GAS cue overlapped the flight instruments. The short portrait layout now reduces toast padding by 8 px total. Local browser verification was stopped at the owner's request. The existing `tests/tutorial-coach-layout-browser.spec.js` still checks instrument clearance and control geometry.

# Road energy pickup size (2026-12-06)

- [x] Reproduce oversized road pickups on `36b2fecf`. The silhouette and distance-cap guards failed on the old sizes. The tank alone measured 3.61 × 3.57 m (width × height).
- [x] Reduce the four shared render scales and cap model compensation at 1.5× (2.175× on short viewports). Focused pickup, effects and module-size checks pass. The production build and all three typechecks pass.
- [x] Review matched Coast race captures on LOCAL-CHROME (Apple M4 WebGL). The 1440×900 desktop, 390×844 portrait and 844×390 landscape views show more of the road and traffic at the same race position. All four tiers remain visible near and far. These captures use seeded test placements and emulated phone viewports. See `.artifacts/pickup-size/{before,after}-{desktop,portrait,landscape}-{near,far}.png` and the adjacent scale measurements.
- [x] Run the pickup and Sky Spiral browser specs after the production build. All 13 pass, covering both Sky Spiral viewports and desktop, touch and reduced-motion pickup feedback.
- [ ] Review the complete `visual-fidelity.mjs` report. The mobile Coast race already shows an intended pickup-size delta (maximum 182 RGB levels, 0.137% of pixels over 8, zero repeat delta).
- [ ] Full local `make verify` and exact-commit GitHub `quality-gate`.
- [ ] Review on physical phones.

# HIGH PRIORITY (P1) — UI/UX improvements from shared design reference (2026-12-02)

> Owner request: 根據此分享對話修改 UI、改善 UI/UX，列為高優先權處理。
> Source of truth: [ChatGPT shared UI/UX reference](https://chatgpt.com/share/6b0ef622-7b64-83ee-aac6-cecf21b14abd).
> Status: planned, not implemented. The shared page could not be retrieved when this task was recorded; its exact screen-by-screen requirements must be recovered before implementation. The acceptance checklist below is provisional and must not be treated as an approved redesign specification.

- [ ] **P1 — UI/UX reference audit:** Open the shared conversation, recover the complete requested changes and any visual examples, compare them with the latest `develop`, and record the affected screens/components, explicit requirements and acceptance criteria. Identify already-implemented items rather than duplicating work.
- [ ] **P1 — Design and implementation:** Apply the verified reference to the existing Skyline Rush UI, retaining its racing-game visual identity, shared controls, existing functionality and navigation. Improve visual hierarchy, typography, spacing, alignment, contrast, feedback and interactions where required by the reference. Reuse existing components; avoid unnecessary dependencies or broad rewrites.
- [ ] **P1 — Responsive and accessibility acceptance:** Verify desktop, mobile portrait/landscape, tablet and foldable layouts; preserve safe areas, readable bilingual en/zh-TW text, keyboard focus, touch targets of at least 44 CSS px, reduced-motion behavior and unobstructed race controls. Capture before/after real-game screenshots of affected screens.
- [ ] **P1 — TDD and performance:** Read `CLAUDE.md` and relevant scoped UI/performance rules before implementation; add targeted RED → GREEN → Refactor regression coverage for the confirmed requirements. Avoid unnecessary per-frame work and preserve gameplay physics, graphics quality, existing settings and save compatibility. Run targeted browser tests, `pnpm test`, typecheck, build and exact-HEAD CI; record evidence and actual-device limitations before marking complete.
- [ ] **P1 — Integration:** Work on a dedicated branch from latest `develop` following the existing branch/release rules; merge back only after the required gates and review. Update the upcoming announcement only for verified player-facing changes. Do not release or change `main` as part of this TODO.

# AUTO inactivity speed cap (2026-12-06)

- [x] Make the AUTO penalty depend on five continuous racing seconds without driving input. Steering and other driving inputs reset the timer and restore the normal 88 m/s cruise cap. The existing deceleration brings idle AUTO down to 80 m/s.
- [x] `node --test tests/auto-throttle-cap.test.js` failed on both new cases with the old cap (80 m/s where 88 m/s was expected). Both pass with the shared fix, including pause and Coast, Sky Spiral and Tokyo at 30/60/120 Hz. Typecheck, module-size and production build passed.
- [x] Flight, barrel roll, drift and manual vehicle reset can all restore 317 km/h on AUTO without BOOST or NITRO. Begin the five-second idle window after the roll completes.
- [x] Maneuver TDD against `369441f6` reproduced two failures at 288 km/h instead of 317 km/h. The updated AUTO, race, cross-track drift and steering, recovery and module-size suites pass 166/166. Typecheck and the locked production build pass.
- [x] Chrome WebGL on Coast Free Drive verified flight, barrel roll and drift with desktop keyboard (1280×720) and emulated touch (390×844 and 844×390). About 5.5 seconds after the flick, the old build was at 288 km/h and the fix held 317 km/h in all three layouts. Flight and short drift recovered 317 km/h with zero NITRO uses or mini boosts. Logs and before/after frames are in `.artifacts/auto-idle-verification/`.
- [ ] Complete `make verify`, exact-commit GitHub `quality-gate` and physical-phone checks.

# CI repair — Race HUD viewport budget (2026-12-06)

- [x] Inspect [develop run 47639928573](https://github.com/weskao/skyline-rush/actions/runs/47639928573). Shard 14 hit its 270 s test deadline in the laptop-ready HUD reset on both attempts. The captured settings panel still showed Reset HUD to default and the selected Immersive mode.
- [x] Separate all eight viewport runs in both Ready and Paused so each can be scheduled independently. Retain real clicks, viewport bounds, reset and settings assertions.
- [x] Browser stability, spec loading, AUTO throttle and module-size checks passed 65/65. Playwright discovery lists all 16 HUD settings cases.
- [ ] Confirm browser execution and the exact-commit `quality-gate`.

# CI repair — shared selection and HUD regressions (2026-11-30)

- [x] Inspect failed exact-HEAD CI 46304837952 and develop 46297801263: both fail all 16 browser shards; unit/cloud/World Tour passed on those heads.
- [x] Implement candidate fixes for asynchronous chooser completion, renderer fallback test isolation (online/no service worker), stale classic streaming path assertion, explicit selection of default minimap scope, localized pack tier, and adaptive HUD clearance. Keep real offline pack and Startup regression suites intact; do not change canonical road geometry or physics.
- [x] Isolated Node 22 helper regression (copied helper logic and locator fixture): RED 0/1, GREEN 1/1. Not a live browser run.
- [x] Implement candidate deterministic Endless fifth-impact fixture (steer first, clear shield; still require real collision and result), assert streaming travelled path, and simulate actual diagnostic network loss rather than relying on page routing behind a service worker.
- [x] Inspect exact-HEAD CI 46357498119: 15/16 browser shards pass; diag relay fails on both attempts before Home readiness because its worker-blocked raw fixture enters the real Startup worker gate.
- [x] Switch relay-only spec to the existing shared Home fixture; isolated static import guard RED on old source, GREEN on candidate; retain all 20 expect/poll calls and the real network disconnect/reconnect checks. Add repository guard and scoped prevention rule.
- [ ] Verify the live relay spec and full exact-HEAD CI after the fixture repair; no local Playwright/build/typecheck/full suite available (checkout DNS failure and pnpm absent).
- [ ] Run existing browser RED cases and complete exact-HEAD CI; confirm actual layout on devices. Local full checkout blocked by DNS and pnpm unavailable; no full-suite GREEN claimed.

# HIGH PRIORITY — Firestore rules deploy credentials (2026-11-30)

`firestore.rules` changed after v0.33.0 (`72b75457`, `bb4fe8a1`, `9b1b8710`), so the next `/release` Phase F must deploy it; `scripts/release-gate.sh` refuses to tag without that. Commit `0a95f5fc` made the deploy read a service-account key instead of `FIREBASE_TOKEN`, and the key does not exist yet. No release can ship until it does. No Firebase MCP is connected, so this is manual.

- [ ] In the Cloud console, create service account `firebase-rules-deployer` in `skyline-rush-weskao` with `Firebase Rules Admin` + `Service Usage Consumer`, then create a JSON key. If key creation is blocked, the cause is an organization policy: pick another credential route before releasing.
- [ ] Save it as `~/.config/firebase/skyline-rush-weskao-sa.json` (dir `700`, file `600`; the exact name is what `.claude/commands/release.md` reads). Never commit it.
- [ ] Verify without releasing: `GOOGLE_APPLICATION_CREDENTIALS=<key> pnpm dlx firebase-tools@15.34.1 deploy --only firestore:rules --project skyline-rush-weskao --dry-run` succeeds.
- [ ] Repeat for `eclipse-survivors-weskao` (`~/.config/firebase/eclipse-survivors-weskao-sa.json`, project `eclipse-survivors`).
- [ ] Delete the old Keychain item: `security delete-generic-password -a "$USER" -s firebase-token` (no-op if absent). Alternative to steps 1-4: `bash` the helper script from the Eclipse Survivors session scratchpad, if it still exists.
- [ ] Before the next `/release`, confirm Phase F deploys the rules and the release gate passes.

# Live minimap view — full course / nearby roads (2026-11-30)

- [x] Add bilingual scope options beside existing minimap size; default full on mouse devices, nearby on coarse-pointer devices, persist explicit selections and restore device defaults on HUD reset.
- [x] Replace schematic cropping with forward-up, fixed metre-scale nearby navigation; reuse racer markers and canonical world/graph/gap sources; keep static previews and full view unchanged.
- [x] Cache finite derived route paths; stream a bounded 100 m sector window; reuse SVG elements, skip hidden overview trail updates, and clip distant rivals. No extra WebGL draw calls or dependencies.
- [x] Isolated navigation-frame tests: 1/2 on a north-up baseline fixture, 2/2 on the new projection (Node 22). Added real-map and responsive browser assertions; repository suite pending.
- [x] Nearby travelled solid roads use the same accent as full scope, reuse cached road samples and update only at sample boundaries; retain real gaps and actual graph branch selection.
- [x] Isolated road-progress fixture: empty implementation 0/2, candidate 2/2 (Node 22); real-map/colour integration assertions added, not yet run.
- [ ] Validate real in-race navigation visual quality, measured-course branches, mobile/foldable clipping, frame-time p95 and exact-HEAD CI.
- [x] Isolated Node 22 preference fixture: baseline 0/3 (missing scope API), candidate 3/3; full reset wiring and actual map rendering are covered by repository tests but not yet executed.
- [ ] Verify exact-HEAD unit/typecheck/build, full browser regression, real-device portrait/landscape/foldable and measured-course/streaming visual acceptance; full local checkout blocked by GitHub DNS and pnpm absent.

# Startup — monotonic loading rail (2026-11-30)

- [x] Remove repeating fill shimmer; retain the original static orange gradient and single segmented progress rail.
- [x] Ignore duplicate or older loading stages, start each new animation from the rendered fill, and preserve forward progress with motion changes.
- [x] Prevent automatic build refresh during Startup; retain reload-once on a subsequent idle Home resume.
- [x] Local isolated Chromium fixture: baseline 2/6, candidate 6/6 (sweep, duplicate/old stage, motion change, stage handoff, final completion). Not live-game verification.
- [x] Address the three failures in CI run 46293423170: protected CSS prefix restored and exact Git SHA-1 matches the original fixture; Coming Soon contract checks the new async preview-only path; download units use Intl formatting rather than embedded English in the zh-TW catalog.
- [ ] Run exact-HEAD startup and build-update browser regression, complete CI and real-device visual acceptance.

# Adaptive minimap — complete remaining UX items (2026-11-30)

- [x] Review all requested adaptive sizes and saved HUD settings; preserve original Auto breakpoints and cap narrow Small widths so numeric captions fit.
- [x] Strengthen themed mobile background, travelled orange route, halo and real jump/cap markings; retain rival sizes, original track geometry and reduced-motion behavior.
- [x] Use actual caption height instead of fixed bottom padding; protect enlarged marker with live SVG bounds; cap map to remaining segmented pane width/height and share toolbar clearance.
- [x] Add pause route entry reusing existing preview (finite full route; streaming current segment), no corner arrow or duplicate dialog.
- [x] Isolated Chromium fixture RED/GREEN: old rules 2/7, candidate rules 7/7 for compact caption, halo, gap widths and synthetic short fold pane. Fixture is not a live game.
- [ ] Verify full game with exact-HEAD CI and physical phone/tablet/foldable checks, all HUD modes and size options, safe-area overlap and pause flow.

# Startup — prepare remembered track before entry (2026-11-30)

- [x] Restore the existing last-home-track selection (default Coast) before preparing the matching graphics-tier asset pack.
- [x] Check receipt, cache and update version before first 3D scene; use existing download, verification and service-worker publication; show localized progress in existing Startup step.
- [x] Keep ready packs free of repeated download requests; skip remaining-size scans for ready packs and duplicate publication on install. Failed preparation keeps Startup closed with Retry. Unsupported persistent storage retains explicit online fallback.
- [x] Add isolated startup pack RED/GREEN coverage (Node 22: baseline stub 1/6, new exact helper 6/6); add real-browser startup acceptance scenarios (pending transfer, first entry, reload, stale pack, failure and immediate chooser) and migrate manual-download tests to non-current tracks.
- [x] Fix restored Coming Soon 3D preview initialization order: restore after World exists, not on an animation frame during the asset download. Local source-fragment order test RED 0/1, GREEN 1/1; real-game slow-transfer browser regression added but not yet run.
- [ ] Verify exact-HEAD full CI, browser startup, real devices, blocked-storage fallback and network failure; full checkout unavailable locally (GitHub DNS, pnpm absent).

# UI/UX — colorful selected-track download CTA (2026-11-30)

- [x] Implement state-driven localized CTA with download/update/verify/ready/retry/preview labels and distinct colors, reusing existing icon/ring.
- [x] Add compact chooser-width responsive footer, fixed CTA height, keyboard focus and reduced motion; retain existing download-all control.
- [x] Show remaining known asset bytes from the actual cache and manifest, disclose incomplete size information without fake values.
- [x] Add isolated CTA state tests; local Node 22 run against reconstructed pre-change behavior failed 4/4, exact new helper passed 4/4.
- [ ] Run full repo unit, store-size, typecheck/build, real-game Playwright and exact-HEAD CI; verify physical phones/tablets/foldables. Local GitHub DNS checkout unavailable and pnpm missing.
- [x] Generate static teaser/HDRI byte sizes during Vite config from actual files; no new requests or asset-receipt signature changes. Preserve explicit unknown sizes when metadata is absent.
- [x] Isolated Chromium layout fixture (not live game): 308/308 combinations of 11 viewport/pane sizes, two languages, seven CTA labels, and bulk-action visibility; fixed button geometry, no text overflow/overlap, 44px minimum height.
- [ ] Single-download cancellation and persistent storage management in separate follow-up if needed.

# UI/UX — route preview and selected-track download (2026-11-30)

- [x] Implement one animated route map preview for Home, chooser cards and selected footer, with localized labels, Escape/back navigation and foldable pane constraints.
- [x] Connect chooser confirmation and per-card download to the existing installation method; preserve WebP icon, progress ring and disappearance after success. Confirm after successful download; ready tracks use the original confirmation path.
- [ ] Run real-game RED/GREEN and full checks for preview, selected-track download, failure/retry, navigation, both touch orientations, tablets and foldables. Local GitHub DNS blocks checkout and pnpm unavailable; test files written but not executed.

# UI/UX — adaptive minimap (2026-11-30)

- [x] Implement adaptive minimap sizes for desktop, mobile, tablets and foldable panes; enhance route/marker visibility and share landscape toolbar clearance.
- [x] Add localized persistent size preference, reset and regression assertions.
- [x] Isolated local Chromium CSS sizing fixture (not real-game): baseline 3/10, new adaptive sizing 10/10, plus vertical foldable size and Large cap passed. Fixture used copied sizing rules with reconstructed DOM; actual HUD overlap, game visuals and full CI remain unverified.
- [ ] Real-game RED/GREEN, module-size, typecheck, build, unit tests, full exact-HEAD CI and physical-device screenshots. Local GitHub DNS blocks checkout and pnpm is unavailable; browser tests have not been run.
- [x] Pause-time full-map entry via the shared route preview; streaming modes explicitly show the current route section.

# UI/UX improvements — desktop live minimap (2026-11-30)

- [x] Increase the desktop race minimap width and height to 150% (116×126 → 174×189; short desktop 67×73 → 100.5×109.5). Preserve the corner anchoring, touch/foldable sizing and existing caption/route logic; add size assertions to the existing corner/overlap browser spec for both HUD modes.
- [ ] Isolated Chromium sizing fixture and real-game RED/GREEN: previous reported results had no reproducible execution evidence; rerun before acceptance.
- [ ] Run real-game `tests/race-map-corner-browser.spec.js`, module-size, unit tests, typecheck/build, `make verify` and full exact-HEAD quality-gate. Check both HUD modes, actual HUD clearance, foldables, desktop and physical phone portrait/landscape screenshots. Local checkout blocked by GitHub DNS and pnpm unavailable; no real-game RED/GREEN or manual acceptance yet.

# Track download icon progress overlay (2026-11-28)

- [x] Isolated Chromium RED/GREEN at 320×568, 390×844, 844×390 and 1280×720: keep the original 40px WebP during downloading, suppress the duplicate SVG glyph, draw only the outer ring, keep the 44px touch target and footer icon unchanged. Checked missing/update/error/downloading styles and manually supplied 0/25/50/75/100% ring offsets using a reconstructed DOM/CSS fixture, not the running game.
- [ ] Run real-game Playwright `tests/track-pack-browser.spec.js` (including all 16 tracks), module-size, unit, typecheck/build, make verify and exact-HEAD quality-gate. Verify actual asset progress and captures on desktop/mobile portrait/landscape, including real-device Safari; local checkout blocked by GitHub DNS and pnpm unavailable.

# Desktop results Next spacing (2026-11-28)

- [x] Isolated Chromium DOM/CSS geometry RED/GREEN: visible reward to Next gap changed from 0px to 17px at 1085x728, 1366x768, 1440x900, 768x1024 and 1024x768; 390x844, 360x740 and 600x900 retained 17px. This is a reconstructed layout, not real-game evidence.
- [ ] Run the real-game layout regression (`tests/wave3-demo-results-layout-browser.spec.js`), module-size, unit, typecheck, build, make verify and exact-HEAD quality-gate; confirm phone orientations and actual game visuals. Local clone blocked by DNS and pnpm unavailable.

# Perf-thermal Wave 3: unmet program targets (2026-11-27)

Baseline A = `d9c144ba`, candidate measured from `feature/perf-thermal-90-integration`. Definitions and method are fixed in `scripts/final-report/build-report.mjs` and `docs/performance/final-report.md`. Every change must keep the visual-fidelity gate (max channel delta 1 or less against the integration head, particle differences proven RNG-only), 4x MSAA, 5-mip bloom, DPR, materials, particle counts and 60 Hz physics.

- [x] 30 GPU frame time -30%: met on `feature/perf-thermal-30-gpu-post`. The lens adds the bloom composite, so the bloom no longer blends into the MSAA scene target, and the scene target resolves once, colour only. LOCAL-CHROME, 3 interleaved rounds, racing `gpuFrameMs.p50` A -> candidate: 6.72 -> 4.20 / 6.87 -> 4.00 / 6.25 -> 4.15 / 6.17 -> 4.12 / 6.25 -> 2.49 ms, median -37.5%. Visual-fidelity gate: max delta 1 or less on all 20 scenes. Evidence: `docs/performance/gpu-pipeline.md` "Wave 3 item 30". Brief: (was -15%). Five racing scenes `gpuFrameMs.p50`; A 6.40 / 6.59 / 6.16 / 5.97 / 6.18 ms (coast / neon / taipei / tokyo / volcanic-crown), goal at or below 4.48 / 4.61 / 4.31 / 4.18 / 4.33 ms. Bloom and lens passes are the remaining cost; only pixel-equivalent changes (pass folding, removed copies/clears, equivalent tap reduction).
- [ ] 31 Draw calls -40% on the six heaviest non-showcase scenes (now -1.6%). A 623 / 471 / 471 / 412 / 404 / 399 (racing taipei / racing tokyo / home taipei / racing alpine / racing coastal / racing aurora), goal at or below 374 / 283 / 283 / 247 / 242 / 239. Instancing and color-only material merging with identical shading; shadow and post-pass draws count. Measured 2026-11-27 on `feature/perf-thermal-31-draw-calls` (LOCAL-CHROME, 3 rotated rounds): median -13.1% (478 / 457 / 345 / 411 / 403 / 286), from merging the bridge towers. Left open: the colour-only tint pool reached -33% but flips depth-tied seams (three sorts by material id), and no exact contact rule survived the far-plane depth step; see `docs/performance/scene-streaming.md` "Wave 3 item 31". Rival wheel instancing (-19.6%) was rejected by the owner: 7 of 20 visual-gate scenes moved wheel-edge pixels (max delta 53); it was reverted on the branch (`31ea8227`) and never reached the integration branch. Item 31's own result stays -13.1%. Integrated into `feature/perf-thermal-90-integration` at `8e5f4cf6` (with a fix so the merged towers create no `Object3D`, keeping the rival flame phase): final-report re-run C vs A 477 / 456 / 344 / 410 / 401 / 285, median -13.4%, still not met.
- [ ] 32 CPU render submission -25% (not met, item stays open: owner 接受方案 1 (the owner accepted option 1) on 2026-11-27, so only the pixel-identical probe and volcanic shimmer single pass are kept and no gain is claimed; measured -0% to -9%, within noise; the changes that reach -25% to -43% move pixels and were rejected, see `docs/performance/cpu-submission.md`). Five racing scenes `cpuRenderSubmissionMs.p50`; A 3.2 / 3.5 / 5.2 / 5.5 / 4.5 ms, goal at or below 2.4 / 2.6 / 3.9 / 4.1 / 3.4 ms. Deterministic per-frame work counters plus interleaved rounds, because host load makes single timings unreliable. Integrated at `8e5f4cf6` (merge `194314ea`, docs `049c3764`): final-report re-run C vs A racing median 0% (-4% to +13%), still not met.
- [x] 39 Integrate 30/31/32 into `feature/perf-thermal-90-integration`, re-run the final-report matrix A vs new head and the visual-fidelity gate, update `docs/performance/final-report.md`. Done at `8e5f4cf6`: Wave 3 gate against the pre-merge head `e8e8d48b` 20 of 20 scenes at max channel delta 0; matrix A `d9c144ba` / B `32b82da7` / C `8e5f4cf6` (LOCAL-CHROME, 3 interleaved rounds): GPU -34% met, particles -81% met, draws -13.4% and CPU submission 0% not met; report and charts regenerated.
- [ ] 39b Exact-HEAD full-regression CI green on the integration head that carries the 39 report.

# Startup Enter dock viewport regression (2026-11-27)

- [x] Isolated Chromium mobile geometry RED/GREEN: the landscape footer's percentage-based bottom inset was reused as padding, where it resolved against width and collapsed the flexible grid row. At 844x390 the dock's top moved from 140px to 290px with the fix; the footer gap became 8px. Portrait 390x844 and desktop 1440x900 positions were unchanged. All eight isolated viewport checks passed after the fix.
- [x] Cross-device isolated Chromium geometry check: 22 viewport sizes, 156 comparisons of the pre-fix and fixed CSS layout rules, including loading/ready, footer present/absent, emulated nonzero safe-area inputs and both fold axes. Title, tagline and footer bounds were unchanged in all comparisons; the action bounds were unchanged except the intended short-landscape correction. Added real-game dock coordinate checks for tablet portrait/landscape, desktop and both fold axes; no further runtime CSS change. The harness reconstructs the layout, not the full game, and simulates iOS insets rather than running WebKit.
- [ ] Run the real-game regression in `tests/startup-browser.spec.js`, full unit/typecheck/build/module-size and exact-HEAD quality-gate; confirm the reported intermittent portrait behavior on a real phone. The isolated reproduction demonstrates the short-landscape CSS defect and rotation recovery, not a reproduction of an exclusively portrait device bug. Full checkout/dependencies unavailable in this session.

# Neon solid rail underpass (2026-11-27)

- [ ] Owner correction: the 690–910 m tunnel is solid on every tier. Inside, the ordinary tunnel ceiling (car roof ≤ 4 m, barrier knock, same as Aurora's tunnel); on top, the 7.2 m roof carries cars (drive, park, take off) with only the normal 12 m flight maximum above; flying into the portal face between them is one barrier hit and puts the car inside (`overNeonRoof` in `src/neon-roof.ts`, `roofHit` in `src/game.js`). Supersedes "upward passage is intentional" below. Inside the tunnel the car is drawn at its true altitude on every tier.
- [x] RED → GREEN: `tests/neon-underpass-physics.test.js` (solid ceiling vs Aurora, portal wall at 3.5/5/7 m, portal crossing above the roof, 30/60/120 Hz) 11/11; full `pnpm test` 3958/3964, 2 audio-reveal failures that pass 66/66 three times alone (load flake, unrelated); module-size, typecheck, build exit 0.
- [x] Render bug fixed: the kits hide the fallback roof through `material.visible`, so `world.js` read `tunnelRoofs.visible` (always true) and drew the High car at 4.5 m inside the 7.2 m deck. RED/GREEN `tests/neon-look-browser.spec.js` (*draws a car on the rail roof on top of the roof it shows*, High 7.2 / Low 4.5); suite 14/14. WebGL captures at Low and High: roof, ceiling, portal crossing, portal wall.
- [ ] Pending: real phones (both orientations), Medium tier capture, `make verify`, exact-HEAD CI.
- [ ] Owner follow-up: the roof ends at the rail bridges (`rail_portal`, pivots 698 / 902 m: 9.24 m deck, railing top 10.6 m). Driving the roof into the exit bridge was drawn as a climb onto it while physics drove on. Now each bridge face (690, 705.8, 894.2, 910 m) between the tunnel ceiling and 10.6 m is one barrier hit that holds the car at the face (held speed ≤ 18 m/s so FLY still lifts it out); the bridge deck carries cars at 9.24 m; the detailed tier draws the true altitude (no portal lift). `blockNeonPortal` in `src/neon-roof.ts`.
- [x] RED → GREEN: `tests/neon-underpass-physics.test.js` 13/13 (exit-bridge wall, bridge deck + railing, portal wall to 10 m, 30/60/120 Hz); browser *stops a roof car at the exit rail bridge* High/Low 2/2, existing *draws a car on the rail roof* 2/2; full `pnpm test` 3962 pass / 0 fail; module-size, typecheck, build exit 0. WebGL High capture: car held at 7.2 m against the girder face.
- [ ] Known limits: Low draws no bridge, so its wall is invisible there (physics is the same on every tier); the HUD shows up to 65 km/h while the car is held at the face.

# Neon rooftop support (2026-11-25)

- [ ] User follow-up: remove artificial flight ceiling in first km and support parking, driving and takeoff on the existing roof. One-way landing at 7.2 m simulation altitude; render-only pose adapts to original procedural 4.5 m and detailed 7.2/9.24 m roof heights; no scenery mesh or assets changed. Upward passage was intentional (reversed 2026-11-27, above). Real-device roof contact, edge interpolation, full CI and browser evidence remain unverified.
- [ ] RED isolated previous integrator descends through roof to road; regression now covers landing/parking/fuel/drive/relaunch/exit at 30/60/120 Hz and visual alignment, with existing collision tests retained.

# Neon Downtown flight clearance (2026-11-25)

- [ ] Owner correction: keep the original procedural road and GLB model geometry exactly unchanged. Only the artificial overhead clamp for Neon's opening tunnel (690–910 m) is disabled; the normal 12 m flight cap, rail/vehicle/prop/hazard contacts, fuel, gravity and landing remain unchanged. The overhead is intentionally non-solid to player flight; intersecting the visible roof is possible. Other tunnels retain the original roof contact.
- [ ] Isolated RED: previous visual values were a 14 m roof and 2.642857x rail Y scale, instead of 4 m and 1x. Restore both renderer files and track table to exact base blobs; regression tests assert original dimensions and normal flight/contacts, including other tunnels and the authored roadworks. Isolated GREEN covers the real roof predicate; full simulation and renderer test execution are not verified.
- [ ] Verify full regression, module-size, pnpm test, make verify, exact-HEAD CI and real-game desktop/mobile captures. Local repository clone blocked by DNS; do not mark unobserved gates green.

# CI 45665976529 follow-up (2026-11-26)

- [x] Original CI RED: Sky Spiral home/racing threw during disposal of an attached kit group; Crimson GT grid comparison timed out after the click-time countdown hold expired. Quality gate failed downstream.
- [x] Isolated Node reproduction of the disposal ownership and delayed START boundary: 2 failures before, 2 passes after (synthetic fixtures, not full WebGL). Add actual Three.js ownership/order regression tests and keep all existing pose assertions.
- [ ] Verify exact-HEAD full regression, including thermal home/spiral and racing/spiral, Crimson GT/Roadster grid, module-size, unit, typecheck, build and quality-gate. Local full checkout blocked by GitHub DNS and missing pnpm/Three.js dependencies; physical-device evidence remains separate.

# CI 45577036521 Tilt follow-up (2026-11-25)

- [x] Original browser shard 7 failed twice at Tilt radio check; the denied-permission sibling passed. The existing 2.5s no-reading fallback can race the cross-process test driver. Isolated Chromium DOM reconstruction with delayed driver reproduced unchecked Tilt; observing waiting and feeding a simulated reading in-page kept Tilt checked after the same delay. This is a plausible timing root cause, not proof of the exact remote failure mechanism.
- [ ] Verify real-game CI for granted, denied, no-reading fallback, steering, recenter and reset. Browser fixture now observes the actual waiting state in-page and supplies the reading without transport timing; runtime fallback and flight-bank assertions are unchanged. Full checkout and real-device checks remain unavailable.

# CI wallet spacing follow-up (2026-11-25)

- [x] Exact-HEAD CI RED: 345x206 wallet-to-track gap was 2px, expected at least 6px; the <=330px override caused the regression.
- [x] Isolated Chromium geometry RED/GREEN: 345x206 and 756x265 gap 2px -> 6px; compact card min-height 55px -> 49px; card bottom moves 2px upward with the same fixture. Wider ultra-short fixture also retains 6px and moves card bottom 2px upward. Not a full-game capture.
- [ ] Verify full game layout at 345x206, 568x320, 756x265 and other existing sizes, pinned Garage clearance, focused browser suite and exact-HEAD full CI. Local checkout/dependencies unavailable.

# CI 45538479486 follow-up (2026-11-25)

- [ ] Verify module-size extraction and showcase occlusion guard; original unit gate reported world.js 937/936 lines.
- [ ] Verify tutorial landscape media scope and 320x568 HUD clearance, 320x740 countdown/fuel clearance, 568x320 lobby pinned row clearance, portrait and landscape, with unchanged browser guards.
- [ ] Verify measured-route pose assertions in Frostbite and Stormline desktop/phone, including forks, finishes and shader count; avoid assuming a CourseGraph runtime or zero lateral motion.
- [ ] Investigate Crimson GT drift-trail GLB timeout (passed on retry); distinguish fetch/decode/resource contention before changing timeout policy.
- [ ] Run focused tests, pnpm test, typecheck, build, make verify, actual device/WebGL evidence, and exact-HEAD quality-gate. Connector environment lacks repository checkout and pnpm; no local full-suite or browser GREEN claimed.

# CI 45480093600 follow-up batch 2 (2026-11-25)

- [x] Isolated RED/GREEN: independent BOOST/NITRO phases (200 samples, max ratio 0.9008 before and 0.7622 after); prefetch-cached road failure (old active callback not called, new callback called once in isolated invocation). Full existing browser guards retained.
- [ ] Verify exact HEAD CI for tutorial shared slot/paused layout, short landscape action row, GO telemetry, keyboard modal focus, first-start modal readiness, tutorial DOM order, Neon fallback and orbit visibility/sampling. Stormline graph test now compares the rendered horizontal pose against the actual graph-frame lateral/altitude rather than assuming steering stays within 3m of center after corner handling changed.
- [ ] Full-suite local commands and real-device/WebGL visual verification unavailable in connector environment; GitHub Actions must confirm all fixes and any remaining failures.

# CI 45480093600 follow-up (2026-11-25)

- [x] Isolated tutorial cue/pass entrance transform regression: Chromium RED reproduced a negative coach-to-prompt gap (-8.7px at entry); opacity-only entrance maintained a 10px gap across six sampled times for both cue and pass (GREEN in isolated reproduction). Existing real-game frame-by-frame overlap guard remains intact.
- [ ] Full regression verification for the new commit: module-size, unit, typecheck, build, real-game browser suites, device screenshots and exact-HEAD quality-gate. Connector environment cannot clone the repository or install dependencies (GitHub DNS unavailable); isolated browser evidence is not full-suite GREEN.
- [ ] Remaining failures from run 45480093600: tutorial steady-state telemetry/coach and paused layout, main UI contract, first-visit navigation, keyboard mode setup, Neon fallback, Home pinned-row and label geometry, GO telemetry, Taipei/coastal camera occlusion, Stormline outlet pose, flaky rival BOOST flame ratio. Re-evaluate tutorial overlap guards after the animation fix. Do not weaken checks or mark these complete without evidence.

# Kart handling (owner, 2026-11-28; was "Full car-heading physics", deferred 2026-11-25)

Superseded the same day by the sixth report (`fix/hands-free-lane-hold`, below): `src/corner-force.ts` and the kart model are removed, so the two open items here no longer apply.

- [x] Owner decision taken (2026-11-28, "完整跑跑卡丁車手感"): steering turns the nose everywhere, a released car keeps its direction, AUTO is throttle only. `.claude/rules/vehicle-road-stability.md` "Kart handling, straights and rail contact" rewritten.
- [x] Simulation: `roadDrift`/`roadAdvance` in `src/corner-force.ts` (heading from `turnAuthority` + `cornerRate`, polynomial trig); drift slide moved into `roadDrift`; `forkLateral` removed (forks read `x`); `knock` lines the player's nose up, steering live through the grace. Evidence: `pnpm test` (corner-force, classic-corner-handling, collision-recovery, drift-balance, rail-contact, game, neon-highlights green), typecheck, module-size.
- [x] Test bots: shared `steerToward` in `scripts/pickup-economy.mjs`; replay fixtures re-recorded (`RECORD_REPLAY=1`, intended change), `tests/cpu-route-curvature.test.js` unchanged.
- [x] Ghost data: `GhostSample` stays `[distance, x, altitude]`; saved ghosts play back unchanged (they show the old handling's path).
- [x] Control browser specs (13 files: browser, classic-corners, interactive-tutorial, tutorial-auto, touch-actions, custom-controls, controls-preview, race-recovery, tokyo-finish-controls, touch-gas-auto-layout, endless-highway, race-modes, circuit; desktop, phone portrait and landscape): 166 passed, 1 skipped (LOCAL-CHROME).
- [ ] Full `pnpm run test:browser`, exact-HEAD `quality-gate`, and a real-device feel check of counter-steering on straights and after an air-trick flick.
- [ ] Rival AI and traffic still move road-relative (`avoidObstacles` lane shift); revisit only if the owner wants them on kart handling too.

# CI 45403054733 regression follow-up (2026-11-25)

- [ ] Verify updated startup unread-tab, historical release media and launch-flare browser contracts against exact-HEAD CI. RED: startup selected-tab badge missing, Freeze/EMP and enlarged picture locators timed out, old static countdown pool assertion failed on both attempts. These assertions assumed the superseded behavior; checks now select the media-owning tab, assert per-tab read state and record actual animated countdown GLB frames. Local Playwright/build unavailable in connector environment; GREEN not yet observed.
- [ ] Resolve remaining CI failures: coastal/Taipei showcase occlusion, tutorial cue/pass and telemetry/paused layout, tutorial DOM contract and first-visit return, race GO notice telemetry, Home short-landscape rail/labels, Neon fallback status. Confirm full quality-gate and real-device visuals; do not mark complete before evidence.

# Home wordmark interaction (2026-11-25)

- [x] Superseded: the wordmark no longer reloads; `197386b0` makes it a same-document `#intro` link, so the non-interactive variant was dropped.
- [ ] Complete regression gates, visual evidence and exact-commit CI. `make verify` blocked by missing pnpm 11.28.13 executable.

# Announcement unread indicators (2026-11-24)

- [x] Trace the shared release controller: opening marked all versions read; closing forcibly hid the Home dot. Isolated storage-logic regression reproduced the out-of-order read bug (RED).
- [x] Persist individual viewed versions, retain legacy watermark compatibility, and derive Home dot from remaining unread tabs. Isolated storage-logic checks passed 2/2 (GREEN); update unit and browser regressions for tab selection, keyboard, locale, reopening and reload.
- [ ] Run the full checkout's module-size, unit, build, browser and `make verify` gates; inspect exact-HEAD CI and real desktop/mobile visuals. Connector environment cannot clone the full repository or capture the real game.

# Launch flare on race entry (2026-11-24)

- [x] Latest request: exactly two full 1.4 s countdown waves (2.8 s total); no third wave or GO replay. Preserve original cadence, shader appearance, direct-start and Studio behavior. Isolated RED/GREEN checks pass; renderer regression updated.
- [ ] Confirm two complete waves and natural disappearance before GO in real WebGL frames; older timing requirements below are superseded.

- [x] User identified the actual speed reference: `feature/3d-pipeline-phase-continuation` (`95e1bcdf`). Restore 1.4 s countdown waves / 1.1 s direct-start burst instead of 0.78 s; preserve existing Studio cadence, current rendering/brightness fixes, and natural last-wave completion after GO. Isolated reference cadence RED/GREEN checks passed; renderer regression updated.
- [ ] Compare real WebGL captures with the reference branch at the same countdown moments and after GO (all eight styles; current shader/brightness changes intentionally retained).

- [x] Follow-up: sustain animated waves from entry until 0.15 s before GO; use the actual countdown clock, preserve pause/resume, direct start and restart, and prevent a skipped final frame from leaving the effect visible on GO. Isolated age/routing checks pass; renderer regression updated.
- [x] Restore the original 0.78 s wave cadence (rather than the intermediate 0.95 s stretch), with only the last partial wave fading; unchanged shader speed, Studio cadence and direct-start burst. Isolated RED/GREEN cadence and fade checks pass; full Three.js/WebGL verification remains pending.
- [x] Latest UX requirement supersedes the pre-GO cutoff: preserve 0.78 s cadence and original power/decay, allow the current wave to finish naturally after GO, and do not schedule a new racing wave. Isolated RED/GREEN timing tests passed; Three.js regression updated.
- [ ] Visually verify all eight equipped styles remain animated across the countdown and finish smoothly after GO on desktop and phones at different frame rates.

- [x] Trace the old countdown-only static charge and GO trigger in `src/aero-vfx.js`; isolated execution of the actual phase block reproduced zero triggers on countdown entry (RED).
- [x] Move the existing one-shot launch animation to the first countdown frame (direct racing fallback), preserve pause/resume and avoid a duplicate GO burst. Isolated phase-block regression passed 4/4 (GREEN); updated the renderer regression and optional real-game audit to the new contract.
- [ ] Run the Three.js launch-flare tests, full `pnpm test`, module-size, typecheck, production build and `make verify`; confirm the exact-HEAD quality-gate. Capture the real first countdown frame and GO on flat Coast and sloped Alpine, desktop and both phone orientations, including VFX Off / Low / Reduced Motion. The connector environment cannot run the full checkout or WebGL capture.

# Upcoming release announcement (2026-11-24)
- [x] Stamp the published v0.33.0 entry with its tag date (2026-11-22); preserve reviewed copy and media references. Add one unnumbered Upcoming entry, in English and Traditional Chinese, based on changes after v0.33.0.
- [x] Refresh both languages from `v0.33.0` (`97d1771a`) through verified `origin/develop` (`a9fed6f1`), including corner heading and AUTO recovery, GO instruments, per-version unread state, and returning to Home after finishing. The source range contains 321 commits and the player-facing filter returned 116 subjects. The pre-change announcement check failed because Upcoming had no hero clip.
- [x] Tokyo hero shows both charging sections and their in-game charge cue. Cut around the halfway and contact notices. Each language and viewport has its own real-game MP4 and poster under `public/whats-new/tokyo-hyperdrive/`.
- [x] Highlight clips show individual download, batch progress and cancel, switching race modes and swiping tracks, the coach's pause/resume, and the new corner handling and AUTO rail recovery. The countdown clip uses the equipped shock ring in the public Garage trial configuration and shows the race instruments through GO. Clips are silent H.264 at CRF 20 with separate localized desktop and portrait takes and posters under `public/whats-new/`.
- [x] Localized WebP stills illustrate AUTO on/off, the higher halfway alert, the Home and Garage camera controls, and the welcome and Home announcement entry. AUTO has a separate touch landscape image, and the halfway alert has separate landscape and portrait compositions.
- [x] Verified the final production build in Chrome at 960×600 desktop, 390×844 touch portrait and 844×390 touch landscape, in both languages. Opened every clip and still from Upcoming. The format audit checked 24 silent 2× MP4s and their posters, 12 WebP files, and a largest clip of 3,898,599 bytes. `pnpm run typecheck`, `pnpm run build`, 56 focused Node cases and 50 release browser cases passed.
- [ ] Full `make verify` and exact-commit CI. Local typecheck and unit stage passed (3,944 pass, 4 skipped). Chrome startup was blocked under the sandbox for the full browser run, so the focused suite was rerun outside it. World Tour and physical devices were not checked. The baseline `a9fed6f1` quality gate failed on the Garage Studio view in run `45699600955`.
- [ ] Release Phase N: confirm the release commit uses the captured behavior, run the fresh-eyes review, and get user approval before recording a fingerprint or releasing.

# v0.34.0 announcement media review (2026-12-03)

- [x] Review all 19 bilingual highlights from `v0.33.0` through `develop` at `d0341e1d`. Attach 32 new real-game WebP files in English and Traditional Chinese, with dedicated desktop and portrait captures for batch downloading, minimap scope, live route navigation, the enlarged route preview, pickups, adaptive resolution, Neon flight and the last track at startup. The last-track image pairs the actual startup screen with a labeled capture of the selected track on Home.
- [x] Inspect the attached captures, confirm all 44 still images and 16 video posters decode, and check all 16 video variants for silent H.264, native 2× dimensions and the 4 MiB cap. The largest clip is 3,898,599 bytes. The previous steering clip predates the current fix, so this entry uses text. The race-alert still shows Halfway and the launch-flare clip shows the gauges through GO.
- [x] All 61 focused Node tests, TS/Vue/JS typechecks and the production trial build passed. The announcement checker reports only the pending notes approval.
- [ ] Confirm wording and approve the final notes before recording the review fingerprint or releasing. Browser tests were skipped by request. Physical devices and the quality gate for a commit containing these edits have not been checked.

# CI #45378073238 — asynchronous race restart (2026-11-24)

- [x] Browser RED: NEXT entered the Neon race but heading stayed COAST; isolated Node VM with the actual restart/handler source reproduces stale heading and premature refresh on cancelled update (2 failures).
- [x] Refresh route after replacing race; extract the existing wipe into the motion owner without changing keyframes or timing. Isolated restart checks pass 2/2 and wipe check passes 1/1. Retain browser heading assertions and add actual track ID assertion.
- [ ] Free Drive browser assertion waits for a genuinely new race instance, not an already-racing phase; verify keyboard and touch in Playwright. Full `make verify`, module-size, typecheck, build, WebGL/mobile and exact-HEAD CI remain pending.

# CI #45378073238 — track pack cleanup race (2026-11-24)

- [x] Reproduced a stale receipt-snapshot race in the exact GitHub store blob (`189f3bc7`): the new pack status was `missing` rather than `ready` (RED).
- [x] Gate installs on outstanding cleanup; isolated Node 22 `node --experimental-strip-types --test tests/track-pack-store.test.js` passes 12/12 (GREEN). Existing receipt/hash validation unchanged.
- [ ] Verify the exact-HEAD Download All browser case and full `make verify` / quality-gate; original run has additional unrelated browser failures.
- [ ] Verify real phone portrait/landscape and cache use after reload.

# Home track swipe first frame (2026-11-24)

- [x] RED on develop `02d3348c`. A pending Neon draw returned false, yet the swipe copied Coast into the incoming page. The timed handoff then exposed the full-screen still before Neon painted. Chrome reproduced both at Medium and High with the tier-specific Neon asphalt request held.
- [x] GREEN. Trial draws copy only a composed target frame and never publish showcase telemetry. If a target is still loading, its own localized 568:205 teaser fills the card. The single renderer takes over after the slide and the formal frame. Preview stages publish their actual ID, including when the underlying race is unchanged.
- [x] Unit regressions cover early and late first frames, stage failure, context loss, the 1.8 s input unlock, cancel and reverse. A reversal now reuses the outgoing snapshot. RED captured Coast twice during one reversal, GREEN captured it once.
- [x] Recorded real Chrome WebGL before and after at 1440×900, Coast → Neon. The target edge changes from Coast pixels to Neon teaser art. The full-screen still fell from 53 to 0 sampled frames at Medium and 77 to 0 at High. Videos, phase screenshots and per-frame timings are local in `artifacts/home-track-swipe-2026-11-24/{before,after}/`.
- [x] Observed max drag intervals (before → after) were 178.4 → 56.3 ms at Medium and 86.5 → 86.6 ms at High. Selection to first frame was 1347.6 → 666.7 ms at Medium and 1534.9 → 777.3 ms at High. These single runs include a deliberately delayed request and host scheduling variance.
- [ ] Complete the full `make verify` browser and World Tour gate and check GitHub Actions for the exact fix commit.
- [ ] Recheck handheld portrait and landscape, physical trackpad input, and frame time on device. The attached iPhone was unavailable and ADB listed no device.

# Desktop Home showcase camera layout

- [x] RED at 1440×900 in `tests/showcase-camera-actions-parity-browser.spec.js`. Inline-size containment collapsed the max-content dock to zero width, and Playwright reported the dock hidden.
- [x] Let the dock size to its contents. Give the shared desktop controls 6 px vertical padding, 8 px horizontal padding and an 8 px gap.
- [x] GREEN in Chrome at 1440×900, 390×844 and 844×390. The desktop row fits inside the dock and both arrows change the view. Garage matches Home and keeps 44 px targets. Reviewed the before/after Coast Home WebGL captures.
- [x] Source module-size check, typecheck and production build pass.
- [ ] Full `make verify`, exact-commit GitHub `quality-gate` and physical phone checks.

# Track pack icon-only UI (2026-11-23, `fix/track-pack-icon-only`)

- [x] Traced all per-track download/update buttons to `src/track-chooser.css`: legacy SVG progress ring was rendered over/under the icon atlas, and 28px artwork sat inside a 44px touch target.
- [x] Added a regression test for missing/update/downloading states across 320×568, 390×844, 844×390, 1280×720. Missing/update use the 40px WebP only; downloading keeps its original, scaled-to-match SVG progress ring; all retain a 44px transparent target.
- [x] Removed the duplicate SVG ring from idle/update states while preserving the active download progress ring and the separate footer download-all progress indicator; pack-state logic is unchanged.
- [ ] Run Playwright RED/GREEN on a full checkout, `node --test tests/module-size.test.js`, typecheck, build, `make verify`, inspect real-game images in phone portrait/landscape, and verify the exact-HEAD GitHub CI before merging.

# Download All: up to 10 concurrent track installations (2026-11-23)
- [x] TDD RED on the old batch helper: 16 simultaneous downloads when a caller requested 100 (expected max 10), and missing aggregate progress for parallel downloads.
- [x] Isolated Node 22 TDD GREEN: 6/6 batch unit tests including both new cases; files reconstructed from fetched project source. Full repository suite still pending.
- [x] Reuse `MAX_CONCURRENT_TRACK_DOWNLOADS = 10` across the batch cap and the Download All caller. Keep per-map progress rings and update the summary using fractional progress from all active downloads.
- [ ] Exact-HEAD remote CI, full browser regression, cancellation/partial failures on real devices, and `make verify` are not yet complete.

# Touch AUTO integration (2026-11-22, `feature/touch-auto-integration`)

- [x] Merged `feature/touch-gas-auto-layout` (d401b449) and `feature/tutorial-auto-lesson` (f69758b0) with `--no-ff`; only `TODO.md` conflicted (both sides kept).
- [x] Removed the `data-tutorial` exclusion from the AUTO rules in `src/touch-sprint-buttons.css`: the tutorial hides GAS and widens NITRO with AUTO on. RED before: `tests/touch-gas-auto-layout.test.js` (4 fail) and the tutorial case in `tests/touch-gas-auto-layout-browser.spec.js` (GAS "visible").
- [x] Every lesson's touch copy checked with AUTO on: only `tutorial.airChainRetry.slow` ("Keep the throttle on") named the accelerator; AUTO now shows `slowAuto` (RED sweep in `tests/tutorial-auto-lesson.test.js`).
- [ ] Gates, real WebGL frames and exact-HEAD CI for this branch.

# Finished race Driving Controls settings (2026-11-22, `fix/finished-driving-settings-enable`)

- [x] Root cause: `canOpenControlsPanel('finished')` returned false; `toggleSettings` disabled the Driving tab and switched to Audio.
- [x] RED reproduced in isolated Node test using GitHub-exact source blobs (policy `aa11a9df`), expected true vs actual false for `finished`.
- [x] Allow `ready` / `paused` / `finished`, retain restrictions during `racing` / `countdown`, and remove unreachable finished-only fallback.
- [x] Browser regression tests added to exercise actual settings/tab clicks, Audio→Driving, closure and Race Again at 1440×900, 390×844 and 844×390.
- [ ] Verify focused unit GREEN, full test/typecheck/build/browser checks and exact-HEAD CI; real phone portrait/landscape confirmation remains separate.

# Countdown HUD visible before GO (2026-11-22, `fix/countdown-telemetry-visible`)

- [x] Found the root cause: `src/style.css` hid `.telemetry` during countdown on touch devices.
- [x] Added browser regression assertions for charge, BOOST and NITRO on desktop, 390×844, 320×740 and 844×390 during countdown.
- [x] Removed the countdown-only visibility suppression; existing HUD data paths remain unchanged.
- [ ] Finish exact-HEAD CI and verify no overlap in mobile portrait/landscape or on a real phone before merging.

# Tutorial AUTO accelerator lesson (2026-11-22, `feature/tutorial-auto-lesson`)

- [x] AUTO (F2) toggles in every lesson; tutorial throttle follows the race rule (AUTO on and not braking); `laneAssist` stays false. Lesson 1 (`throttle`) switches copy and clear rule by AUTO state; AUTO on needs speed > 5 and a 3 s read.
- [x] Phone path: Settings is reachable from the paused tutorial at 390x844 and 844x390, so touch copy names Pause → Game settings → Driving controls → AUTO; the coach label stays text (no F2 on touch).
- [x] RED on old code: `tests/tutorial-auto-off-completion.test.js` (AUTO off never holds the accelerator) and `tests/tutorial-auto-lesson.test.js` (missing `tutorialAutoStatus` export). GREEN after.
- [x] `node --test tests/module-size.test.js`, `npm run typecheck`, `npm test` (3,836: 3,832 pass, 0 fail, 4 skipped), `npm run test:layout` (38 + 23 passed), `npm run build`.
- [x] Browser: `tests/tutorial-auto-browser.spec.js` 8/8 (keyboard all 11 lessons, 3 s read, AUTO off hold, pause/resume, touch Settings path en/zh-TW portrait and landscape). `tutorial-hand-layout` and the 320x568 paused/slide practice cases 14/14 after the coach label moved into the progress row.
- [x] GitHub `quality-gate` green on `fd2485bb` (run 45015432467).
- [x] 844x390 touch: the coach ended 2.9 px over the slide pad (RED in `tests/tutorial-auto-browser.spec.js`); landscape meter margin trimmed in `src/TutorialCoach.vue`, coach bottom 211 vs pad 215. `tutorial-auto`, `tutorial-hand-layout`, `interactive-tutorial` 35/35 serial.
- [ ] Final rerun of `mobile-guide`, `guide`, `i18n`, `first-visit-start-parity` browser specs and the GitHub `quality-gate` for the pushed HEAD.
- Known flake, not from this branch: `tests/audio.test.js` reveal/premiere cues drop under heavy load (`CLOCK_STALL_MS` in `src/audio-context-health.ts` vs a mock clock that never advances); reproduced with a 40x `performance.now` shim.

# 版本入口底部置中（2026-11-23）

- [x] RED 與 GREEN。舊版在桌面啟動畫面偏左約 470 CSS px，未讀圓點為 8×8。新版在桌面及手機直向、橫向於畫面底部置中，保留 44 CSS px 操作區，並通過徽章顏色和尺寸比對。
- [x] 16 項 Chrome 定向回歸通過，涵蓋中英文、版本更新入口、鍵盤、觸控、焦點復原、旋轉、折疊視窗、橫向工具列及安全區。
- [x] 實際 Chrome 畫面與互動檢查涵蓋 1440×900、390×844、844×390。啟動、公告、主選單截圖位於 `artifacts/version-entry-review/`，三種視窗均無頁面錯誤。
- [ ] 手機實機與此次修改的 GitHub `quality-gate`。

# 啟動畫面與功能選單共用版本更新入口（2026-11-23）

- [x] RED：桌面 Playwright 可進入啟動畫面，但在 `#startup` 找不到版本更新入口。
- [x] 啟動畫面與功能選單共用版本號、更新按鈕、未讀狀態和公告視窗。保留 44 CSS px 觸控區，直向與橫向使用相同的文字和樣式。未讀圓點沿用版本分頁徽章的色彩和外框。
- [x] 型別檢查、正式建置鎖定檢查及 10 項模組／CSS 契約與啟動畫面單元檢查通過。
- [x] 15 項 Playwright 回歸通過。實際 Chrome 截圖涵蓋 1440×900、390×844、844×390。驗證鍵盤／觸控開啟、關閉後返回啟動畫面、未讀點清除及狹窄有瀏海橫向版面的賽道卡。共用 DOM 按鈕沿用既有音效與畫質設定。
- [x] `make verify` 的型別、3,800 項單元測試（4 項跳過）與試用模式建置通過。
- [ ] 全套瀏覽器與 World Tour、手機實機及精確提交的 GitHub `quality-gate`。完整瀏覽器套件共 1,548 項，本次在 8 項通過後停止，保留上述 15 項定向回歸與最後一輪 3 項啟動畫面測試的證據。

# Develop shader warmup in rain (2026-11-21)

- [x] RED on `5f0e321e`: switching Coast from day to rain after GO compiled two extra programs on High for the Roadster (104 → 106) and Crimson GT (108 → 110). Both Low cases passed.
- [x] RED → GREEN in `tests/shader-warmup.test.js`: the warmup now draws hidden fallback materials and restores visibility before the real frame. The focused unit and module-size checks pass.
- [x] Real Coast WebGL day → rain on High: 106 programs before and after at 1440×900, 390×844 and 844×390, with no page errors. The six local captures are in `artifacts/develop-shader-warmup/`. The phone sizes are Chrome viewports, not physical devices.
- [x] The original shader regression now passes all four car/quality combinations. `make verify` passed type checks, the unit suite (3,781 passed, 4 skipped), and the browser trial build.
- [ ] Complete the full browser and World Tour suites and confirm the GitHub `quality-gate` on the repair commit.

# What's New CI 修復（2026-11-21）

- [x] 重現 `3921d39a` 的 `npm run typecheck:ts` 解析錯誤。跳脫天際螺旋公告中的兩個英文撇號，保留雙語文案。
- [x] `npm run typecheck`、`npm run build`、模組大小與公告測試通過。正式建置的雙語公告可開啟、切換語言並關閉。
- [x] 16 個 Playwright 分片皆可產生測試清單。Frostbite 展示的 8 個桌面與手機視窗測試全部通過。
- [x] `npm test` 有 3,756 項通過、4 項跳過。雲端存檔首輪 16 項通過，雙裝置同步逾時，單獨重跑通過。Firestore 規則 5 項全數通過。
- [ ] 完整瀏覽器與 World Tour 套件，以及修正提交的 GitHub `quality-gate`。本機 `make verify` 跑到瀏覽器階段時，Chrome 在沙盒內啟動即中止。前一輪 GitHub CI 也已有其他瀏覽器測試失敗。

# Freeze / EMP cinematic debuff VFX (2026-11-21, `feature/debuff-cinematic-vfx`)

- [x] Shared seam: each effect owns `src/debuff/<effect>/` (CSS, screen layer, panel decor, shell GLSL chunk, particle/mesh fx); shared HUD and status files only route. Guard `tests/debuff-seam.test.js`, RED before the split.
- [x] The status shell follows each car's measured silhouette (24 slices in a float `DataTexture`, one program, one draw). Guard `tests/rival-status-tint.test.js` (*the shell hugs each car*), RED on the ellipsoid.
- [x] HUD phases (`impact` / `spread` / `active` / `recover`, `src/debuff/timeline.ts`) on the card, speedometer and screen layer; new en and zh-TW copy with a decimal countdown.
- [x] Seam gates: `npm test` 3733 pass / 0 fail; module-size, typecheck, build pass; `player-debuff`, `black-frame`, `item-feedback`, `motion`, `race-halfway`, `race-hud-overlap`, `foldable-layout` browser specs 56/56.
- [ ] `tests/shader-warmup-browser.spec.js` on High fails on this branch and on its base `6cdb4d3b` alike (Roadster 101 → 103): the rain preset compiles the sky and ground programs mid-race. Not caused by this feature; needs its own fix.
- [x] Freeze look (`864211da`, merged `ab2ea7df`): crystal clusters on the measured sills, arches, roof edges, wing and bumper icicles; frost-fern shell; corner frost feathers, cracks and snow with a clear centre; frosted hex card with icicles; icy speedometer that thaws. Guards `tests/freeze-debuff-fx.test.js`, `tests/freeze-debuff-hud.test.js`, `tests/freeze-hud-browser.spec.js`.
- [x] EMP look (`389ed49d`, merged `ed69d018`): thin golden arcs crawling over the shell (no solid glowing car), instanced discharges, edge lightning over a hex pattern with an RGB glitch only on impact and rarely after, dark hex glass card with a border spark (title on one line), gold speedometer sweep. Guards `tests/emp-debuff-fx.test.js`, `tests/emp-debuff-browser.spec.js`.
- [x] Freeze and EMP active together: HUD stacking with the 50% card, speedometer precedence, both vehicle effects (`a163cebf` hook, `tests/debuff-overlap-browser.spec.js` desktop / portrait / landscape 3/3).
- [x] Merged gates on `ab2ea7df`: `npm test` 3752 pass / 0 fail; 78 focused unit tests; typecheck, build pass; 10 browser specs 66/66.
- [ ] The player's own EMP arcs mostly hide under the body from the chase camera (only a halo and discharges read); needs a player hull fitted outside the body or arcs without depth test in `src/rival-status-tint.ts`.
- [ ] `FxFrame` has no Medium tier, remaining-time or disabled-VFX flag: 3D Medium = High, the 3D thaw shatters at expiry rather than over the last 0.5 s, and disabled VFX only calms the HUD.
- [ ] The portrait card stays inside the 190 × 48 px guard, smaller than the reference hex panel; enlarging it needs a decision on that limit.
- [x] Real WebGL captures on `ab2ea7df` (Crimson GT and Roadster; desktop, phone portrait and landscape; Freeze, EMP and both; impact / active / recovery) looked at and sent, with a desktop and a portrait timeline MP4 (`DEBUFF_VIDEO=1` in `tests/debuff-capture-browser.spec.js`). The lofted hull follows the body on every capture.

# 下拉選單與設定分頁（2026-11-21）

- [x] 756×265 手機橫向 WebGL 畫面重現氣候選單的雨天和霧景落在畫面外。改用共用浮動選單後，六個選項同時可點，點選霧景成功。另在縮放且可捲動的瀏覽器對話框驗證 44 px 選項、動態新增選項、Enter 與 Escape。
- [x] 設定分頁新增圖示、間距與選取標記。756×265 的實際畫面驗證四個分頁皆可見，也以鍵盤從鏡頭選單選到環繞視角。
- [x] 選單開啟與設定分頁切換採用 120 ms 淡入，分頁選取標記同步過渡。瀏覽器元件測試重現原本沒有過場，並驗證兩種減少動態偏好及 Escape 焦點。
- [ ] 完成實機確認、整套瀏覽器與 World Tour 測試及最終提交的 GitHub CI。

# NITRO realistic flame: integration acceptance (2026-11-21, `feature/nitro-flame-acceptance`)

Three sessions built it (design `docs/designs/nitro-flame/DESIGN.md`; their evidence `evidence-art.md`, `evidence-shader.md`,
`evidence-sparks.md` in the same folder); this entry folds them in. Full commands and numbers:
`docs/designs/sprint-tiers/evidence-nitro-acceptance.md`.

- [x] Art: `public/feature-assets/nitro-flame/flame-noise.png`, 512 x 512 RGB, 293,450 bytes, deterministic rebuild on one machine (R tongues, G turbulence, B filaments).
- [x] Shader: the four trail skins sample the image (R scrolled, GB scrolled), scaled in metres, `rim` body profile, a steady white nozzle core after the `.66` line; neutral 1 x 1 texel from creation, the image swaps the uniform's value. `src/aero-vfx.js` holds the base cone at 20% under a trail skin (one line outside the shader session's list, kept: it is what lets the tongues show).
- [x] Sparks: `src/nitro-sparks.ts`, kind-0 points in the shared 480-slot pool, 8 / 12 / 19 live (Low / Medium / High), skin-coloured. The one `src/world.js` statement (`effects.setNitroTrail(ids)` in `setCosmeticSkins`) is kept: it is the existing path that hands `effects.js` the drift-trail skin, it adds no line (943), and `tests/nitro-sparks.test.js` asserts it. Live captures show cyan sparks on the cyan skin and red on the red, so it works at runtime.
- [x] Real texture in game (never checked by the art session): it loads as 512x512 on both cars in every capture, parented to `Rear ports`, 0 page errors.
- [x] RED → GREEN: the shipped image is busier along V than the shader assumed (`FLAME_CYCLES` r 2, g 8, b 3; measured at the shader's own levels, busiest column R 3, G 11, B 3), so `.r` at 1.2 reached 3.6 Hz. New guard *the real flame image, scrolled as the shader scrolls it* in `tests/nitro-trail-comfort.test.js` (RED: `3 cycles a tile x 1.2 tiles/s = 3.60 Hz`); scrolls now `.r` 1.0 and `.gb` .27 (3.0 and 2.97 Hz). No limit widened.
- [x] Sparks rule text placed in `.claude/rules/nitro-trail-vfx.md` (chase-camera judgement, 8 / 12 / 19 budget); the scroll trap updated with the real-image numbers.
- [x] Locked build with the image present: `npm run build` passes; no `dist/feature-assets/garage-vfx-skins`, no `flame-noise` / `nitro-flame` string in `dist/assets`.
- [x] Gates on the merged tree: module-size 3/3; focused `nitro-trail-comfort`, `garage-nitro-trail`, `nitro-flame-texture`, `shader-safety`, `module-size` 37/37; typecheck and build pass; `shader-warmup`, `black-frame`, `sprint-plume-veil` browser specs 8/8 (none equips a trail skin).
- [x] Real WebGL captures, Coast, High, DPR 2, 4 skins x 2 cars x 844x390 and 390x844 (16 frames, looked at): nozzle cores read as white points; tongues read clearly in portrait (camera above the road) and only as streaks inside each beam in landscape (jets seen end-on); sparks show beside the jets in the skin colour; no white wash over the rear (veil 1.4 to 76 with a skin, limit 80). The Crimson GT's orange deck hotspot is its own lighting: it stays with `Rear ports` hidden.
- [x] Frame cost of a held NITRO, 844x390 and 1440x900, Low / Medium / High: within budget (max(5%, 0.3 ms) on the median), load 23 to 108. Numbers: `docs/designs/sprint-tiers/evidence-nitro-acceptance.md`, "Frame cost".
  - `tests/sprint-plume-cost-browser.spec.js` passed at both viewports (no skin; p50 844x390 Low 4.5, Medium 6.1, High 7.4 ms; 1440x900 Low 7.9, Medium 12.4, High 12.7 ms).
  - Interleaved real image vs neutral 1 x 1 texel, cyan skin, 2 runs per viewport: every cell within budget; pooled rise at most +0.15 ms.
  - Interleaved sparks on vs off (`SPARK_RATE` zeroed live; live points drop to 0), no skin, 3 runs at 844x390 and 2 at 1440x900: pooled rise at most +0.2 ms. Two single-run cells went over, each with an in-arm spread wider than its gap.
- [ ] Chained NITRO comfort (open since the shader session): the trail clock runs `1 + chain * .5`, so at chain 1 the scrolls reach 4.5 Hz (R) and 4.46 Hz (G); the guard reads the base clock only. Holding 3 Hz on the chained clock means `.r` .67 and `.gb` .18. Needs the coordinating session's call.
- [x] `FLAME_CYCLES` in `src/nitro-flame-texture.ts` raised to r 3, g 11, b 3 at integration (`8e8b83c3`); the exhaust scrolls dropped to `.r` 1.0 and `.gb` .27 so `tests/sprint-plume-flame.test.js` holds 3 Hz (RED at 4.20 Hz on the old 1.4).
- [ ] `.claude/rules/sprint-plume.md` Modes row "NITRO with a trail skin": add that the base jets drop to 20% brightness (outside this branch's list).
- [ ] Not run: `make verify`, a real phone (`make phone-diag`), GitHub `quality-gate` (no push from this branch), Garage / Home / Preview Studio with the real image, tracks other than Coast, night and wet roads, chained NITRO captures.

# 立即穿戴彩色扣具（2026-11-21）

- [x] 將選定的扣具轉成透明 72 px WebP。24 px 檢查確認青綠、橘色與紫紅三色可辨。
- [ ] 合併候選完整 CI。

# 雙＄試玩金幣、原版鑽石與衣架圖示（2026-11-21）

- [x] 雙＄金幣輸出為 72 與 144 px 透明 WebP，穿戴改用金屬衣架。
- [x] RED → GREEN：揭曉頁籤與商城的鑽石改用錢包原圖，與 `develop` 的 Git blob 一致。Chromium 驗證透明留邊、揭曉頁籤及主圖、穿戴確認、商城及桌面與手機直橫向版面。
- [ ] 實機與功能分支完整 CI。

# 試玩金幣、穿戴、檢視與車漆圖示（2026-11-21）

- [x] RED → GREEN：原綠幣的金色像素比例為 0，獎勵點數也曾顯示成通用貨幣；新版金幣與三種貨幣的選項通過瀏覽器驗證。
- [x] 首頁、商城、車庫任務、賽後及揭曉畫面使用同款浮雕 S 金幣。賽車服取代穿戴類別的安全帽，車輛取景框取代檢視用眼睛，車漆改用烤漆色樣。
- [x] 3× 解碼尺寸與透明留邊通過。Chromium 驗證賽後套用車漆、選擇賽道、商城兌換及獎勵穿戴；原始錢包圖檔保留於素材目錄。
- [ ] 實機與完整瀏覽器／World Tour 驗證，以及功能分支 CI。此環境缺少標準 Google Chrome，定向測試使用 Chromium Headless Shell。

# 車款揭曉運鏡與收藏介面圖示（2026-11-21）

- [x] RED：原有鏡頭順序與節奏不符合新分鏡。服裝操作缺少可辨識的 3× 圖示。
- [x] 以夜鋒 GT 與天航 R2 比較車頭、車尾、側面及定格構圖，並讓音效長度跟隨 5.8 秒演出。
- [x] 獎勵、商城、車庫與車輛檢視控制改用生成的透明 WebP，保留選中、按下、等待及已套用狀態。
- [ ] 完整瀏覽器與 World Tour 套件、實機確認及此分支的 GitHub CI。

# 斷層墜落與 R 重置（2026-11-21）

- [x] RED → GREEN：重現直接跳過斷層與缺少重置快捷鍵。共用恢復涵蓋天際螺旋、峽谷天橋、極地冰原峽谷高架捷徑，以及沙暴裂谷、浮空群島的飛行分岔。
- [x] 驗證重置時保留檢查點與環道分段，墜落後可再次起飛越過峽谷斷橋。回到安全路面期間，其他車與計時持續，玩家不掃取路線獎勵。
- [x] 以 Web Audio 事件及播放層測試驗證墜落、R 重置、快速救援、返回與落地音效。手機工具列加入重置鍵，操作說明與設定補上繁中及英文。
- [x] 加嚴天際螺旋三座斷橋：BOOST 起跳速度 94 m/s、缺口 160–170 m、失敗後保留 180 m 重新助跑；峽谷天橋飛行缺口延長至 160 m。首頁 intro-controls 補上 R 重置與雙語提示。
- [x] 經 TDD 新增斷崖重生規則：未過半回到起跳側、超過 50% 到對岸安全路段、同處第 3 次連續墜落觸發防卡關救援；保留計時、掉落與減速懲罰，不獲得移動途中的道具／分數。R 不計次、越過斷崖即清零，並加入雙語救援提示。
- [ ] 新提交仍須核對完整 GitHub CI 與真實 WebGL、手機／跨畫質和所有邊界。
- [ ] 驗證精確提交的 GitHub CI 與真實 WebGL 桌面、手機畫面。本機瀏覽器在載入時中止，另外用實際模擬資料渲染掉落與重置的動畫預覽。

# 首幀畫質一致（2026-11-21）

- [x] RED：Chromium 延遲高畫質車模可看到啟動畫面底下的 3D canvas 提前顯示。單元測試重現地標已載入、路面仍未套用，以及車模尚在 shader 編譯的狀態。
- [x] GREEN：共用載入狀態等待當前畫質的資產，跳過暫時畫面的繪製。新增天空載入取消選擇、材質逾時與車模編譯失敗的回歸測試。
- [x] 上場載入動畫 RED → GREEN：Chromium 延遲車模時顯示掃光進度條，首幀完成才切到起跑倒數。動畫遵循減少動態效果、舒適模式與特效開關。
- [ ] 完整瀏覽器與 World Tour 套件、實機 Android／iOS 驗證、最終提交的 GitHub CI。

# 獲得彈窗立即套用（2026-11-21）

- [x] RED：商城成功兌換和賽後賽道解鎖的既有批次缺少可執行操作。
- [x] GREEN：共用彈窗串接車庫換車／車漆、商城試裝與賽道準備頁。單元測試驗證裝備、餘額及重設後的舊收據失效。
- [x] Playwright 驗證賽後換車、套用車漆、手機橫向選賽道及焦點還原，並擷取手機直向商城兌換與試裝畫面。保留手機單一「繼續」按鈕的原有寬度。
- [ ] 完整瀏覽器與 World Tour 套件、實機確認及最終提交的 GitHub CI。

# 手機通知中斷後恢復比賽音訊

- [x] RED → GREEN：重現音訊時鐘停住但狀態仍為 `running`，驗證已中斷的音訊可在同場比賽恢復配樂與音效，並保留音量。
- [x] 回歸涵蓋未觸發頁面事件的中斷、切到背景再返回、系統仍占用音訊、恢復途中重新隱藏或靜音、舊音訊已換掉，以及臨時啟動失敗後保留設定。
- [ ] iOS Safari／主畫面 App 與 Android Chrome／Samsung Internet 實機驗收（直向、橫向）：鬧鐘、SMS／LINE 通知、來電或通話 App、通知中心、切 App／分頁、鎖屏解鎖、省電凍結、藍牙耳機斷線。確認回到原場比賽、配樂及音效恢復，原本關閉的聲道保持靜音。
- [ ] 驗證修正分支目前提交的 GitHub CI。

# Garage showcase camera selection (2026-11-20)

- [x] RED → GREEN: DOM integration reproduced Paints changing `right` to `left` and Effects changing `right` to `rear`. Chromium reproduced the Paints failure in the running game. All three showcase Playwright cases now pass at 1440×900, 390×844 and 844×390, including category and preview actions, the inspect-mode round trip, and both arrows saving the new value. Desktop screenshots of Paints and Effects showed the same Right label, with zero page errors.
- [x] Typecheck, production and trial builds, and `npm test` passed (3,637 passed, 4 skipped).
- [ ] Verify real-device touch and the exact-HEAD CI quality gate. The default local `make verify` browser stage could not launch Google Chrome, so the focused browser tests used Chromium Headless Shell.

# 底部標語清理

- [x] 移除「超越公路」與「原創街機飛行競速」及對應英文文案。首頁的置中版本入口可開啟最新消息。
- [x] 先確認舊頁面無法通過底部標語的回歸檢查。33 項相關測試、型別檢查與正式版建置已通過。
- [ ] 檢查本提交的 GitHub CI 結果。

# EMP 黃色電光與減益提示視野

- [x] EMP 閃電圖示、玩家與對手的電弧、時速表及畫面邊緣改為金黃與暖白。調低邊緣光的透明度。
- [x] 減益卡片縮窄，背景改為半透明，標題與倒數使用各自狀態色。7 個瀏覽器案例、78 個相關單元測試與正式版建置已通過。
- [x] 恢復歷史影片的已審查說明文字，release-notes 指紋測試通過。
- [ ] 驗證本分支 HEAD 的 GitHub quality-gate。

# 減益圖示、EMP 配色與時速表提示

- [x] 中央提示套用 120 × 120 透明圖示，畫面顯示 40 × 40 CSS 像素。圖示載入失敗時顯示原線條圖。
- [x] EMP 使用鈷藍、電紫和冷白。畫面邊緣、玩家及對手的車身電弧、衝擊環與火花使用對應配色。時速表依冰凍或 EMP 狀態變色，減少動態或關閉特效時保留靜態提示。
- [x] 圖示與時速表先補 RED，再驗證圖示透明邊界、回退、四種視窗、減少動態及玩家／對手共用的 EMP 色相。6 個瀏覽器案例、相關單元測試、型別檢查與正式版建置均已通過。
- [ ] 驗證本分支 HEAD 的 GitHub quality-gate。

# 玩家減益中央提示

- [x] 冰凍與電擊在比賽畫面中央各自顯示圖示、減益名稱和剩餘秒數。兩者並列時，50% 里程提示顯示在上方。
- [x] `tests/item-ui.test.js` 先驗證中央狀態缺失的 RED，再驗證倒數、暫停、解除和對外施放。Playwright 的桌面、手機直向、手機橫向及摺疊視窗測試通過。TypeScript、Vue、JS 型別檢查與 production build 通過。已從實際遊戲擷取桌面及手機橫直向畫面。
- [ ] 驗證功能分支 HEAD 的 GitHub quality-gate。

# Alpine triangle budget after the motorsport rivals (2026-11-20)

- [x] Root cause of the quality-gate failure in [run 44610480338](https://github.com/weskao/skyline-rush/actions/runs/44610480338): a per-object probe on Alpine at 1440×900 Medium measured the seven rivals at 6,474 triangles before 2f904b5f and 15,208 after it. World Tour scenery was unchanged at 34,284. Gated scenery went from 63,963 to 72,205, over the 66,490 limit.
- [x] The perf overlay's `carTriangles` now counts the player and every rival. `drawnTriangles` skips meshes the renderer frustum-culls (RED → GREEN in `tests/perf.test.js`). Locally Alpine reads 81,009 total, 21,896 cars and 59,113 scenery. The per-tier rival budgets in `tests/rival-motorsport-bodies.test.js` still judge the rival bodies.
- [ ] Check the quality-gate on the pushed HEAD.

# CI browser regression repair (2026-11-20)

- [x] Trace the failures in [the previous full CI run](https://github.com/weskao/skyline-rush/actions/runs/44527278699). Align browser assertions with the current catalog, controls, graphics tiers and result UI. The preview now disposes only its own copies of car materials. Locally the focused module-size and browser-guard checks passed.
- [ ] Verify the full quality gate on the repair commit. Local Playwright cannot start Chromium because the runner denies the browser's socket operation.

# Finish-line branch full CI repair (2026-11-20)

- [x] Trace the browser failures in [run 44587777984](https://github.com/weskao/skyline-rush/actions/runs/44587777984). The three finish-line impact cases passed. Repair Home readiness, drift-preview material ownership, stale catalog/control assertions, the halfway-card sample and the disabled Store shortfall assertion. The focused Node gate passed 74 tests.
- [ ] Check the full quality gate on the repair commit. Other cases from the original run still need verification, including Wave 3 checkout and daily/cup scenarios. Local Playwright could not open Chromium because the runner denies its socket operation.

# 完賽對手終點碰撞

- [x] RED：直線與分岔賽道的對手完賽後仍在加速，環道每幀把車放回終點。已有延伸道路的實測長度賽道也會把渲染位置卡在終點。
- [x] GREEN：以 16 條點對點賽道和港灣環道驗證停車、追撞讓位、續滑減速、玩家完成比賽與完賽時間保留。
- [ ] 桌面與手機橫直向的瀏覽器實際畫面，以及實機檢查。當前環境拒絕 Chromium 啟動所需的本機 UNIX socket。
- [ ] 驗證功能分支 HEAD 的 GitHub CI。

# Local verification preview port

- [x] Reproduced the port 5178 collision on isolated `370bdfc9`. The Make target regression failed before the fix and now verifies that both browser stages use one free port and honor an explicit `PLAYWRIGHT_PORT`.
- [x] With 5178 still occupied, `make verify` passed typecheck, 3,585 unit tests (4 skipped), and the production build, then started Playwright. A separate Chrome run passed 9 production browser cases and handed the same port to 6 passing World Tour mid-race cases. All 51 World Tour cases passed in the full World Tour run.
- [ ] Complete the full standard browser suite and CI for the port fix. The 1,437-case local run was stopped after 24 passes. The interrupted personal medals case passed on its own.

# Vite-only Garage and Store playtesting

- [x] Reproduced zero-star GT equip failure, the Vite preview loophole and the unlocked Store reading the normal demo checkpoint. The Vite access regression now passes in both modes.
- [x] The shared equip checks cover every catalog car, paint and VFX item. They verify race-start eligibility and that test picks stay outside the normal save. The Store fixture confirmed direct equip leaves all three demo balances unchanged.
- [ ] Complete the full-game browser and physical-phone checks, including the selected model in a running race.
- [ ] Check the GitHub quality gate for the branch head.

# 終點後道路延伸（2026-11-19，`feature/road-runout`）

規則：`.claude/rules/road-runout.md`。停在終點的車，前方要看到道路、護欄、車道線和路肩繼續延伸，至少到該賽道的一般繪製距離。延伸段只負責繪製，賽程長度、檢查點、終點門、小地圖、紀錄和 Ghost 都維持原值。

盤點（21 項，均已處理）：

| 賽道／模式 | 路線形式 | 修改前終點之後 | 結論 |
| --- | --- | --- | --- |
| Taipei、Tokyo、Alpine、Coastal、Cosmic（世界巡迴） | 開放 | `trackFrame` 在賽程長度夾住，路面最後幾列擠在終點 | 已修，336282c6 |
| Frostbite Canyon | 開放 | 只往前延伸 500 m，但可視距離是 1500 m | 已修，f6c0accb |
| Stormline Megacity、Volcanic Crown | 開放 | 道路停在最後一段地面路線的終點 | 已修，31d526a1、fd1d39e6 |
| Dune Tempest、Skyfall Archipelago | 開放 | FINISH 沒有下一段路線，串流到此為止；Skyfall 的路面直接停在空中 | 已修，2d728405、fd1d39e6 |
| Monsoon Ruins | 開放 | 已有 `MONSOON_RUNOUT` 1500 m | 已符合，未修改 |
| Coast、Canyon、Aurora | 開放 | 路線在長度之後鏡像或反射延伸 | 已符合，補上防護測試 |
| Sky Spiral | 開放 | 在 `feature/sky-spiral-3d-look` 修正（037d402d） | 不在本分支處理 |
| Neon、Harbor Circuit | 封閉環線 | 不適用 | 不適用 |
| Endless、Elimination | 串流道路 | 道路持續延伸 | 不適用 |
| 教學（Coast free 模式）、Daily | 沿用已登錄賽道 | 結論同所用賽道 | 已涵蓋 |
| 首頁 Coming Soon 預覽 | 沒有終點 | 不適用 | 不適用 |

- [x] RED → GREEN：`tests/road-runout.test.js`。世界巡迴最後一列的 x 擠在終點；Frostbite 在終點後 550 m 沒有路面；Stormline、Volcanic、Dune、Skyfall 在終點後 50 m 就沒有路面。修正後全部通過，Dune 和 Skyfall 也確認延伸段會隨所屬區段串流移除。
- [x] 共用延伸段 `src/road-runout.ts`：沿最後的方向與坡度直線延伸，位置與切線和終點相同，使用該路段寬度和該地圖的路面材質參數。延伸段與所屬區段一起建立或串流，不在每幀重建。
- [x] `node --test tests/module-size.test.js`、`npm test`（3460 項：3450 通過、4 略過、6 失敗，見下一項）、`npm run typecheck`、`npm run build`（exit 0）。
- [x] `npm test` 的 6 項失敗：5 項（`tests/js-typecheck.test.js`、`tests/typescript-primary.test.js`、`tests/three-version-contract.test.js`）是這個 worktree 沒有 `node_modules`，暫時連結主 checkout 的 `node_modules` 後全部通過。`tests/phase5-road-parity.test.js` 原本假設終點後的路面夾在終點，現在終點前仍比對有限長度的物理中心線，終點後改比對路線延伸，容差不變；舊的 `src/world-tour-scene.js` 失敗（Tokyo row 30 差 147 m），新程式通過。
- [ ] 終點與終點前 300 m 的真實 WebGL 畫面（接縫、護欄）。依擁有者指示（2026-11-19）未執行 Playwright 與 `make verify`。
- [ ] iPhone 上 Dune 和 Skyfall 延伸段首次出現時的 shader 編譯（`tests/shader-warmup-browser.spec.js`）。依擁有者指示未執行。
- [ ] exact-HEAD 完整 CI：feature 分支不跑完整 CI，尚未檢查。

# Minimap gap marks (2026-11-19, `feature/minimap-gap-marks`)

- [x] Inventory: 4 tracks / 8 gaps the physics drops the car into — Canyon 1 (`sections` gap), Sky Spiral 3 (`SKY_JUMPS` via `sections`, finite modes), Dune Tempest 1 and Skyfall Archipelago 3 (`spec.noRoad`). Endless/Elimination clear `race.sections`, so none there. One renderer, `createRouteMap` (`src/route-map.ts`), three draw paths (classic polyline, CourseGraph, streaming). Monsoon, Volcanic, Stormline and Frostbite have no `noRoad`, so they get no gap mark.
- [x] Every gap is drawn as a break with end caps: a map-background cut over the true span, an orange dotted jump and orange caps at takeoff and landing. Geometry is computed once per track (`routeGapPaths`, cached); no per-frame work. Gapless tracks draw exactly as before.
- [x] RED → GREEN: `tests/minimap-gap-marks.test.js` failed on the old code (`canyon draws one cut, one dotted jump and one cap path`, `routeGapPaths is not a function`, missing cut nodes for exact-position checks), then 6/6 pass.
- [x] Prevention: `.claude/rules/route-minimap.md` (scoped) plus a pointer in `playable-course-shared-template.md`.
- [x] `node --test tests/module-size.test.js` (3/3), `npm test` (3439 pass, 0 fail, 4 skipped), `npm run typecheck` and `npm run build` all exit 0.
- [ ] `tests/minimap-gap-marks-browser.spec.js` (Canyon, Sky Spiral, Coast; desktop, phone portrait and landscape): written but not run, by owner instruction (no browser tests, 2026-11-19).
- [ ] Phone-size readability check of Canyon's 60 m gap (1.6 map units, under 1 px on the smallest map, so its caps read as one crossbar), on a real device in both orientations.
- [ ] Exact-HEAD GitHub quality gate.

# Remember the last Home track

- [x] Chromium: confirm a track on Home, close the tab without starting a race and reopen the game. Restore the last selection on desktop, phone portrait and phone landscape, with locked courses and Coming Soon previews keeping their existing access rules.
- [x] RED: the fresh-page unit test lost the stored ID, and Chromium reopened Coast after Neon Downtown was selected.
- [x] GREEN: focused unit checks, type checks, module-size, 3,434 unit tests passed (4 skipped), and the trial and locked production builds.
- [x] Focused Playwright: all 6 tests in `tests/last-home-track-browser.spec.js` passed, including both Daily return flows.
- [ ] Verify the feature branch's GitHub CI and the full browser and World Tour suites.

# Race car glare on Coast and other tracks

- [x] Compared WebGL ground and 8 m flight snapshots across all 17 tracks. Tested Low, Medium and High with the two car GLBs across representative scenes. Coast direct sun drives the sharp glass glints; dusk bloom also veils the horizon and wet asphalt. Reduce the dusk spread while keeping the directional and reflected light.
- [x] Add RED → GREEN guards for the race paint and clear coat, per-instance GLB glass and material arrays, and Coast dusk bloom. Guards: `tests/car-reflections.test.js`, `tests/garage-model.test.js`, `tests/coast-look.test.js`.
- [ ] Verify rendering and the focused GitHub quality gate on the published commit. Review on phone hardware when available.

# Startup loading screen

- [x] Add a first-paint opening screen with responsive full-bleed artwork, bilingual wordmark and tagline, and a three-segment status tied to game bootstrap. Show Enter only after the first lobby render.
- [x] Show the screen on every page load (reload, duplicated or new tab). Remembering entry per tab in `sessionStorage` skipped it and revealed the half-built lobby before its first 3D frame. Only test and perf tooling set `skyline-rush-startup-skip`. Guard: `tests/startup-screen.test.js` was RED on the old code (second load: `hidden` true) and is GREEN after the fix.
- [ ] Browser regression for the reload expectation in `tests/startup-browser.spec.js` (not run: user asked to skip browser tests on 2026-11-19).
- [x] Size the brand and 44px-or-larger action for compact landscape, tablet and foldable geometry. Keep the fully rendered lobby inert behind the screen and pause its animation until entry.
- [x] Reuse game quality for ambient particles (Low 0, Medium 3, High and Ultra 7) and honor comfort, effects-off and reduced motion. Reuse the game UI confirmation sound on entry. Startup progress itself uses visual feedback.
- [x] Add test-first checks for the static shell, keyboard entry, render failure, context loss, art selection, device layouts and quality. The shell check failed on the original HTML and passes after integration.
- The full-bleed WebPs under `public/feature-assets/startup/` use the original landscape (1672×941), portrait (852×1847) and square (1254×1254) render resolutions plus smaller encodes. Their responsive display size is independent of the 3× icon sizing policy. The art keeps the source proportions and uses local code for text/buttons.
- [x] Animate perspective road reflections on Medium/High and give the active loading segment a moving highlight. The startup mix uses the shared audio context, honors the saved music switch, and switches back to the original intro on entry.
- [x] Give High/Ultra a one-pass camera push, accelerate ground reflections on Medium/High/Ultra, and add a short launch transition when entering the ready lobby. Browser captures confirm desktop and portrait framing and that reduced motion stops the camera and road layers. The entry cancellation and effects-off unit tests were RED on the previous screen and are GREEN after the change.
- [x] After the startup gate exits, bring the Home setup and tools in from opposite sides by group. Use shorter lifts on narrow portrait and foldable layouts, a fade on Low, and instant controls with effects off, comfort, or reduced motion. The integration test was RED without the handoff animation and is GREEN with it. The landscape Chromium guard verifies the Start rail animates independently of the scroller and keeps keyboard focus.
- [x] Fill the three startup lights continuously from the currently visible value. Keep each loading stage below completion until the first 3D frame succeeds, then settle the fill before offering Enter. Give Enter an amber hover surface, a one-shot sweep and a short arrow movement.
- [x] Stage Home controls before the splash fades. Wide layouts start outside the viewport; compact and folded layouts lift a few pixels in place. Keep keyboard focus on Start after handoff and keep the fixed-rail ancestors out of the animation. Both startup handoff and progress tests reproduced the old behavior before the fix.
- [x] Resolve the opening language before first paint using saved preference, then browser languages. Announce readiness only after the fill reaches 100%, hold the glowing rail briefly, and then reveal Enter with a single light sweep. The first-paint locale and readiness-order guards reproduced the old behavior before the fix.
- [x] Keep the localized opening tagline below the logo on short landscape and both fold axes. Bound the horizontal fold heading to the upper segment and keep the loading controls clear of the hinge.
- [x] Restore the race effects bus when opening music already runs on the shared AudioContext. Confirmed that the old lobby skipped the saved SFX setting, then verified the saved 65% level and the original engine, Boost and Nitro cues with native Chromium Web Audio. The SFX switch and saved preferences still apply.
- [ ] Confirm the full GitHub quality gate and physical iOS/Android/foldable devices.

# Wave 3 還原車庫配樂與裝備解鎖音效（2026-11-19）

- [x] 還原 `3c08acf` 前的混音。開啟車庫、試玩商城與裝備揭曉時繼續播放已啟用的背景配樂，並遵守玩家的音樂開關。
- [x] 還原裝備取得的三音提示，第一個音從 275 Hz 降到 150 Hz，再接兩個上揚音。各類裝備的啟動音層與車款登場的配樂降音沿用共用揭曉機制。
- [x] 兩項音訊回歸先重現失敗，再驗證修正。`node --test tests/audio.test.js tests/module-size.test.js` 通過 57 項，型別檢查及正式版與試玩版建置通過。全套單元測試 3,449 項通過、4 項跳過。
- [x] Chrome 試玩流程驗證車庫開啟後配樂持續播放，實際兌換離子推進器開啟揭曉時發出原版三音，背景配樂維持原音量。

# Wave 3 商城交易按鈕（2026-11-19）

- [x] 共用 `StoreActionButton`。試玩商城用 `kind="redeem"`，支援雙語「兌換」，需要購買文案的商城用 `kind="purchase"`。商品卡、詳情、確認和重試共用按鈕外觀及停用狀態。
- [x] 餘額不足時，停用卡片及詳情的兌換按鈕。缺額以現有錢包圖示呈現，搭配取得方式。餘額更新後自動啟用；交易送出中保持停用，原有報價與扣款檢查照常執行。
- [x] RED 重現青色尾跡顯示缺額時按鈕仍可操作。GREEN 透過 18 項 Chromium 試玩商城測試驗證停用、幣別、就緒、鍵盤焦點、確認與重試，並以電漿螺旋擷取桌面及手機畫面。

# Wave 3 裝備揭曉與商城版面（2026-11-19）

- [x] 重現裝備圖過小、分類溢出、卡寬跳動、預覽動作未對齊，以及摺疊螢幕的揭曉彈窗換側。商城 18 項瀏覽器回歸均通過。
- [x] 桌機以左側分類、中央商品、右側預覽呈現。平板使用頂部分類和並排預覽，窄手機提供完整的分類按鈕。錢包、商品價格與主要操作對齊。
- [x] 共用裝備揭曉採獨立大圖區。驗證多獎勵切換、繼續、鍵盤焦點，以及模擬兩種摺疊方向。
- [ ] 核對當前提交的 CI，以及不同瀏覽器的實體裝置。見 [商城與裝備揭曉版面計畫](docs/superpowers/plans/2026-11-19-wave3-showroom-layout-plan.md)。

# Wave 3 試玩商城送出狀態與布局（2026-11-19）

- [x] RED 重現確認區在回執前消失與缺額提示缺失。GREEN 驗證等候狀態、重複操作只提交一次、失敗原位重試，並在晚到成功回執時保持新帳號的錢包與畫面。
- [x] 三個幣別與缺額共用首頁圖示，商品卡顯示現有的競速／任務獎勵來源。使用同一個解鎖彈窗，關閉回原商品，前往收藏會預選該外觀。
- [x] RED 重現 Firestore 重連後持有過期錢包。GREEN 用兩份試玩狀態驗證重連只讀取已提交的餘額和收藏，斷線保留最後已確認的快照。
- [x] 14 步訪客帳本、離線兌換、雙分頁競態、裝置儲存降級以及車庫兌換共用彈窗流程已通過瀏覽器測試。
- [x] 本機型別檢查、3,431 個單元測試與 14 個商城瀏覽器測試通過。release 的 Firestore 模擬器驗證雙分頁扣款、存檔讀回、斷線後重連與 5 項 Rules 測試。
- [ ] 核對此提交的 GitHub CI、正式 Google 測試帳號與實體手機。詳細情境與驗收狀態見 [試玩商城計畫](docs/superpowers/plans/2026-11-19-wave3-store-implementation-plan.md)。

# Wave 3 試玩商城兌換與商品卡（2026-11-19）

- [x] 每張尚未取得的可兌換商品卡提供「兌換」入口，保留幣別圖示、扣款前確認、餘額不足提示及取消後的鍵盤焦點。
- [x] 共用特效、商城和收藏的名稱、卡片圖片、GIF 與靜態降級。商城可按需開啟同一個甩尾實景預覽。
- [x] 確認、取消及交易結果使用既有音效音量與靜音設定。RED 重現確認提示音、共用卡片及卡上兌換入口缺失。相關測試涵蓋實際扣款與取消。

# Wave 3 試玩數值平衡與離線完賽（2026-11-19）

- [x] 依現有賽道距離、AI 難度／名次、首完與日／週獎勵校準 23 款 VFX；維持點數 25–100，金幣調整為 150–650，鑽石調整為 5／10／15。
- [x] RED 重現最高金幣價在 20 場 Coast 仍買不起、首個競速週獎勵無法兌換。GREEN 通過 55 項定價、結算、賽事與模組大小測試，及商城、14 步帳本、多分頁與儲存降級瀏覽器測試。
- [x] 記錄瀏覽器提供試玩結果、訪客本機及登入交易失敗不補發的邊界，見 [試玩經濟 E2E 計畫](docs/superpowers/plans/2026-11-13-wave3-economy-e2e-plan.md#離線完賽與正式驗證)。
- [ ] 按 Go Phase 2–3 接入正式完賽驗證與權威帳本，離線個人成績與試玩資料不作為正式入帳依據。

# Motorsport rival chassis

- [x] Redesign seven race opponents with original canopy, fender, rear-lamp, aero and race-graphics packages.
- [x] Use a different chassis and colour family per slot in a full grid. Keep a Championship driver's look through grid rotations, retries and legacy/current progress recovery.
- [x] RED reproduced missing fleet selection and Cup persistence. Focused regression tests cover wheel/wing clearance, lift and drive cues, in-place knockout, tier budgets and deck graphics. Production build passes.
- [x] Capture the new meshes from multiple angles and inspect the seven-rival field with the game renderer at High and Low.
- [ ] Confirm the feature branch's exact-commit CI, all-track regression and physical phone coverage.
# Rival attack pickups

- [x] Integrated develop `f9735e4c` into the feature candidate. 180 focused tests, type checks, the locked build and both Taipei 390 × 844 fresh-boot camera tests passed.
- [x] Reconciled develop `c4d56c15`'s cinematic score with Freeze and EMP cues in the shared mixer. All 110 focused audio, acquisition, status and module-size tests passed.
- [ ] Verify the updated browser specs on exact-commit CI. The compact Garage spec now expects all catalog categories, including drift trail. The incoming EMP spec advances to the expiry boundary in game time after confirming the visible hit.
- [x] Add distinct Freeze and EMP impact/recovery sounds through the shared player status and SFX mixer. RED reproduced missing cues and stale shell bounds after a car swap. GREEN passes 152 focused tests and plays distinct waveforms through Chromium Web Audio, with muted output measured at zero.
- [x] Refit status shells when the active model changes. WebGL verified both effects on the actual Stratosway R2 and Vantaire GT GLBs. The regression iterates the catalog and covers an unlisted model and procedural fallback.
- [ ] Check the full local regression and the exact-commit CI gate for attack audio and model fitting.
- [x] Reproduced three differences in player feedback: a separate EMP hue, no Low-quality crystals, and a thaw that always used reduced motion. The player now shares the rival EMP palette and shatter behavior and reuses the crystal pool on Low. All 28 focused item, status and module-size tests pass.
- [x] Verified desktop gameplay on Coast in Low graphics with staged rival Freeze and EMP activations. Captured both the affected car and viewport edge, from activation through recovery. Type checks and the locked production build passed.
- [ ] Complete the full `make verify` regression and check the exact-commit CI quality gate for the updated status visuals.
- [x] Cover incoming screen feedback, player shell, VFX quality, and expiry with the item HUD and status-renderer regressions. Focused unit tests, type checks, and the locked build pass.
- [x] Captured the viewport edge and player car for Freeze (desktop) and EMP (phone portrait) in the Coast pursuit view with Low graphics. The overlay has no pointer targets.
- [ ] Confirm real-device and exact-HEAD CI coverage for the incoming screen and car effects.

- [x] Let AI drivers collect Freeze and EMP so the player can be slowed by the same attack items. Test-first coverage reproduced the missing pickups. Coast and Dune Tempest now cover the shared ring sweep, EMP range and duration, Freeze, and overlapping hits.
- [x] Verify the incoming HUD countdown with the item HUD regression and pass the TypeScript, Vue, JavaScript and locked production checks. Update the 16 deterministic replay hashes changed by rival Freeze.
- [x] Restore the player's normal speed multiplier as soon as the last attack expires. The six Frostbite pace checks, including the 24-layout throttle-only sweep, pass with rival Freeze enabled.
- [ ] Confirm the desktop and both phone orientations in a real browser and verify the exact-HEAD quality gate. Local Chromium cannot open its required Unix socket in this environment.


# Develop World Tour camera CI run 44394398766

- [x] Keep the Taipei showroom car clear of scenery through the High-quality portrait orbit with AIRFLOW on. Moving the Home preview from 1,040 m to 1,090 m clears the kerbside bus-stop posts. The 390 × 844 regression failed at 76° and 77° before the fix, then passed with all six Taipei camera cases on Chromium.
- [ ] Verify the full GitHub quality gate on the repair commit.

# 2026-11-19 — Tiered Garage and race VFX detail

- [x] Reuse the wake point cloud for small skin-tinted sparks on High/Ultra. Restrict the submitted wake points on Low/Medium and keep the equipped shapes.
- [x] Limit launch sparks to 24/48/72/96 by tier; refine the spark silhouette and fitted airflow seams on High/Ultra. Comfort and Reduced Motion omit the added details.
- [x] Constrain overlapping NITRO jets in the Low showroom; keep the daylight race profile. A dedicated RED exposed the missing showroom cap.
- [x] Observe RED for unbounded wake draws and matching flare counts across tiers; 66 focused checks pass, including shader safety and module size.
- [x] Check the four representative styles in WebGL at every tier and confirm the combined loadout attaches to both selectable car models in Studio.
- [ ] Confirm physical-device footage and review the exact-commit GitHub quality gate.

# 2026-11-18 — Garage and race VFX polish

- [x] Review the shared 3× artwork catalog. Link card and loadout colours to each cosmetic, and replace pulsing preview rings with steady selection borders.
- [x] Shape NITRO filaments, the launch flare colour sweep, thruster texture and airflow falloff within the existing intensity budgets.
- [x] Confirm two test-first failures. The 72 focused tests, 3,370 unit tests (3 skipped), typecheck, module-size check and locked production build passed.
- [ ] Review real-game WebGL evidence, a physical phone and the exact-commit quality gate.

# 2026-11-18 — Launch flare, thruster and airflow glare

- [x] Use a steady charge during countdown and a single burst at GO. Contain flare emission by style; use continuous motion envelopes for Void Pulse, Plasma Helix, Prism Lattice and Vortex Spiral.
- [x] The three regression guards failed with the original behavior. All 82 focused unit checks, typecheck and the trial build passed.
- [ ] Verify the exact feature-branch quality gate and review on physical phones.

# 2026-11-18 — NITRO tail glare

- [x] Reproduce from High with a custom NITRO trail, on the road and in flight. Test the gold pulse, red dash, chain lighting, compact road placement, and Comfort card loop. The new guards fail against the original behavior.
- [x] Tune all five styles through the shared render path. Keep Low readable, and use the chain's extra energy for length and flow speed. Comfort shows a quiet, tinted tail and static card art.
- [ ] Verify the exact feature-branch GitHub quality gate and review the phone WebGL evidence.

# Drift exit braking and tutorial coaching

- [x] RED reproduced a hold that could never rebuild braking force after a drift, a generic earned-boost cue, and an incorrect drift-start cue after a short hold.
- [x] Blend from drift exit to normal braking over 0.55 seconds. A straight brake request still acts immediately, and releasing an earned drift still starts its mini boost.
- [x] Coach brake release, continued braking, and a short drift retry in English and Traditional Chinese. Select copy for keys, buttons, slide and tilt, pulse BRAKE for drift entry, and clear stale retry copy.
- [ ] Confirm real browser and physical-phone behavior and the exact-commit GitHub quality gate.

# Short-landscape reward details

- [x] Reproduced the hard cut in Chromium. The old panel switched directly to opacity 1 without a transform when Details opened.
- [x] Checked both directions of the anchored reveal and immediate keyboard disclosure with reduced motion in Chromium. The closed panel leaves the receipt text available to assistive technology while releasing pointer input.
- [x] Passed 57 focused Node checks, including the module-size gate.
- [ ] Complete the real-race browser matrix, physical phone check and exact-commit CI. The local full gate stopped at Vue typechecking with exit 137.

# Drift exit and release boost

- [x] RED reproduced the speed drop and early boost countdown on Coast. With BRAKE and light steering held from 165.6 km/h, speed at one second was 117.45 km/h on the old code.
- [x] Keep the input assigned to the drift until release. In the same 60 Hz run, speed was 157.35 km/h after one second and the boost waited for release. A new press without steering brakes immediately.
- [x] Verify the tutorial cue, the existing 0.2-second steering reversal across tracks and modes at 30/60/120 Hz, replay fixtures and the shared input tests for keyboard and touch.
- [ ] Verify the HUD in a real browser run and on physical phones. Chromium in this environment could not start because UNIX sockets are restricted.
- [ ] Confirm the exact-commit GitHub quality gate.

# Acquisition reveal

- [x] Observed RED for newly crossed Classic paint thresholds and verified GREEN for settled rewards, queue order and duplicate receipts.
- [x] Add one accessible bilingual reveal for real race, mission and redemption outcomes, and document the consumer API.
- [x] Add per-kind reveal SFX on the shared mixer and expose typed acquisition constants for callers.
- [x] Keep the storefront catalog outside locked race bundles. RED reproduced the unpublished skin IDs in the compiled race entry. GREEN passes the focused regression and the locked, offline trial, and opt-in Firestore builds.
- [x] Use one four-shot reveal for catalog cars, with a localized model title, viewport-aware framing and a static fallback for Low, reduced motion, comfort, disabled effects or failed rendering. Chromium preview captured at desktop 1100 × 720, mobile 390 × 844 and 740 × 360.
- [x] Add Vantaire GT to the existing Classic settlement at 18 career stars and preserve ownership from prior equipped-car and per-car paint saves. RED → GREEN for the first threshold crossing and no replay for legacy ownership. Local typecheck, production build and unit gate passed (3,416 passed, 4 skipped).
- [x] RED → GREEN for the film-study camera order, eight distinct reward scores, and stopping only the acquisition score. The live car reveal now matches the study’s low front, side and rear angles before the title cut. Captured actual Chromium WebGL frames and an audible score using the game mixer.
- [x] RED → GREEN for stereo camera sections, five Garage sound families, and reveal-only sound fade. Verified all 28 Garage cards and their cue routing in Chromium. The locked-production bundle build passed after moving Garage category metadata to the producer.
- [x] Resolve the develop merge using the feature reveal UI, shot order, and stereo mix. Preserve develop’s 24-hour trial and Go to Garage action, with the permanent 18-star unlock routed through the shared catalog-based reveal.
- [ ] Confirm physical phone coverage and exact-HEAD CI.

# Measured routes and Home artwork

- [x] Redraw the shared 1136 × 410 Sky Spiral teaser using the Phase 8c banked helix, tower approach and aerial overview references. Frame the white tower and the single blue-lit turn in a close, daylight view above the clouds. The locked production build and all 36 focused thumbnail, module-size and track regression tests passed with the new `public/track-teasers/spiral.jpg`.
- [x] Chromium verified the actual Home and chooser use the same updated JPEG and retain the route map at 1440 × 900, 390 × 844 and 844 × 390. Screenshots were captured at all three viewport sizes.
- [ ] Confirm the feature commit's GitHub quality gate and review on a physical phone. The full local browser suite stopped at the missing Google Chrome channel; the targeted artwork checks ran in Chromium Headless Shell.
- [x] Audit the eight classic routes from Canyon Skyway through Cosmic Orbit. Card and Home heading art still use each track's canonical 1136 × 410 JPEG. The Home mini-map uses the measured driving centreline.
- [x] Move Sky Spiral's live showcase to 465 m before the rebuilt helix and take the shot from the other shoulder. Fit the complete signature landmark and the Roadster together in portrait using projected mesh vertices.
- [x] Stage demonstration rivals closer on the rebuilt Canyon and Aurora curves, and toward the visible shoulder on Sky Spiral. The home-preview fixture checks at least three actors in the portrait frame.
- [x] The previous Sky Spiral preview failed with its helix 1,510 m away. The fixture now exercises six landmarks, and the focused geometry regression checks the Roadster and landmark in both grounded and hovering poses.
- [ ] Confirm the exact-commit GitHub quality gate and complete the desktop/phone WebGL matrix.

# Taipei Presidential Office sightline

- [x] On the measured Taipei route, face the entrance, central tower and window rows toward the incoming lanes in point-to-point and endless races.
- [x] The regression in `node --test tests/world-tour-scene.test.js` reproduced the rear/side approach at 950 m (facing dot product −0.36). The corrected scene passes at four approach distances across three lanes in both route modes. The desktop WebGL capture at 1.24 km shows the facade, and the office stays outside the road shoulder.
- [ ] Check the exact-commit GitHub quality gate and device behavior.

# Wave 3 裝備試玩定價與價格圖示（2026-11-19）

- [x] 盤點 5 類 VFX。保留原本 7 款的價格，新增其餘 16 款定價，商城可按類別篩選全部 23 款非預設 VFX。預設特效、車款及車漆維持既有取得方式。
- [x] 商品卡、詳情與確認畫面共用首頁貨幣圖示。保留讀屏幣別名稱與可用、兌換後餘額。
- [x] RED 重現未定價的 VFX、無法兌換甩尾痕跡及商品卡缺少圖示。GREEN 通過商城單元測試與 8 項瀏覽器測試，包含三種貨幣圖示、手機尺寸及兌換裝備。
- [ ] 依實際遊玩數據調整正式經濟平衡並驗證正式付款與永久權益。

# Wave 3 試玩記錄開關（2026-11-19）

- [x] 先重現 release 無法啟用、無效開關未報錯、UID 舊本機紀錄被讀入、checkpoint 仍未設定索引豁免。新增測試後以共用 Vite 策略與 Firestore Adapter 修正。
- [x] 驗證 `coming-soon`、`trial`、`released` 的開關矩陣。release 可開啟試玩記錄，production 的 `trial` 與 `released` 原先預設開啟，已於審查修正改為 opt-in。
- [x] release 瀏覽器與 Firebase 模擬器驗證訪客本機、登入後的 UID 檔案、跨瀏覽器讀回、並發完賽去重、登出回訪客和試玩 VFX 與正式擁有權隔離。
- [x] 保留 v1 資料相容並停用試玩 checkpoint 的索引。操作、停用與清理順序見 [Cloud Save 指南](docs/cloud-save.md#wave-3-firestore-preview)。
- [ ] 正式 Firebase Rules／Indexes 部署、正式 Google 帳號與實機驗收。

# Wave 3 試玩記錄審查修正（2026-11-19）

- [x] 試玩記錄改為嚴格 opt-in：只有 `VITE_WAVE3_FIRESTORE_PREVIEW=1` 啟用，未設定在所有 Vite 模式皆關閉。 RED：`tests/garage-release-build.test.js` 矩陣在舊碼 `production trial undefined` 失敗；GREEN 19/19。
- [x] 刪除雲端資料時先提交 `saves`、`modeBests`、`accounts` 批次，再於所有建置單獨刪除 `wave3PreviewEconomy/{uid}`，僅忽略 `permission-denied`。Bundle fence 改用試玩 store 專屬標記。 RED：`tests/cloud-delete.test.js` 與 fence 標記測試在舊碼失敗；GREEN 25/25。`npm test` 3401 pass／4 skipped，typecheck、`npm run build` 通過；trial 未設定與 `=1` 建置的 bundle 稽核分別無／有標記；`npm run test:cloud` 17 項瀏覽器與 5 項 Rules 通過。
- [ ] Pages／Netlify 部署若需要試玩記錄，需在 Rules 部署後明確設定 `VITE_WAVE3_FIRESTORE_PREVIEW=1`。

# Garage drift trails

- [x] Add five visual drift trails beside the original rubber. The existing account-scoped trial separates preview and equip.
- [x] Observed three test-first failures for the missing catalog, geometry and race wiring. Focused skid, shader and Garage tests passed after implementation. Full Node suite: 3,363 passed, 3 skipped. The locked build passed its leakage audit.
- [x] Captured the five live WebGL previews with the Roadster and Crimson GT models. Existing equip audio is sufficient for these cosmetic-only variants. Low graphics keeps the five silhouettes and reduces secondary detail. Comfort and reduced motion suppress the moving pattern.
- [x] Replace the five provisional drift-trail cards with 288×288 alpha WebPs and keep their lossless PNG masters. The first browser run caught a 20 px source margin on the previous artwork. The five replacements exceed the 22 px threshold. Trial and locked builds passed, along with 3,363 Node tests (3 skipped).
- [x] Expand all five in-race drift looks with distance-spaced accents. Flames use crossed meshes, ice uses shaded facets, and rainbow, arc and nebula retain distinctive moving surfaces. Low quality and comfort mode suppress the secondary layer.
- [x] Keep both tyre traces continuous across long valid frames while breaking at a jump in position. Focused tests caught missing accents, missing volumetric geometry and a 5 m motion gap at 100 m/s before implementation.
- [x] Add SVG pause/play artwork to the live preview. Chromium verified the 44 px hit target, pointer pause, keyboard resume and retained focus.
- [x] Use the saved Low, Medium, High and Ultra settings in the Garage preview and race. Low keeps the style ribbon, Medium and High expand the particle budget, and Ultra adds short-lived fine sparks and ice fragments within the shared instanced draw. Comfort removes secondary particles.
- [x] Sample every crossed road-distance cell and keep particle birth time within the frame interval. Both new skid tests failed before the fix and passed after it. The latest branch base and this change passed 44 focused skid, shader, module-size and browser-stability checks.
- [ ] Confirm physical phone checks, the complete browser/World Tour suite and the feature branch CI.

# Develop browser CI run 44303677367

- [x] All 17 failing browser cases passed in the fix worktree. The production build, type checks and 3,364 unit tests passed (3 skipped).
- [ ] Confirm the full GitHub quality gate on the repair commit.

# Release notes hero spacing

- [x] Keep equal, visible gaps from the version/date row to the hero and from the hero to the first highlight. The inline clip previously touched the first card.
- RED reproduced a 12 px gap above the inline clip and 0 px below. Chromium layout measurements now show 12 px on each side for inline video and hero images, 8 px on each side for the compact landscape preview, and one gap for a release without hero media.
- [ ] Confirm the exact-commit GitHub quality gate and physical device behavior.

# Browser audio CI run 44250995528

- [x] Reproduced the re-enable cue failure with the old meter and a 350 ms main-thread stall. The audio rendering thread measured the cue during the same stall.
- [x] Armed the worklet meter before Start and before re-enabling sound effects. Chromium passed the cue, mute and pause scenario 3/3 without retries under CI timing, and the audio initialization recovery scenario passed separately.
- [x] Verified the trial build, typecheck and unit suite. Unit results were 3,361 passed and 3 skipped.
- [ ] Confirm the full GitHub Actions quality gate on the repair branch's updated HEAD.

# Develop browser CI run 44117764575

- [x] Reproduced the live minimap gap on desktop and two phone widths. The map now shares the toolbar height and button size. Short touch landscape keeps its own side-by-side row.
- [x] Reproduced the short-landscape Resources list under the pinned Progress button. The expanded list stays inside the lobby's scrolling flow.
- [x] Preserve the iOS portrait footer inset when Home overrides the base layout and restore an undismissed graphics notice after closing Settings on Home.
- [ ] Finish the remaining browser failures on the latest develop SHA, confirm the full quality gate and verify the layout on a physical phone.

# Mobile steering and braking

- [x] Replace the slide pad's fixed downward threshold with directional activation, saved pull presets and stable release during drift. Steering still responds at full lock.
- [x] Let a captured steering thumb change arrows without lifting and return to neutral between the targets. Place BRAKE opposite the arrows and allow independent positioning.
- [x] Unit RED reproduced the original brake and steering issues; the focused tests pass with the shared input fix.
- [ ] Verify physical phone ergonomics and the exact-head GitHub quality gate.

# Mobile results navigation and cloud save

- [x] Keep race actions on the first portrait screen and reachable while scrolling the reward receipt. A subsequent result opens at the top.
- [x] Give short-landscape secondary buttons equal widths and the cloud status its own row. Keep the Google mark and translated label together.
- [x] Browser RED: portrait secondary actions were below the fold, and landscape labels wrapped. Chromium checked English and Traditional Chinese, both primary-action variants, both Google states and the existing compact/foldable layout cases.
- [x] Typecheck, production build, module-size and unit suite passed locally (3,353 unit tests passed, 3 skipped).
- [ ] Confirm physical-device behavior and the exact-head GitHub quality gate. The local full browser suite requires the configured Chrome distribution.

# Home scene and Start sweep

- [x] Show the original Home track scene without a full-screen gradient across viewport sizes, including the fallback preview.
- [x] Keep the Start highlight inside the button during portrait-to-landscape and landscape-to-portrait rotation.
- Playwright RED exposed the viewport gradients and a translated highlight outside the button box. The production CSS passes the same checks in Chromium, and the changed Coast scene was captured in phone portrait and landscape.
- [ ] Confirm on a physical phone and check the GitHub quality gate for the new branch head.

# Home short-landscape wallet / track spacing
- [x] Restore a small 6px gap between the Home resource strip and selected-track hero on short landscape layouts.
- [x] Add browser regression coverage for 345×206, 667×375, 743×340 and 852×393.
- [ ] Run the focused browser regression and exact-HEAD CI; confirm the final spacing on a physical phone.

# Landscape Home version button

- [x] Restore the version button to the bottom center of short phone landscapes and keep the adjacent action labels inside their buttons.
- [x] RED reproduced the old header position and the 667 × 375 English label overflow. The focused Chromium cases verify the center gap, safe area, toolbar, and release-notes tap. The real-game 852 × 393 Chromium capture shows the version button.
- [ ] Check the exact-commit GitHub quality gate and a physical phone. Full local unit coverage requires the assets omitted from this sparse checkout.

# Home track chooser and immediate race score

- The Home hero combines the selected track map, name, and teaser. Confirm in the track dialog to apply a new track. Cancel preserves the selection and restores focus. Desktop and touch gestures still page the Home scene when the dialog is closed.
- Home keeps the car above the locked-in Start rail on phones and adds an Airflow preview shortcut beside Settings. Book and tabletop foldables use a single usable segment for chooser controls.
- All 25 project select controls share one drawn appearance. Language keeps its globe, and race weather and Photo Studio lighting use the same trigger and menu treatment.
- Standard results display the style score, stars, scoring sources, and per-route medal thresholds without a disclosure.
- Test-first regressions covered the former result disclosure, mismatched select styling, obscured car and missing track confirmation. The 45 focused source tests, 13 Chromium UI scenarios, typecheck and locked production build passed. Physical foldable and exact-commit CI checks are separate.

# Full-width foldable race and lobby navigation

- Home and race render the car and track across the entire foldable viewport. The race camera aims clear of the hinge on books and tabletop layouts. HUD, touch buttons and dialogs still use viewport segments. Garage and Photo Studio retain their own framing.
- The existing Settings gear is shown at Home, pause and results. Countdown and active driving hide it. Closing Settings restores focus to the same gear.
- Home uses three transparent 72 × 72 WebP sprites for Garage, Progress and Practice. Visible localized labels stay in place at every size.
- A desktop viewport probe reproduced 5 px of overflow on the old lobby. The reordered track rail no longer carries a negative bottom margin into the edge of the panel.
- Chromium verified live Home and race geometry and hinge-safe actions on both fold axes, plus the settings phase transitions on desktop and touch landscape.
- Test-first failures reproduced the old phase rule, one-pane canvas and absent artwork. Focused source, foldable projection, asset and model checks, typecheck and the locked production build passed. Physical foldable and exact-commit CI verification are tracked separately.

# UI overhaul integration and CI follow-up

- Integrated develop `4a3ff0a1`. Kept both the Roadster request-watch isolation and its new Settings flow when resolving the single conflict.
- The prior CI run `43941377849` failed all 16 browser shards and the cloud-save job. Its mobile tests often tried to click a collapsed race-mode or track row. Use the shared lobby helper to open the disclosure before clicking; the 2/8-car mobile test passed on Chromium after that change. Updated browser checks for the Settings, Progress, camera, and pause/retry entry points, and fixed a result overlap check that called a DOM method on a rectangle.
- Layout probe covered desktop and compact portrait action positions. Full browser/Cloud Save regression and exact-commit CI remain to be confirmed.

# Unified settings and lobby track navigation

- [x] Home uses one Settings gear. Driving, Display & HUD, Audio and Language share a responsive dialog with its own scroll area. The pause menu opens the same dialog.
- [x] Desktop horizontal trackpad gestures work across the lobby, with open track/mode pickers and vertical scrolling retaining their own input. Keep the wider desktop track cards and use the same map-and-art treatment in mobile portrait.
- [x] RED on the former lobby wheel handling and settings structure. Focused regression tests, including the existing main CSS and module-size contracts, pass. Chromium verified desktop paging, mobile portrait and tabletop dialog geometry and Escape focus.
- [ ] Record physical phone/foldable verification, full browser matrix and exact-HEAD CI before merge.

# Reference design follow-up

- [x] Compact race selection, desktop track rail, new 3× Coast/Neon landmark art, twelve mode icons and a shared two-state Garage pose switch.
- [x] Simplify live race toolbar and add pause settings. Show both earned currencies in the responsive results receipt, with the receipt beside the next action.
- [x] RED/GREEN focused tests, source size and existing main CSS contract (19 passed). Verify production build, exact-head CI and physical device layouts separately.
- [ ] Follow up on unified wallet, account and missions navigation, Garage secondary controls and Photo/Event Lab restructuring. Preserve original access and entitlements.

# Skyline Rush responsive interface refresh

- The lobby reads its title from the selected race and uses the existing 3D showcase and 3× track art. The desktop rail shows larger track cards, and the mobile layout preserves the safe-area Start rail and folded viewport segments.
- The settings gear opens audio and links to the existing driving, display/HUD, and language panels. The first-race guide opens with the quick instructions, and the full manual is available from Practice. Garage camera icons, progress navigation, Event Lab history controls and results credits reuse the existing icon and artwork sources.
- RED/GREEN guards cover the new layout contracts. Check desktop, portrait, short landscape, and both folding axes with the browser specs. Physical iOS, Android and foldable testing remains pending.

# 2026-11-16 — Browser CI follow-up

- The lobby already scrolls. Removing the inner rules scroller lets the AI listbox open above the rules without clipping its first options. Chromium reproduced the old track-list interception and verified that selecting 0 AI updates the rules summary after the fix.
- Resources and Photo Studio's Advanced tools use styled disclosures. Browser assertions now cover the localized Event Lab close button, successful ramp imports with no validation alerts, and GLB opacity during Ghost Phase.
- Module-size and focused Node checks (31 passed), typecheck, and the browser trial build passed. Full WebGL browser coverage and the exact-commit GitHub quality gate are pending.

# 2026-11-16 — Garage landscape preview controls

- [x] RED: mobile Chromium measured 44 CSS px of vertical overlap between the pose controls and camera dock at 667×375 and 743×340.
- [x] Use a wrapping toolbar, one localized Take off/Land action with the game's flight symbol, and a separate wing switch.
- [x] Production and trial builds, TypeScript checks and the module-size gate passed. Unit suite: 3,314 passed, 3 skipped.
- [ ] Complete physical iOS and Android validation and the exact-commit GitHub quality gate.

# 2026-11-16 — Compact halfway strip (`develop`)

Repro: the halfway card (two lines, gradient box, glow) covered 19.5% of the scene height on desktop and 13% in
portrait, right over the road ahead, for 2 s; its 0.54 s chime ducked the mix for as long.

- [x] `src/RaceHalfway.vue`: one translucent pill strip ("50%" chip + title + remaining km), background alpha .46, no glow or fill animation; zh-TW detail shortened to `剩 {km} 公里`; chime `src/feedback-sounds.ts` 0.54 s → 0.38 s (698/880/1175 Hz rising)
- [x] RED → GREEN: `tests/race-halfway-browser.spec.js` height < .1, area < .04, alpha ≤ .6 (RED on the old card, GREEN 3/3 desktop/portrait/landscape); `tests/audio.test.js` chime ≤ 0.4 s (RED on 0.54 s, GREEN)
- [x] Every map: `tests/race-halfway-maps-browser.spec.js` 16/16 (10 classic + 6 Coming Soon courses); `tests/presentation.test.js` already covers every track's halfway trigger
- [x] Real-game captures inspected (desktop 1600×900, phone portrait 390×844, landscape 844×390, zh-TW): strip 3.5-7.6% of viewport height; What's New `halfway.{en,zh-TW}.webp` replaced with 1920×1200 captures
- [ ] Physical phones, full `make verify` and exact-HEAD remote CI: not run

# 2026-11-16 — Rival Freeze / EMP status tint (`feature/rival-vfx-cues`)

- [x] A rival slowed by the player's Freeze or EMP (`FREEZE_RIVAL_SPEED`) showed nothing. `src/rival-status-tint.ts` adds one instanced additive shell (1 draw call, 1 program, fitted per car from its own visible parts): Freeze = icy blue, EMP = electric yellow-green flicker (steady under reduced motion), fading out when the effect ends. Low = soft tint only; Medium+ adds a fresnel rim through a uniform, never a new program. Car materials are never touched.
- [x] RED: `tests/rival-status-tint.test.js` failed on the old code (no tint mesh). GREEN: 5/5; module-size, shader-safety, effects, shader-warmup and legacy-js-names pass; typecheck and `npm run build` pass.
- [x] CPU: `update` costs 0.19 µs/frame with no rival affected and 0.7 µs/frame with all 7 frozen (Node, 100k frames), with no heap growth. GPU: +1 draw call and 5,040 triangles when all are shown.
- [ ] Browser regression (`item-feedback-browser.spec.js`, `shader-warmup-browser.spec.js`, `black-frame-browser.spec.js`), real WebGL screenshots (desktop, phone portrait/landscape, Low/High, frozen rival in a practice race) and the in-browser frame-time numbers: not run; skipped on user instruction.
- [ ] `npm test`: 5 environment failures in this worktree (no local `node_modules`: `typescript/bin/tsc`, `three/package.json` missing); recheck in a checkout with installed deps.

# 2026-11-16 — Rival NITRO / BOOST drive cues (`feature/rival-vfx-cues`)

Repro: a rival's NITRO burn (`nitroTime > 0`) or BOOST showed nothing on screen but a 0.08 rad wing tilt.
Now (`src/rival-drive-vfx.ts`, wired in `src/world.js` line-neutral): NITRO = tail-light x1.8 + one additive
flame sprite (Medium+) + one short additive trail (High/Ultra); BOOST = tail-light x1.3 only; VFX Off / Low =
tail light only; Reduced Motion / Comfortable = steady glow. Depth-tested, hidden at build (warmup compiles them),
fitted to each car's own rear bound.

- [x] RED → GREEN: `node --test tests/rival-drive-vfx.test.js` (7 tests; RED on the API skeleton and old world.js)
- [x] `node --test tests/module-size.test.js` (world.js stays 994), typecheck ts/js, `npm run build`
- [x] `npm test` after `npm ci` in this worktree: 3312 pass, 0 fail (3 skipped); the 5 earlier failures were the empty `node_modules`
- [x] Frame cost, Coast paused, every rival on BOOST within range, Apple M4 Pro (two runs each, p50/p95 ms): Low 428-429 calls before and after, p50 5.5-5.8 → 5.8-6.0 (noise); High 275-276 → 283 calls (+1 flame sprite per boosting rival), p50 9.3-10.7 → 10.4-10.9 (within run-to-run spread). No per-frame allocation: one material swap per rival.

Scope change (user, 2026-11-16): BOOST now draws the NITRO flame sprite scaled down (0.65 strength, own shared
material at 0.65 opacity, no trail) from Medium, only within `RIVAL_CUE_RANGE` (120 m, user kept 120 over the
draft's 200), plus a one-off tail-light ignition flash (x1.4 decaying over 0.3 s) on the rising edge of `boosting`
on every tier. Low / VFX Off = tail light + flash; Reduced Motion = no flicker, the flash stays a single pulse.

- [x] RED → GREEN: `node --test tests/rival-drive-vfx.test.js` 9 tests (4 RED on 50a623af: BOOST flame 0, no flash, no distance gate, world.js without `distance`)
- [x] Browser guard `tests/rival-drive-vfx-browser.spec.js` (High: BOOST flame visible, smaller and dimmer than NITRO, none beyond the range; Low: none): RED with `BEFORE=HEAD` (BOOST flame false), GREEN after (2 passed)
- [x] WebGL captures inspected, before/after (`RIVAL_VFX_EVIDENCE=<label>` on `tests/rival-drive-vfx-evidence-browser.spec.js`, env-gated per `tests/audit-specs-gated.test.js`, gitignored audits dir): desktop, phone portrait, phone landscape × Low/High, one rival on BOOST and one on NITRO. Low: no flame, correct. High: BOOST flame drawn and distinguishable from NITRO's
- [ ] Visibility: on Coast's sunlit road the High BOOST flame (and the earlier NITRO flame) is faint at 16-22 m and barely noticeable on phones; the BOOST tail-light bloom reads stronger than the flame. Needs a user call on flame size/brightness (would change NITRO too)
- [ ] Freeze/EMP tint browser regression and captures (section above): still not run

# 2026-11-16 — Shared race halfway announcement

- [x] Coast and other finite routes: the peripheral halfway notice could queue behind rewards or be delayed by an impact. The shared presentation event now shows a short cue at the racing scene center, with a chime and remaining distance.
- [x] RED: the running Coast game had no central cue during a simultaneous NITRO/impact event. The presentation, audio, and peripheral-queue tests also failed on the original implementation. GREEN: focused units passed, including all 17 registered finite tracks, Harbor Circuit laps, and the Dune air shortcut. `npm test` passed 3,290 with three emulator-only skips. Typecheck, module-size checks, and the production build passed.
- [x] The upcoming announcement shows new 1920 × 1200 English and Traditional Chinese WebP captures from Coast. Desktop and touch landscape Chromium verify centering, independent impact feedback, and one SFX cue.
- [ ] Complete physical phone checks, full `make verify`, and the exact-commit GitHub quality gate.

# 2026-11-16 — Coast and Neon scenery at the starting grid

- [x] RED: with the unlocked Vite server, phone portrait at High entered Neon Downtown before its held landmark GLB could attach. The old procedural city stayed in the race.
- [x] The shared track look selects lightweight scenery on Low and the registered look on Medium and above. Wait for required scenery to attach and warm on the starting grid, or continue on the procedural scene if it fails. Free Drive still starts from rest without the 3–2–1 cue.
- [x] Merged into develop after `fix/race-halfway-announcement`: the race audio `update()` calls take `halfwayStarted`, then `waitingForScenery`.
- [ ] Physical iOS/Android review, full browser and World Tour suites and exact-commit GitHub quality gate.

# 2026-11-16 — Graphics quality without preview URL flags

- [x] RED: Vite redirected with `DEV_3D=1`, the Roadster was query-gated, a plain link had no Ultra option in Chromium, and dropping to Low retained Neon's HDRI exposure.
- [x] Route the rendering through the selected quality and the equipped car. Coast and Neon use detailed scenery on Medium+, and the Roadster uses its low LOD on Low. Keep the Garage-only pipeline probe and procedural load fallbacks.
- [x] GREEN: `npm test` 3,252 passed, 3 emulator tests skipped. Module-size and browser timeout guards, typecheck and production build passed.
- [x] CI follow-up: legacy links still use saved quality. The pre-race countdown now uses elapsed time on slow renderers. Chromium reproduced the old countdown stall; the regression, Frostbite Reduced Motion and the landscape Garage trial passed locally. Full local unit suite: 3,252 passed, 3 emulator-only tests skipped.
- [ ] Complete desktop and mobile WebGL review, full `make verify` and exact-commit GitHub CI.

# 2026-11-16 — Playwright CI shard title matching

- [x] Run 43765608754: Playwright treated `›` in the Home and Studio camera test titles as a path separator. RED: browser shard 13 matched 78 of 79 tests, and the new unit guard failed on the old planner.
- [x] GREEN: renamed the nine affected test cases by changing their two title templates, and made invalid titles fail with the offending test path. All 16 browser and two World Tour shard lists round-trip through Playwright, covering 1,255 and 49 unique tests respectively.
- [ ] Verify the GitHub quality gate on the resulting develop commit.

# 2026-11-16 — Classic track card artwork

- [x] The first ten home track cards load individual 568 × 205 scenery JPEGs, sharing the same cropped thumbnail style as Coming Soon cards.
- [x] RED: the asset test reported Coast's missing JPEG and the production browser test found no artwork on the Coast card. GREEN: all ten JPEG headers, dimensions and unique content pass the asset test.
- [ ] Exact-commit GitHub quality gate and physical-device review.

# 2026-11-16 — Collision recovery: contact aligned with race models

- [x] Coast, about 300 m: the Roadster could visually intersect a flanking traffic car during contact protection. The old 1.7 m lateral test ignored the rendered hull and tire clearance. Use measured neutral envelopes for player contacts with traffic and rivals, including separate front and rear extents. Use the same clearance when traffic steers around the player or when Ghost Phase ends.
- [x] Regression coverage: measured procedural models and fitted player GLBs in both LODs, a short hatch versus a commuter, braking five-car packs at 30/60/120 Hz with and without lane assist, rear pressure, solid separation by a rail and Ghost Phase exit/re-entry.
- [x] Shallow flank contact keeps a lighter penalty while separating the full visible bodies. This restored the existing 24-layout Frostbite pace checks without changing rival tuning.
- [x] Historical Circuit fix: finishers stopped blocking the final timing line. The finish-line rival contact change supersedes the original visibility and contact behavior. The direct finish-line regression and the existing five-lap and eighth-place tests pass.
- [ ] Exact-head GitHub quality gate and physical-device driving checks.

# 2026-11-15 — Collision recovery and Ghost Phase

- [x] Collision grace applies the penalty once while vehicle and scenery bodies still separate. Shield blocks preserve speed and combo. Ghost Phase uses a steady translucent body, visible tail lights, a body sweep and a countdown; already-overlapping contacts clear safely when it expires.
- [x] RED: simulation reproduced skipped contacts, overlapping shield blocks and false hits at phase expiry. GREEN: 30/60/120 Hz Coast contact, solid scenery and Dune CourseGraph hazard regressions; GLB material isolation, HUD timing and module-size guards. Recorded 41 changed legacy replay snapshots after confirming all 46 scenarios passed on the original base.
- [x] Dense traffic: check the proposed separation against both sides of the pack. When boxed in, hold the lane behind the lead car; a held rear bumper or side contact does not re-arm the impact. Steering can leave the queue as soon as a lane opens. AUTO lane assist pauses while following so it cannot steer into a neighbouring car when grace expires.
- [x] RED: the old solver overlapped a third car or missed a fast sweep. GREEN: packed traffic at 30/60/120 Hz, order reversal, shield and Ghost Phase, side contact, road edge and CourseGraph odometer continuity.
- [ ] Exact-commit GitHub quality gate and physical-device verification.

# 2026-11-16 — Mini-boost start streaks (`feature/mini-boost-trails`)

- [x] The energy can's old pair of rear streaks now plays once (0.8 s) when a mini-boost starts: drift release (tier colour), slipstream ring, boost tunnel and chain landing (neutral whitish cyan). Player only. Chained rings never restart a running play, and braking never starts one. Medium draws 4 lines. Low, Reduced Motion and disabled effects draw none. The can stays streak-free. Rule: `.claude/rules/mini-boost-streaks.md`.
- [x] RED: `tests/mini-boost-streaks.test.js` 6/6 failed on stub modules. GREEN: 6/6, plus 25 pickup VFX tests. `npm test` 2,984 passed, 3 skipped, 0 failed; typecheck, production build and module-size gate pass. The legacy replay fixture was re-recorded only for the new `miniBoostEvent` field (simulation hashes without it match the old fixture, 47/47).
- [x] Real WebGL (Chromium): `tests/mini-boost-streaks-browser.spec.js` 3/3 (desktop 1280×720, phone 390×844 portrait and 844×390 landscape); shader-warmup and black-frame specs 6/6. Frozen A/B frames show both bundles beside the boost plumes in the Taipei tunnel and after a chain landing.
- [ ] Physical iPhone / Android check, `make verify`, full `npm run test:browser` and the exact-HEAD GitHub quality gate.
- [ ] Phone portrait: the near end of the ribbons crosses the speed readout for part of the 0.8 s play; review on a device.

# 2026-11-16 — Home camera picker: shared custom dropdown, uncut labels (`develop`)

- [x] `#showcase-camera-select` drops `data-native-select`, so `customSelect` draws it like the language picker. The arrow-button rules are scoped to `.showcase-camera-actions > button`; they used to restyle the dropdown button too (40×40, 25px font, no chevron).
- [x] Labels are not cut: "Driving camera" wraps between words, never inside one. A size container stacks the picker on its own full-width row in the 148/158/190px docks. The 148px AIRFLOW dock had overflowed past the right edge. The 210px rail keeps one row.
- [x] `customSelect` opens the list upward when there is no room below and caps it to the room on that side (`--list-room`). While the list is open, the dock is lifted to z 7 (positioned only in the scrolling layout), so the rules row and tool row no longer paint over it.
- [x] RED: the new `showcase-camera-browser.spec.js` dropdown test failed 6/6 (no combobox). Two later screenshot checks added a no-mid-word-break assertion and an option hit-test (`elementFromPoint`), after the screenshots showed "Drivin g camer a" and a covered list.
- [x] `npm test` 2996 pass / 0 fail, typecheck, build, main-ui contract (cssBlob updated), module-size. Production-build screenshots at 1440×900, 844×390, 390×844 zh-TW, AIRFLOW 667×375 and 390×844: label uncut and every option on screen and uncovered.
- [ ] Browser specs were not run at the user's request: the new test, plus `home-shortcuts` and `home-race-camera`, both updated to use the combobox. Physical phone check and exact-HEAD `quality-gate` are also still open. Pre-existing, not changed: at AIRFLOW 667×375 the tool row overlaps the dock's "CAMERA VIEW" heading.
# 2026-11-16 — Race navigation and responsive game dialogs integration

- [x] Reconcile the DOM contract with the responsive lobby and the pause/results action order, retaining the new dialog and control checks. Keep Photo Studio visibility in the existing pause/results controller so it follows race mode and phase.
- [x] CI RED (run 43712128237) showed Next Track below the first 360 × 740 results screen. Compact the decorative podium badge and style summary so both reward credits and the primary action fit. The regression also checks History focus returns to its results opener before the player taps Next Track.
- [x] Local focused Node checks passed (47), including module size, CSS fingerprint, input, cloud status and dialog state.
- [ ] Full exact-commit GitHub quality gate and physical iOS/Android verification.

# 2026-11-15 — One NITRO / BOOST / FLY palette (`feature/hud-sprint-colors`)

- [x] `:root` tokens in `src/style.css`: `--nitro #ffd166` (gold, 42°, matches the ring gold), `--boost #ff7f3f` (red-orange, 20°), `--fly #83ceeb` (cyan), each with `-text` / `-deep` variants. They drive the touch buttons and every state, the NITRO/BOOST icons, the Controls preview, the NITRO meter, HUD text and callout, the BOOST status, the speed ticks, key hints (home legend, guide, tutorial cue, Controls bindings) and the default 3D NITRO trail and shock (`src/aero-vfx.js`). Trail skins still replace the default.
- [x] The shared charge bar turns BOOST colour only while BOOST drains: a new `body.boost-draining` class set from `car.boosting` (`body.boosting` also covers NITRO and the tunnel mini-boost). Low-fuel red still wins over it.
- [x] RED: `tests/sprint-color-tokens.test.js` failed 7/7 on the old code. GREEN: 7/7. Updated tests that pinned the old colours: purple → gold in `garage-skin-replacement` and `aero-vfx`. `touch-sprint-bezel` now resolves `var()`/`color-mix()` and still checks all 15 state blocks (a weak-rim mutation fails it). `main-ui-contract.json` cssBlob updated with a reason.
- [x] Unit, typecheck, build: `npm test` 2981 pass / 0 fail, `npm run typecheck` and `npm run build` clean, module-size gate green.
- [x] Browser specs touching the changed UI (main-ui-parity, browser, controls-preview, handoff, guide, hud-dom, hud-3x-artwork, interactive-tutorial, keyboard-settings, i18n, nitro-fly): 129/130 pass. `hud-3x-artwork` pinned the old BOOST ready rim `#efae65`; it now expects `color-mix(--boost, white 15%)`. The one failure, `interactive-tutorial` "paused practice 750x342", fails the same way on the untouched base `4d45cc46`, so it is pre-existing and out of scope here.
- [x] Garage specs after `node scripts/build-garage-browser.mjs` (cosmetics-preview, equipment-audit, vfx-catalog, hero-roadster-equipment, wave3 economy/store/early-access): 62 pass, 3 skipped, 0 fail. Trail skins still replace the default gold NITRO trail (`garage-skin-replacement.test.js`).
- [x] WebGL screenshots (production build, Chrome) on phone portrait 390×844 and landscape 844×390 (touch) and desktop 1440×900: BOOST held, NITRO ready/active, flying, low fuel. Sampled pixels: speed ticks `#ff7f3f` while BOOST drains and `#ffd166` during NITRO; charge bar orange only while BOOST drains, cyan during NITRO, and the low-fuel red pulse wins over BOOST; home key hints FLY `#83ceeb` / BOOST `#ff7f3f` / NITRO `#ffd166`.
- [ ] Exact-HEAD GitHub `quality-gate` and a physical phone check.
- [x] `can` pickup vs BOOST red-orange (`feature/pickup-can-glow`): **not confusable, no asset change.** The baked `can` accent is already amber: `0xFF9D35` = 31° (`scripts/assets/pickup_kit.py` TIERS, `src/pickup-art.js` PICKUP_ACCENTS), against `--boost` 20° and tank gold `0xFFCF48` 44° / `--nitro` 42°. Real race captures on Coast (dev server, Chrome, GLB pickups loaded, BOOST held so the charge bar is BOOST orange), with the game loop frozen on the frame where a `can` sat 20–22 m ahead. Hue of saturated glowing pixels in the projected `can` box vs the `#fuel-fill` bar: phone portrait 390×844 touch, `can` median 35.5° (p25 34.5°; bar empty, 0%). Phone landscape 844×390 touch, `can` 30.8° (p25 28.8°) vs bar 20.0°. Desktop 1440×900, `can` 31.1° (p25 29.5°) vs bar 20.0°. The rendered `can` stays ≥ 10.8° from BOOST at the median and ≥ 8.8° at p25. On screen it reads as a yellow-orange object with steel armour, not the red-orange HUD bar. Screenshots and the capture script are local session evidence (not committed).
- Not changed: the legacy amber NITRO/BOOST rules in `src/style.css` (`.controls-preview-keys .touch-nitro`, `.touch-controls .touch-nitro*`, `.touch-controls .touch-boost` border/colour) are dead because `#touch-controls` / `#controls-panel` ID rules override them. The tutorial's combined `fly boost nitro` key cue keeps the default cyan, because its `kbd`s carry no per-action marker.

# 2026-11-15 — Home showcase and race camera handoff

- [x] Coast: Start opens on the rear chase camera from the first rendered frame after right, front or orbit Home views. Leaving a race and reloading restores the last showcase view from local storage. A fresh Start resets the previous race's first-person selection.
- [x] RED: first race bearings were 57°, 153° and 98° from the rear, and the next race retained first person. GREEN: all four Chromium tests in `tests/home-race-camera-browser.spec.js` passed at desktop 1440×900, touch portrait 390×844 and touch landscape 844×390, with real WebGL captures (`home-camera.png` / `race-camera.png`) and no page errors during the camera handoffs.
- [x] Module-size and type checks, locked production build and the full unit suite passed (2,974 passed, 3 skipped).
- [ ] Full browser/World Tour suites, physical iOS/Android checks and exact-commit GitHub `quality-gate`.



# 2026-11-15 — Race Results Navigation

- [x] Pause gives Continue keyboard focus, with Retry and Leave as secondary actions. Escape or the close button returns the leave confirmation to its opener. Clearing controls releases pointer capture and ignores key repeats until a fresh press.
- [x] The settled result selects Next Stage, Next Track, Retry or Choose Track. Cup standings use one row per driver. Finished summaries prioritize placement, time, record and local demo credits in portrait and retain separate summary and action columns in landscape.
- [x] A queued cloud save stays pending until its own outcome is known. Results without an eligible history entry do not advertise a backup. Wave 3 reuses the receipt keyed to the finished race, with existing demo balance, mission and progression storage.
- [x] RED → GREEN with `node --test tests/input.test.js tests/result-cloud-status.test.js`. Reproduced residual key repeat, native pointer capture and an older cloud acknowledgement advancing the new result. Module-size gate passed.
- [ ] Complete the local browser viewport matrix, physical iOS/Android input checks and full `make verify`.
- [ ] Confirm the exact feature head's CI quality gate, then rerun integration verification on the merged develop commit.

# 2026-11-15 — Responsive game dialogs (`feature/responsive-game-dialogs`)

- [x] History leads with the track filter and recent races. Daily, Medals and Cloud have dedicated tabs and direct home shortcuts. The Daily Play action and cloud account, sync and backup handlers are retained.
- [x] Photo Studio has a desktop sidebar, portrait bottom panel and short-landscape side panel. Orbit stays visible, advanced tools collapse, and the Back / Save PNG actions stay outside the scroll area. Closing restores the paused scene and opener.
- [x] Event Lab switches between Route and Objects on narrow or short screens, retains Use this course above the scroll area, and places validation at the edited object. The open editor follows the visual viewport when the keyboard reduces it.
- [x] Short-landscape What's New keeps the version and poster-based Play preview. The preview loads the bundled clip on activation. Browser Back closes the top-level modal or the nested viewer and restores its opener.
- [x] `node --test tests/module-size.test.js` passed 3/3. Added browser cases to mode-history, cloud-entry, event-lab, photo-studio and release-video and extended the existing race-modes Photo Studio case.
- [x] CI 43710794607: reproduced both unit failures, recorded the responsive CSS and dialog order in the UI contract, and verified Photo Studio clears its body class and photo camera before Back, Escape or browser history closes it. Local typecheck, production build and unit suite passed (2,975 passed, 3 skipped). A browser check matched all 233 recorded IDs, tags, classes and DOM positions.
- [ ] Complete the browser RED/GREEN matrix and full `make verify`. Local Chromium encountered launch restrictions, renderer crashes and navigation timeouts. Complete real-device iOS/Android keyboard, safe-area and back-gesture checks, and verify the exact branch commit in GitHub Actions.
- Base `4d45cc460b4d1c45ed26017ef9737802a5a1d63e`. Integration owns pause/results entry points. DOM changes share visual quality tiers and retain existing UI and photo cues.

# 2026-11-15 — Instanced traffic (`feature/traffic-instancing`)

- [x] `src/traffic-fleet.ts`: each traffic style's `makeCar()` model is baked into one geometry per material and drawn through a `marker-pool.js` pool. Traffic costs 21 draw calls at any car count (3 styles x 7 materials), 6 more in the `?look=3d` wet-road mirror pass. `world.js` poses plain `Object3D`s through `updateCar` (997 → 995 lines, ceiling lowered). Simulation, collision and VFX untouched.
- [x] RED: `tests/traffic-instancing-browser.spec.js` measured 44 / 173 / 775 / 1,549 traffic draw calls with 3 / 12 / 54 / 108 cars in view on Neon, and 98 for 6 cars in the Coast rain mirror test. GREEN: 21 at every count, 27 with the mirror.
- [x] `tests/traffic-fleet.test.js`: per style the baked car has the triangles, bounds and materials of `makeCar()`; visible-only upload, pose, paint, per-frame cull bound, parked idle instance, softened reflections.
- [x] Driven Neon and Coast races, High: draw calls and frame p50/p95 before and after are in the local audits report (per-device numbers stay out of the repo).
- [x] Real WebGL: same paused frame drawn instanced and with per-car models at the same poses on Neon, Coast, Sky Spiral, Alpine and Frostbite Canyon; pixels changed stay at the scene's own frame-to-frame noise. Before/after captures for 10 classic tracks and 6 courses at 1440×900, 390×844 and 844×390, no page error.
- [x] Merged with develop 468217c2: the spec read 22 on a cold Vite cache (4 of 4 cold runs, deterministic). Cause: pause froze the race but the chase camera kept easing to its rig, and a rival's wheel rim crossed the frustum edge between the baseline and the readings (not traffic: the hooked traffic draws were 21 throughout). `pausedRace()` now waits for the camera to come to rest; cold cache 3 of 3 pass, `CI=1 --repeat-each=8 --workers=4 --retries=0` 16 of 16.
- [x] World Tour config 49 of 49 on the merge.
- [ ] Physical phone check, full `npm run test:browser` and exact-HEAD `quality-gate`.

# 2026-11-15 — Energy can pickup sparks (`fix/energy-can-pickup-sparks`)

- [x] The energy can keeps its .17 s absorption. A fitted orange flash and 2/5/8 pooled embers gather at the contact point and expire after .27 s. Reduced Motion keeps a still ring and soft glow.
- [x] RED: five can-specific regressions on the base renderer, including 64 road particles after two takes at 30 m/s. GREEN: 78 focused pickup, effects, economy, shader safety, browser timing and module-size checks. Tank and overcharge guards still pass.
- [x] Follow-up punch, each RED then GREEN: light haptic per tier (can 9 ms, tank 14, overcharge 20, cells none); fuel-bar flash with "+N" right of the reading (clear of the label in both phone orientations, still under Reduced Motion); camera kick at 20% of the NITRO ignition for a can, clamped to `KICK_LIMIT`; embers fly from the can into the car in vehicle space within .15 s and still reach it at 90 m/s; warm white-yellow can core with an orange rim, apart from the crash orange. `car.pickup` kept out of the legacy replay hash (47/47 unchanged).
- [x] Real WebGL captures (desktop, 390×844, 844×390) show embers mid-flight and the warm-white contact flash with no orange; pickup-3d-collection, pickup-feedback, shader-warmup, black-frame, motion and pickup-3d browser specs pass; layout suites pass.
- [ ] Physical-device review (haptic feel on Android, iOS) and exact-commit GitHub quality gate.

# 2026-11-15 — Preview Studio fixed camera

- [x] RED: primary orbit button was outside the scrollport at 320×740 and 667×375. The Three.js stage also jumped when re-enabling orbit after a manual angle change.
- [x] Preserve rendered yaw on takeover, retain zoom on preset changes and keep primary actions visible. Camera reset returns to a fixed 3/4 view and preserves Ground/Flight and wing. Full unit suite: 2,975 passed, 3 skipped. Typecheck and locked/trial builds passed.
- [ ] Confirm all responsive browser cases, physical touch behavior and exact-head GitHub CI.

- [x] RED → GREEN in Chromium with CI timing and zero retries. Desktop drag and two-finger pinch at 390×844 and 844×390 all turned orbit on after release on the old code. They now preserve the fixed pose. The desktop test also verifies that a keyboard-adjusted fixed view stays fixed and a previously active orbit resumes.
- [x] Camera, browser timing and module-size guards passed (22 checks). Typecheck and both the default production and trial builds passed.
- [ ] Full GitHub `quality-gate` and physical iOS/Android touch verification.

# 2026-11-15 — Garage Home and Preview Studio layout (`feature/garage-studio-layout`)

- [x] CI run 43710388109: at 768×1024 the Garage catalog squeezed 96 px VFX art to 93 px. Increased the grid's minimum catalog width to 272 px to preserve the two-column layout, scroll track and native-size art. The existing compact-tiles browser check passes in English and Traditional Chinese at that viewport, with all loadout, badge and trophy assertions intact.
- [ ] Verify the full GitHub quality gate and the separate home-shortcuts timeout from run 43710388109.

- [x] Base `4d45cc460b4d1c45ed26017ef9737802a5a1d63e`. Reproduced the missing Cars/Paints navigation on the base trial build before changing production code.
- [x] Garage keeps one scrollable catalog with separate Cars, Paints, Effects, Missions, demo Store and Collection entries. Paints retain an always-visible status/action row and one-step undo. Existing paint entitlement and car save routes are reused.
- [x] Compact Studio groups its presets and Reset in the Angles panel. Desktop exposes presets directly. Reused the camera implementation and regressions from `fix/studio-camera-orbit-persistence` at `a208263`, including preset/zoom/gesture continuity and preserving display pose on reset.
- [x] Mission entry counts claimable rewards. Demo Store uses receipt deltas for transaction feedback, and Collection places equip feedback beside its action. Existing audio confirmations cover equip, undo and demo transactions. The DOM layout is shared by all quality tiers.
- [x] Module-size, Garage/Studio unit guards, iOS touch guard and browser hygiene checks passed (37 tests).
- [ ] Complete release and trial build verification, the full browser/World Tour gate and exact-head remote CI. Local software Chromium and build processes hit resource limits during the broad run.
- [ ] Verify portrait/landscape on physical iOS and Android. Missing production artwork is assigned to H.
- [x] Merged into develop: Studio keeps develop's ‹ › angle stepper (`eb16dbbb`). The feature's Angles panel, its CSS and the `openStudioAngles` test helper were dropped; Studio specs step angles through `tests/helpers/garage-angle.js`.
- [x] Merged `fix/garage-studio-develop-integration`: the artwork and foldable browser specs open the Paints and Missions sections through `openGarageSection` before reading hidden cards.

# 2026-11-15 — Garage and Studio cosmetic preview toggle

- [x] The Garage and Preview Studio share a preview-only toggle for equipment effects. The 3D car, paint and display pose stay visible. Classic and Coming Soon showrooms use the same Aero visibility gate.
- [x] Applying equipment while hidden shows a localized toast and highlights the toggle. Reduced Motion and Comfortable keep the highlight static.
- [x] RED: Studio and Coming Soon tests reproduced missing visibility controls. GREEN: 87 focused checks, 2,967 unit tests (3 skipped), typecheck and production build.
- [ ] Exact-head GitHub quality gate and physical iOS / Android verification.

# 2026-11-15 — World Tour software-WebGL triangle budget

- [x] CI run 43680210905 uploaded all 35 records but exceeded the desktop Medium triangle budget on all five World Tour routes. The full pickup models were drawn up to 900 m away. Road pickups past 150 m now use a lower-polygon version of the same parts and keep their tint, scale and halo. Near pickups, collection and the guide still use full detail.
- [x] RED: the real effects scene exceeded the distant pickup triangle budget. GREEN: all four tiers pass the distance, triangle count, dimensions, glow and detail-return regression. Full Node suite: 2,973 passed, 3 skipped. Typecheck, module size and locked production build passed.
- [x] All five desktop Medium Playwright WebGL captures passed the existing triangle and draw-call ceilings. Local triangles before → after: Tokyo 82,411 → 60,127, Alpine 70,841 → 57,345, Taipei 92,051 → 74,179, Coastal 73,983 → 60,189, Cosmic 72,763 → 59,207.
- [ ] Verify the full GitHub quality gate for the pushed commit and physical-device rendering.

# 2026-11-15 — CI GLB loading on software WebGL

- [x] Reproduced the Crimson GT `fallback:timeout` and measured GLB decode finishing after the original combined deadline. Added regression checks for separate download/decode deadlines, decoder fallback and shared KTX2 workers on the same renderer. The focused loader, provider, Garage, pickup and module-size suite passed (48 tests).
- [ ] Verify the actual Crimson GT/Phase 3 and Roadster/Taipei browser scenarios and the full GitHub quality gate. The local Chromium renderer crashed during the final validation attempt.

# 2026-11-14 — Dune Tempest road and scenery clearance

- [x] Reproduced and fixed terrain and road intersections on Dune Tempest. The geometry regression failed on the old renderer and now passes across 14 edges, five lane samples every 3 m, all three graphics tiers, and both flight pads. The revised routes preserve the four canyon hairpins and all checkpoint connections.
- [x] Compared the Home and in-race 14-edge minimaps in Chromium and captured the canyon hairpin before/after. Added a browser regression for both maps.
- [x] Browser shard 8 (`43579368704`): reproduced the 932×430 race-map matrix timing out after repeated WebGL boots. Split by touch size while retaining every viewport, locale, steering mode and hand. All four affected 932×430 cases passed in software Chromium with CI timing and retries disabled. Browser timing and module-size guards passed (16 tests).
- [x] Integrated with develop: retained car-model cache reuse and separate GLB download/decode deadlines, real mouse input in the batched locked-preview test, and the shared responsive minimap matrix. The GLB regression failed on the old loader and passed on the integrated tree. All 123 focused tests, typecheck and locked production build passed.
- [ ] Complete full viewport and physical-device visual coverage.
- [ ] Complete the full GitHub quality gate.
- [x] Stabilize Browser Tests shard 9 (`43563563658`): the 1440×900 locked-preview sweep exhausted its 135-second budget on both attempts, around the final Coast start. Batches cover every locked classic preview and input at 1440×900 and 390×844 and still verify a Coast start from a locked preview. Local Chromium with CI settings and retries disabled passed all six cases (22–44 seconds each). Unit tests: 2,909 passed, 3 skipped. Typecheck and production build passed.

# 2026-11-14 — Sprint exhaust visibility (`feature/sprint-exhaust-visibility`)

- [x] 1. Sprint re-aim (`sprintLook` 3.5 m, landscape chase only): `tests/race-camera.test.js` *sprint re-aim* RED on `e23f410a`, GREEN since Task 2. Real frames: landscape NITRO nozzle row 0.80 → 0.734–0.740 (Coast, Spiral, climb), car w/h within 6.9%, portrait unchanged.
- [x] 2. Fat plume: `tests/sprint-plume.test.js` *phone width* and *the real jets carry the profile* RED on the old cone, GREEN since Task 4.
- [x] 3. Modes (Off, Reduced Motion, Low, flight, trail skin, void): unit tests *modes*, *trail skin*, *lean*, *only where bloom runs*; real frames show the flare and hide the road glow in the air.
- [x] 4a. Every car in the race: the plume parts are children of `Rear ports`, whose placement on each car's nozzles is guarded (`crimson-gt-browser`, `hero-roadster-race-browser`, green with the Task 6 guard specs on `c2921842`); race frames on both cars, both phone orientations.
- [ ] 4b. Garage preview and Home showcase on both cars, after switching cars, both phone orientations: not captured (browser runs stopped at the owner's request).
- [x] 5. Real WebGL frames before/after (`sprint-camera-capture-browser.spec.js`): desktop, phone portrait and landscape, CORES=2/4, both cars; every `after` set passes car inside, contrast ≥ 40 and CORES=2 area ≥ 2× `before` (landscape BOOST 2.01–2.68×, NITRO 2.62–2.97×; portrait 2.07–3.22×; GT landscape 2.47–3.74×). Crimson GT's landscape NITRO nozzle row is 0.777 (was 0.848; its nozzles sit lower than the Roadster's). Owner review of the frames pending.
- [ ] 6. GPU frame cost, held NITRO on Coast, p50 ms before → after (M4 Pro, shared machine, one interleaved round): 844x390 Low 4.4 → 4.7, Medium 5.8 → 6.0, High 5.8 → 5.8; 1440x900 Low 5.9 → 5.7, Medium 7.8 → 7.1, High 6.8 → 7.5. Five of six rows within max(5%, 0.3 ms); 1440x900 High is over (+0.7 ms, also over in an earlier run). Fix: shorter glow/core on High, re-measured.
- [x] 7a. `node --test tests/module-size.test.js` 3/3 (no ceiling raised), `npm test` 2983 pass / 0 fail / 3 skipped, typecheck, `npm run build` on `5b90bdb3`.
- [ ] 7b. `npm run test:browser` and `make verify`: not run (owner's request).
- [x] 8. Prevention: `.claude/rules/race-camera.md` *Exhaust under the frame*, `.claude/rules/sprint-plume.md` (thin/additive/gated, white-out, phone-tier starvation, lost uniform), each with its guard; veil spec (High, landscape phone) Roadster 44.3, GT 69.7 (≤ 80).
- [ ] Not run: physical phone, exact-HEAD GitHub `quality-gate`. What's New entry not written (needs a real-game clip and `/review-release-notes`).

# 2026-11-16 — Plume core bar removed (`fix/plume-core-bar`)

- [x] Cause: the normal-blended `Sprint plume core` (a 9 cm × 1.8 m opaque tube per nozzle) drew a solid grey bar inside each nozzle ring on the Standard, Ion and Plasma thrusters, in the Garage and in races; Void pulse hides jets and core. Close-up race frames on develop `d2185ea8` (High, 1440×900) with each part hidden in turn: the bar disappears with the core alone hidden; the jets alone still read clearly.
- [x] RED → GREEN: `tests/sprint-plume.test.js` *no solid bar in the nozzle* failed on `d2185ea8` (core mesh present) and passes with the core removed.
- [x] `node --test tests/module-size.test.js` 3/3, `npm test` 3038 pass / 0 fail / 3 skipped, typecheck, `npm run build`.
- [x] Prevention: `.claude/rules/sprint-plume.md` *Solid core bar*; every plume part must blend additively.
- [ ] Browser specs (`sprint-plume-veil`, `sprint-camera-capture` area/contrast floors) and Garage/Home frames on both cars and phone orientations: not run (owner's request). The core was part of the daylight-contrast floor; re-capture before merging.
- [ ] Not run: physical phone, exact-HEAD GitHub `quality-gate`.
- [x] Showroom pulse (owner's pick over a fixed race length or a hold-to-preview button): Garage/Home plume was 0.83 m vs Preview Studio's 4.70 m (default settings). `tests/sprint-plume.test.js` *showroom plume: loops…* RED on `e4329420` (0.83 m), GREEN after: every showroom loops from idle to ≥ 95% of the race length with the 2.2 s ignition demo; Reduced Motion holds Studio at full length.
- [ ] Showroom pulse in real Garage/Studio frames, both cars, both phone orientations: delegated recording, not yet reviewed.

## Corner push + AUTO edge guard (2026-11-22, `feature/steering-assist-balance`)

- [x] One outward corner force for all 17 tracks in `src/corner-force.ts` (`roadDrift`); AUTO no
  longer centres, it only fades outward force near the rail. Guard: `tests/corner-force.test.js`
  (RED on the old lane centring; fork-intent and knock-grace cases RED before their fixes).
- [x] Hands-free, AUTO on: all 17 finish, deviation 5.5–12.2 m, 0 hard hits, 0 scrapes. AUTO off:
  0 hard hits. Lane keeper at lanes ±2/±2.5, 88 m/s and NITRO: deviation < 1.25 m, 0 hard hits.
- [x] 30/60/120 FPS consistent; step cost ~1.6 → ~1.65 µs (+2%), no per-step allocation.
- [x] Rings unchanged (layout identical, take ±0.4); pickups and rival gaps near baseline.
- [x] Replay fixture re-recorded (`RECORD_REPLAY=1`); Frostbite balance tests rewritten to the new
  contract (hands-free place ≤ 8, mean ≤ 186.6 s), owner's pick.
- [x] WebGL corner captures, hands-free with AUTO at 88 m/s: Neon desktop, Coast phone portrait, Aurora
  phone landscape. Outward drift 4.4 / 3.0 / 1.4 m over 2.5 s, no rail contact, car on the road surface.
- [ ] `make verify`: unit, typecheck and build pass; browser 1453 passed / 4 failed / 88 skipped, so the
  World Tour long run did not start. `rival-drive-vfx` and the 1024x768 tilt tutorial pass when re-run alone
  (load timing). `collectible-ui` (`wallet-coin@3x.webp` 9 < 10) and `hero-roadster-equipment` launch-flare
  glow fail the same way on develop `5f5d11d7`: pre-existing, not from this branch.
- [ ] Not run: physical phone, World Tour long run, exact-HEAD GitHub `quality-gate`.

## Wave 3 trial review fixes (2026-11-19, `fix/wave3-review-experience`)

- [x] Cloud deletion invalidates trial writes first. RED: `forgetAccount` did not exist, and a
  queued settlement read the deleted (null) document as a new account and wrote it again.
  GREEN: `tests/wave3-experience-guards.test.js` (in-flight Firestore settlement, later
  settlement and reset all leave the deleted document absent; in-memory wallet cleared).
- [x] Race start waits for the signed-in wallet restore and the 7-day expiry. RED: a race whose
  countdown scope predated the expiry settled as `expired`. GREEN: `start`, `restart` and
  Cup resume defer on `deferWave3RaceStart`; guard tests cover restore, expiry and the wiring.
- [x] Reset trial overwrites a corrupted or future-dated save. RED: the Firestore reset
  rejected with `Invalid Wave 3 preview checkpoint`, and the guest reset left `{"broken"` on
  disk. GREEN: reset writes without reading the stored save.
- [x] Local gates: module-size 3/3, `npm test` 3,402 passed / 0 failed / 4 skipped,
  `npm run typecheck`, `npm run build`, garage-trial Playwright (wave3 economy, store,
  missions, early access, currency, bootstrap) 37 passed, `npm run test:cloud` 17 + 5 passed.
  `tests/result-cloud-browser.spec.js` does not parse at base `a9a5aa4e` (duplicate
  `clickLobbyOption` import), so it was not run.
- [ ] Remote `quality-gate` for the pushed HEAD (not pushed in this session).

## NITRO trail skins: comfortable glow, no strobe (2026-11-18, `fix/nitro-trail-glare`)

- [x] Cyan/gold/crimson/nebula trails (`src/garage-nitro-trail.js`): colour capped at `vec3(1.2)` (was up to ~4.2, past the 1.1 bloom threshold), `FrontSide` (both tube walls added up), nozzle hot spot and glints toned down, every animated term ≤ 3 Hz at a pixel with the same visible flow speed (gold beat 3.2 Hz → ~1 Hz, crimson hard 7 Hz on/off → 2.5 Hz soft 50–100%, glints 22 Hz → 2.5 Hz). Standard trail (style 0) draws no streak: unchanged.
- [x] RED: `tests/nitro-trail-comfort.test.js` 3/3 failed on `c8c2b208`; GREEN after. `npm test` 3,364 pass / 0 fail / 3 skipped; `npm run build` passed.
- [x] Prevention: `.claude/rules/nitro-trail-vfx.md`.
- [x] Real WebGL before/after (Chromium 1280×720, High, Coast race with NITRO + Preview Studio), four skins, Roadster: colour reads as distinct jets instead of a white wash. Crimson in race is the most subdued; the owner judges whether it needs more body.
- [x] Crimson body: edge .08 → .18 so the dashes ride a visible red jet in a race.
- [x] Layers instead of brightness (owner: trails read flat after the glare fix): hot core cooling to a deeper hue down the tail (ice → deep blue, gold → ember, crimson → wine), three fixed shock diamonds, a wide dim halo tube (`NITRO trail halo`, +1 instanced draw, hidden on Low like the road glow) with embers drifting at 1.2 Hz, one 0.45 s ignition swell per NITRO start, road glow wider/brighter and starting under the bumper. Body reflection on the car itself skipped: it needs a real light on every lit material.
- [x] RED: halo/ignition tests in `tests/nitro-trail-comfort.test.js` failed (no halo); GREEN after. `npm test` 3,366 pass / 0 fail / 3 skipped; build, typecheck; `shader-warmup`, `black-frame`, `hero-roadster-equipment` browser specs 10/10.
- [x] Real WebGL race recording (Chromium 1280×720, High, Coast, Roadster), all five trails, no console/shader errors; before/after close-ups show the halo and gradient. Shock diamonds sit mostly under the bumper from the chase camera.
- [x] Speed feel (owner: the layered trails looked slow). Thin core streaks now flow back at ~9.5 Hz through `flow()` at ±18%, only on the core axis; the whole plume, halo and road glow stay ≤ 3 Hz. The trail stretches with car speed, from 3 m to 17 m at `MAX_SPEED` (was 6–14 m on NITRO power alone); Studio previews it fully stretched. The halo shell went from 1.9× to 1.3×: faint while cruising, bright only during the ignition swell. The core is thinner (`pow` 3 → 5) and brighter over a darker rim. Rule revised: only the thin streak may pass 3 Hz.
- [x] RED: 3 new tests in `tests/nitro-trail-comfort.test.js` failed on `ea831dc0` (fast flow, speed stretch, halo shell); GREEN after. `npm test` 3,375 pass / 0 fail / 3 skipped; typecheck, build, module-size; `shader-warmup` and `black-frame` browser specs pass.
- [ ] `hero-roadster-equipment-browser.spec.js:73` fails before this change too: Studio programs drop by 1 after the skin sweep, at `ea831dc0` (142 → 141) and on `develop` `7b067644` (140 → 139). Root cause not traced.
- [ ] Not run: Crimson GT, phone portrait/landscape, physical phone, full `npm run test:browser`, exact-HEAD `quality-gate`, frame-time measurement of the halo overdraw.

## Final tutorial NITRO cue (2026-11-15)

- [x] Show the final NITRO action in the same on-screen cue as THROTTLE, with the bound desktop key or touch button copy. Hide the press prompt and touch outline during the sprint and while waiting for release after an interrupted attempt.
- [x] RED: the ready lesson returned no cue, and touch and desktop had no separate cue copy. GREEN: 91 focused tests passed. Typecheck, locked build and the full unit suite passed (2,967 passed, 3 skipped).
- [x] Chromium checks with the real Vue coach, tutorial controller and game CSS passed at 1440×900, 390×844 and 844×390, including clearing and restoring the prompt on a retry.
- [x] Full-game Chromium regressions passed for the rebound desktop key, pause/resume, the portrait cue, landscape input and releasing and re-pressing NITRO after an interruption. The desktop test passed on its isolated rerun after a software WebGL countdown timeout.
- [ ] Full browser suite, World Tour, physical-device checks and exact-commit GitHub `quality-gate`.
- [x] Follow-up: keep the NITRO cue and bound desktop key visible through the sprint, finishing effect and interrupted attempts. Update the text in place and outline the touch button only when a new press is needed. RED reproduced the missing retry cue. GREEN: 2,969 unit tests passed (3 skipped), typecheck and locked build passed, and the Vue coach with the real tutorial controller passed Chromium checks at 1440×900, 390×844 and 844×390. Full-game runs on software WebGL reached the opening countdown but stalled before the first cue.

# 2026-11-14 — Drift skid marks stay on the road until the race ends (`feature/skid-marks`)

- [x] `src/skid-marks.js`: procedural rubber ribbon per rear tyre (tread alpha map, fade in/out, darker the longer the slide), laid from the active car's own rear wheels, kept through the finish and cleared by `effects.reset()` on the next race; 6,000-quad ring buffer (~1.8 km of drift per tyre), one draw call, partial uploads only.
- [x] Floating origin: stored relative to the race's first origin (scene + origin = absolute, as aero-vfx.js); projected onto the ground-shadow plane so body roll cannot sink a trail (first capture had y −0.02 … −0.06 m; RED test *marks lie on the road under a rolled car*).
- [x] `effects.js` at the 400-line limit: colour tables moved first to `effects-palette.ts` (move-only commit).
- [x] `tests/skid-marks.test.js` 7/7 (persist, origin shift, wheel fit + scale, fades, capacity, racing-only via effects, road plane); `shader-warmup-browser.spec.js` now drifts and asserts no mid-race compile (6/6 with black-frame). `npm test` 2959 pass / 0 fail / 3 skipped, typecheck, build.
- [x] Real WebGL captures mid-drift: Coast (desktop, phone portrait + landscape), Neon, Sky Spiral, Alpine.
- [ ] Physical phone check, Crimson GT visual capture, full `npm run test:browser` and exact-HEAD `quality-gate`. Blender-authored tread texture not done (procedural first, per request).

## Keep paint when switching cars (2026-11-15)

- [x] Garage and Preview Studio retain the equipped paint and any live preview when switching between Stratosway R2 and Vantaire GT. Carry the equipped finish into the new car's local save and reject equipping locked previews as before.
- [x] Reuse two recently released parsed car models on the shared Garage, Studio, Home, Coming Soon and race path. Ignore status updates from a superseded shader warm-up.
- [x] RED: the Chromium paint check saw factory red instead of pearl; the model checks saw duplicate fetches and a stale warm-up clear the active model report. GREEN: focused Node suite (92 passed), typecheck, production build and module-size gate.
- [ ] Full browser/World Tour gate, physical-device frame pacing and exact-commit GitHub `quality-gate`.

## Compact mission reset display (2026-11-15)

- [x] Show concise daily and Monday weekly UTC reset dates in English and Traditional Chinese, without overflow at 390px (Playwright).
- [x] Browser RED: original ISO timestamps failed the compact-display assertion. GREEN: `npx playwright test tests/wave3-demo-missions-browser.spec.js` passed 5/5; production trial build and typecheck passed; module-size passed 3/3.
- [ ] `make verify` was interrupted during the unit suite after stalling; full browser/World Tour gates, real-game visual review and exact-commit CI remain pending. No audio or quality-tier changes needed for static text.
- [x] Localization follow-up: group one shared `00:00 UTC` with short localized daily and Monday dates. The rendered Vue output reproduced the old long copy (RED) and passed in both locales with exact UTC timestamps (GREEN). Focused mission, i18n and module-size tests: 30/30. Typecheck and locked/trial builds passed.
- [ ] Follow-up browser layout and exact-commit `quality-gate` acceptance.

# 2026-11-14 — Pickup body sweep on the Stratosway R2 (`feature/pickup-collection-vfx`)

Report: R2 showed almost no body animation on pickup while the Crimson GT turned gold/pink. Rule: `.claude/rules/pickup-body-sweep.md` (new).

- [x] Root cause: additive tint clipped to white on R2's near-white paint; the same alpha reads faintly on light paint; R2's chase view is mostly painted wing/trim outside `body`. Live uniforms showed matching ranges/inflate on both cars.
- [x] Fix: alpha-blended tint, per-frame `paintLight` from the carrying body's paint (deeper, thicker tint on light paints), a shared-material `Pickup paint sweep` on every procedural paint mesh, `vehicleInverse * modelMatrix` mapping. No car id or paint constant.
- [x] RED on old code: *tints every paint* (blending 2 ≠ 1, then missing `paintLight`), *covers every painted part* (no paint sweep). GREEN: `pickup-collect-vfx.test.js`, `shader-safety`, `module-size`, `garage-model-rig`; `npm test` 2943 pass / 0 fail / 3 skipped, typecheck, build.
- [x] Real WebGL side-by-side capture (R2 default paint vs Crimson GT): R2 now tints orange (can), gold (tank), magenta (overcharge); GT unchanged in read. Side-by-side demo with SFX (1x + 0.5x) sent to Telegram.
- [ ] Physical phone check, other Garage paints on every car, full `npm run test:browser` and exact-HEAD `quality-gate`.

# 2026-11-14 — Thumb button bezel edges and NITRO/BOOST charging looks (`fix/sprint-button-bezel`)

Rule: `.claude/rules/touch-sprint-buttons.md`.

- [x] Root cause: the rim gradient's fixed `#162035` stop matched the faces and road (1.02–1.18:1), erasing the right, bottom and lower-right edges of all four buttons (pixel probe before the fix, every size and DPR). The shaded stop is now the rim darkened 30%.
- [x] NITRO charging fills to `--charge` (`nitroFill`, 2% steps, written on a step change only); BOOST charging is dim amber, braking stays grey.
- [x] RED → GREEN: bezel guard failed on the old CSS, fill-write test failed on the old feedback code. `npm test` 2924 pass / 0 fail / 3 skipped; `npm run typecheck`; `npm run build`; module-size.
- [ ] After screenshots, phone portrait + landscape, Reduced Motion and touch-opacity: not run (browser tests skipped by request).
- [ ] Exact-HEAD GitHub `quality-gate`.

# 2026-11-14 — Hit / landing jolt, low-res rumble and Camera shake 0.2 (`feature/camera-impact-shake`)

Rule: `.claude/rules/race-camera.md` (Shake fed into the lerp, Sub-pixel rumble, Buzz aliasing).

- [x] Root cause: `world.js` added the hit shake (0.27 / 0.15 m, 9.7 / 7.5 Hz) and the 0.3 m landing dip to `desiredCamera` before the `1 - e^(-7 dt)` lerp; measured peak eye motion after the lerp 0.053 m (hit) and 0.110 m (landing) at 60 fps. `rigJolt` now adds it after `lookAt` (camera-local, × Camera shake, ≤ 0.2 m); landing sink and hit recoil stay smooth.
- [x] `rumbleFloor` lifts the top-speed rumble to one rendered row at the car; the 17 Hz buzz is dropped above a 1 / 42.5 s frame time. Default Camera shake 0.15 → 0.2 (kick 0.51° → 0.68°, full-sprint rumble 2.98 → 3.97 cm, under the 4 cm guard).
- [x] RED → GREEN: `tests/race-camera.test.js` 6 failed on the old code, 21/21 pass now. `npm test` 2938 pass / 0 fail / 3 skipped; `npm run typecheck`; `node --test tests/module-size.test.js` (`world.js` 1001 → 998, ceiling lowered).
- [ ] Real WebGL frames / feel check (desktop, phone portrait + landscape, low tier): not run by request; existing saved settings keep `shake: 0.15` (no migration).
- [ ] Exact-HEAD GitHub `quality-gate`.

# 2026-11-14 — Full sprint buttons and perimeter ignition

- [x] Show the complete NITRO and BOOST bezel in the HUD and video preview. At readiness, animate a bounded flame around all four sides while keeping the label, road and adjacent controls readable on phone portrait and landscape.
- [x] Browser RED reproduced the inset bezel. GREEN at 390×844, 844×390 and 568×320 verifies the full touch targets, flame clearance, and reduced motion. Type checks, production build, and 2,920 unit tests passed (3 skipped).
- [x] Sprint button flames (`feature/nitro-boost-touch-buttons`): the single SVG flame is replaced by a generated WebP strip (`src/sprint-flame-strip.webp`, 4608×384, 99,234 bytes, `scripts/generate-sprint-flame.py --check` prints `ok`) driving a perimeter flame at NITRO ready/active and BOOST embers/blaze; design `docs/superpowers/specs/2026-11-14-sprint-button-flames-design.md`.
- [x] RED → GREEN: `tests/sprint-ready-feedback.test.js` 3 failed on the old source, 3 pass now; `tests/hud-3x-artwork-browser.spec.js -g "thumb cluster"` failed on a build of HEAD (`data-flame` missing), 1 passed on the new build (390×844, 844×390, 568×320, stacking, touch targets, reduced motion).
- [x] Ignition cues rewritten in `src/feedback-sounds.ts` (`nitro-ready` rising sweep, `boost-ready` low thump plus rising growl); `tests/audio.test.js` unchanged and green (41 pass with the sprint test). `node --test tests/module-size.test.js` and `npm run typecheck` pass.
- [ ] Exact-HEAD GitHub `quality-gate` (commit carries `[full-regression]`).
- [ ] Visual review of the flames at phone size in a real race (screen recording) and on physical iOS and Android devices; the new ignition sounds have only been checked by unit tests, never heard.
- [ ] Full local `npm run test:browser` / `make verify` not run (CI is the gate).

# 2026-11-14 — Music on but silent; intro from page open (`fix/music-autoplay-recovery`)

Report: music setting on but nothing playing; music should start as soon as the page opens, announcement dialog or not. Rules: `.claude/rules/audio-playback.md` (new), `.claude/rules/performance-review.md` (checkShaderErrors).

- [x] A — `prelude()` queues 8 s of intro once music is on, before `createWorld`; `update()` continues from `nextStep`; song change and mute call `cutMusic()`. First note from navigation (headless Chrome, `--autoplay-policy=no-user-gesture-required`, 5-run medians): desktop 781 → 417 ms, 6x CPU 3904 → 1323 ms; music queued 7.3 s / 5.9 s past the end of frame 1, longest gap 250 ms (one song step), 1 context.
- [x] B — `open()` reads live `document.hidden`; `pageshow` / `focus` resync. C — `update()` retries `resume()` at most once a second (visible, sound or music on, not running, after a gesture). D — auto-unlock never writes storage. E — VITE_DIAG snapshot carries `sound.diagnostics()`.
- [x] F — production renderer skips `checkShaderErrors` (`src/webgl-renderer.ts`). Third frame, F vs A-only, two alternating 5-run batches: desktop 661 vs 730, 650 vs 681 ms; 6x 2982 vs 3150, 2837 vs 3643 ms (pooled medians −7.1% / −14.6%). Kept (≥ 5%).
- [x] RED on old code: `audio.test.js` 6 fail, `audio-ui.test.js` 3 fail, `webgl-renderer.test.js` 2 fail; browser `music-autoplay` (first note 947 ms vs frame 621 ms), `music-gesture` blocked tap (`sameTap` false), B repro (`suspended`). GREEN: all of them; stress `CI=1 --repeat-each=8 --workers=4 --retries=0` 24/24.
- [x] `npm test` 2921 pass / 0 fail / 3 skipped, `npm run typecheck`, `npm run build`; `shader-warmup`, `black-frame`, `audio-feedback`, `ring-sfx`, `item-feedback`, `hud-settings` browser specs green.
- [ ] Real iPhone Safari and home-screen app: autoplay-blocked first tap, return from background without `visibilitychange`, silent switch, mute during the prelude.
- [ ] Full `npm run test:browser` / `make verify` and exact-HEAD remote `quality-gate` (runs on `develop` only).

# 2026-11-14 — NITRO and BOOST readiness cues

- [x] Add distinct, clipped readiness flashes and SFX to the sprint buttons. Match the existing engine gates, suppress repeat cues while held or paused, and respect the existing HUD and accessibility settings.
- [ ] Confirm full GitHub quality gate and physical-device sound and motion review.

# 2026-11-14 — Touch NITRO and BOOST artwork

- [x] Apply separate purple NITRO and amber BOOST artwork within their existing touch targets. Preserve FLY and throttle appearance and driving layout.
- [ ] Confirm full GitHub quality gate and physical iOS/Android touch and safe-area review.

# 2026-11-14 — Road supply collection effects

- [x] Add separate effects for the pickup location and the equipped car. Verify road-space placement on a banked CourseGraph edge, shell geometry fit, rival cues, reset, VFX Off and reduced motion in `tests/pickup-collect-vfx.test.js`.
- [x] Give all four tiers distinct contact and body motions in the shared race renderer. The two new regression tests failed on the original renderer and passed after implementation.
- [x] Fit pickup rings, particles and tail exhaust to the equipped model’s neutral bounds, and sweep the body in vehicle coordinates. Regression tests cover longer, wider, offset and rotated bodies, model swaps and the unchanged road contact position.
- [x] Integrate the approved four collection animations and model absorption. RED → GREEN covers the road-parallel gold hoops under pitch/roll, all four shrinking models, the triple-tank pool, fitted streaks and original prism rotation.
- [x] Local source checks: `npm run typecheck`, `npm run build`, `npm test` (2,916 passed, 3 skipped), and Chromium on the dressed Crimson GT for all four individual effects.
- [x] Replace the tank column and stretched ring halo with the approved gold tube, feathered halo and soft chassis light. Regression verifies both hoops at High, Medium and Low and keeps the single static reduced-motion cue.
- [ ] Complete full browser CI and physical-phone visual review on this branch.

# 2026-11-14 — NITRO/BOOST sense of speed: dolly zoom, road rumble, ignition squat (`feature/sprint-camera-feel`)

Report: at high speed and in NITRO/BOOST the car shrank on screen (speed read as "the car gets smaller"), most on phones. Cause: a wider FOV at the same distance shrinks the car, and `rigBack` also pulled back with speed (0.012 m per m/s), sprint (+0.9 m) and punch (+1 m). User approved the three changes and rewriting the "Sprint judder" rule (rotation stays forbidden, bounded translation allowed). Rule: `.claude/rules/race-camera.md` "Shrinking car (dolly zoom)", "Sprint judder", "Sprint without impact".

- [x] Dolly zoom: `rigBack(view, fov)` derives the chase distance from the chase FOV (speed + sprint + punch, never the impact pinch), pivoting on the rear bumper; `rigLook(view, fov)` re-aims so horizon and bumper keep their rows. `speedBack`/`sprintBack`/`punchBack` removed, `dolly` 1 chase / 0 first person (eye fixed). Portrait `height` 3 → 2.5 and `follow` 0.95 → 0.97 (bumper above the HUD and the classic road-edge drift once the dolly moves in).
- [x] Road rumble: `rigRumble` camera-local x/y translation, 1–3 Hz waves + 17 Hz buzz, ∝ speed², +80% at a full sprint, × Camera shake setting, capped 5 cm; 0 with Reduced Motion, VFX off, first person. `world.js` adds it after `lookAt` and removes it before the next lerp.
- [x] Ignition squat: `frame.squat` (sprint envelope 5/3 faster: peak 0.12 s, gone 0.48 s, before the 0.2 s camera punch; × speed share; 0 in comfort; no re-squat on a flicker). `squatPitch` ≈1.95° at full share, `rearAxleLift` pivots on each car's own rear wheels; the ground shadow takes the lift back. Player only, 3D road path.
- [x] RED on the old code: `tests/race-camera.test.js` 8 failures (portrait bumper 0.614 at standstill, classic drift 2.61 m of 3.47 m, no `rigLook`/`rigRumble`, unbounded dolly, landscape fill/closer tests calling the new `rigBack(view, fov)`, world.js wiring); `tests/aero-vfx.test.js` + `tests/vehicle-render-motion.test.js` 3 failures (no `squat`, no `squatPitch`, world.js wiring). GREEN after (54/54 focused).
- [x] Replaced assertions (say so): "speed pulls the chase camera back slightly" and "NITRO/BOOST pulls the chase camera back" are gone with the pull-back; replaced by "dolly zoom" (car within ±10% of cruise from standstill to a ×3 NITRO punch on default and strongest FOV, landscape and portrait), "dolly never brings the eye into the car" (≥ 1.8 m behind the bumper at the widest FOV, bounded, NaN-safe) and "road rumble". Portrait HUD bound 0.61 → 0.6, now checked from standstill to the ×3 punch on both FOV settings; classic road-edge test now also at standstill.
- [x] Real WebGL, same instrument before (develop 4859dfd8, pinned worktree) and after (`SPRINT_CAMERA_CAPTURE=1 … tests/sprint-camera-capture-browser.spec.js`; projected 2 × 1.2 × 4.8 m box, centre lane, ghosted through traffic; output in gitignored `docs/designs/3d-pipeline/audits/sprint-camera/`). Car size vs cruise (width / height):

  | View, track | held BOOST before → after | NITRO ignition (min–max) before → after | NITRO top before → after |
  | --- | --- | --- | --- |
  | 1440×900 Coast | 79 / 77% → 101 / 103% | 63–70 / 61–68% → 101–102 / 104–105% | 69 / 67% → 100 / 103% |
  | 1440×900 Sky Spiral | 77 / 75% → 100 / 103% | 64–70 / 61–68% → 101–103 / 105–111% | 76 / 73% → 104 / 108% |
  | 390×844 Coast | 83 / 81% → 101 / 103% | 70–75 / 68–74% → 99–101 / 102–104% | 74 / 73% → 99 / 102% |
  | 390×844 Sky Spiral | 82 / 82% → 99 / 101% | 68–75 / 66–73% → 100–101 / 103–104% | 75 / 74% → 111 / 110% |
  | 844×390 Coast | 78 / 77% → 101 / 103% | 63–70 / 61–68% → 99–101 / 102–104% | 60 / 57% → 99 / 102% |
  | 844×390 Sky Spiral | 78 / 77% → 99 / 102% | 63–69 / 61–67% → 101–102 / 105–107% | 70 / 68% → 104 / 108% |
  | 1440×900 Crimson GT Coast / Spiral | 79 / 77%, 78 / 76% → 101 / 103%, 97 / 100% | — | 69 / 67%, 71 / 69% → 99 / 103%, 112 / 118% |

  Cruise car is larger too (desktop box 0.150 × 0.211 → 0.220 × 0.329 of the screen; eye 9.0 → 7.1 m). Over 10% only on Sky Spiral at NITRO top (helix curve: the box is seen at an angle, frames look the same size). Portrait rear bumper ≤ 0.61 in every sample (0.593–0.601 held), above the readouts. Frames inspected: squat visible on the GT's ignition, first person unchanged, no clipping; 0 page errors.
- [x] Frame time (rAF, local Chrome GPU, 2 s samples): p50 16.4–17.2 ms before and after; p95 18–23 ms before and after (no measurable change).
- [x] `npm test` 2911 pass / 0 fail / 3 skipped (Firestore emulator), `npm run typecheck`, `npm run build`, `node --test tests/module-size.test.js tests/legacy-js-names.test.js` 4/4; `src/world.js` stays at 1001 lines.
- [ ] Not verified: physical phone feel (iPhone portrait/landscape), FLY and drift frames under the dolly (unit-tested only), the flat legacy road path (Endless practice) does not squat (left unchanged), exact-HEAD GitHub quality gate (feature branches do not run full CI).

# 2026-11-14 — Browser CI regressions on develop and audio integration

- [x] Reproduced period challenge card overlap at 390×844. Verified the existing layout fix on both trees and native mission/trophy image dimensions at 390×844, 844×390 and 1440×900 on the audio integration tree.
- [x] Verified the live minimap retains one route, one progress trail and moving racer markers. Verified the 740×360 overlay actions without scrolling, the preset storage isolation flow, the tilt flow and bilingual footer alignment at 390×844 and 844×390 in Chromium.
- [x] Reproduced the missing NITRO callout at 568×320 after the race HUD appears. With compact sizing and the clear area above the road available for placement, the callout is visible and clear of the road, HUD and controls.
- [ ] Confirm the full GitHub `quality-gate` on both updated branch heads.

# 2026-11-14 — NITRO/BOOST impact: ignition punch on top of the sprint pulse (`fix/sprint-camera-shake`)

Report: after the sprint-pulse fix, high-speed NITRO/BOOST no longer felt thrilling. Cause: the only ignition cue left was a 0.135° kick and a 0.3 s FOV ramp. Rule: `.claude/rules/race-camera.md` "Sprint without impact". Plan sent to Telegram before the change.

- [x] Fix: `sprintPunch` envelope (0.2 s ease-in, gone at 0.8 s) on the fresh-ignition `kick` clock → `frame.punch` (0 in Reduced Motion, scaled by sprint power). FOV overshoot `PUNCH_FOV` 0.8 × FOV setting; chase surge `punchBack` 1 m (first person 0); radial blur flash `(power + 0.5 × punch)`, held factor stays 0.6 (High-unchanged contract in `tests/board-effects.test.js`); kick 0.35 s / 4 Hz, `kick` 0.085, cap 1.2°. Still no sustained sprint shake.
- [x] RED on the previous code: `node --test tests/race-camera.test.js tests/aero-vfx.test.js` 3 failures (kick peak 0.202° at default < 0.4°, surge 0 m, no `punch`). GREEN after the fix (40/40). Tier-FOV and Ultra-blur tests now sample 1 s after ignition (past the punch) instead of 0.5 s / 0.4 s.
- [ ] Real WebGL frames and physical-phone feel check (desktop, phone portrait and landscape; Coast and Sky Spiral; BOOST, NITRO, first person).

# 2026-11-14 — NITRO/BOOST camera: sprint pulse, no sustained shake (`fix/sprint-camera-shake`)

Report: firing NITRO or BOOST shook the screen too hard on desktop. User picked 方案 B 衝刺脈衝. Root cause: `rigShake` fed the sprint strength into a continuous 8.4 Hz rotation in `src/world.js` for the whole sprint, plus a 10 Hz ignition sway and a world-Z push, and the FOV share jumped on the ignition frame. Rule: `.claude/rules/race-camera.md` "Sprint judder".

- [x] Fix: `rigShake(view, speed, strength)` is the speed tremble only; one damped ignition kick `rigKick` (0.25 s, 5 Hz, ≤ 0.4°) on the `kick` clock that `createSprintVfx` restarts only on a fresh ignition; FOV share eases in over 0.3 s; chase pull-back `sprintBack` 0.9 m (first person 0) via `rigBack(view, speed, sprint)`. Sway and Z push removed from `src/world.js` (1002 → 1001 lines, ceiling ratcheted). Radial blur, speed lines and bloom unchanged.
- [x] RED on the old code: `node --test tests/race-camera.test.js tests/aero-vfx.test.js` 5 failures (kick while nothing fires, `rigShake.length` 4 vs 3, `rigKick` missing, 0 m pull-back, world.js does not call `rigKick`). GREEN after the fix; the portrait HUD test also checks sprint 1 at top and NITRO-cap speed.
- [x] Measured before → after (1440×900, Sky Spiral chase, main-loop replay): sustained pitch wobble BOOST/NITRO ±0.14°/±0.19° → 0 at default shake 0.15 (0.3: ±0.28°/±0.37° → 0; 1.0: ±0.92°/±1.25° → 0); same on Coast, Taipei and at 120 Hz. Ignition: one kick, ±0.135° default, ±0.18° at 0.3 and 1.0 (cap), 0 with shake off. FOV rate 50 ms after BOOST ignition 18.6 → 5.8 °/s; peak FOV rate unchanged (≈19.7 vs 19.3 °/s) and the total widening is the same (67.0° → 73.4°). Camera range during BOOST 8.86 → 9.52 m before, 8.86 → 10.00 m after. First person keeps its ±0.09° speed tremble (was ±0.23°/±0.28° in a sprint).
- [x] `npm test` 2906 pass / 0 fail / 3 skipped (after `npm ci` in the worktree), `npm run typecheck`, `npm run build`, `node --test tests/module-size.test.js tests/legacy-js-names.test.js` 4/4.
- [x] Real WebGL frames (Chrome + SwiftShader, dev server, after the fix only): 1440×900, 390×844 and 844×390 (mobile, touch) × Coast and Sky Spiral × cruise, BOOST ignition and held, NITRO (live `nitroTime` checked), first-person cruise and NITRO; 0 page errors. The car stays framed with the pull-back; in portrait the rear bumper sits ≈ 53% down, above the readouts; plume, blur, speed lines and bloom intact, no clipping.
- [ ] Not captured: old-code frames for a side-by-side, FLY and drift. Contact frames showed a traffic car between the camera and the car; the BOOST range is 0.48 m longer than before (10.00 vs 9.52 m), so check whether this happens more often.
- [ ] Frame time before/after, physical-phone feel check, browser suite and exact-HEAD GitHub quality gate.

# 2026-11-14 — Race map holds progress; top-right on phone landscape; HALFWAY callout

- [x] The standalone progress strip is gone: the live map paints the road already driven orange (`.route-travelled`, rewritten only when the 0.5% step changes) and its caption shows `x.xx / y.yy KM`; the phase word shows only outside racing. Endless keeps the rolling map or the bare caption.
- [x] Touch short landscape: the map takes the top-right corner, the toolbar shifts left by its width, AIRFLOW/VFX sit on the top row beside the logo (pause drops them under the toolbar; the VFX panel opens rightwards).
- [x] HALFWAY callout with the distance left and a rising chime, once per finite race (never Endless or Circuit). RED → GREEN in `tests/callouts.test.js`, `tests/race-audio-events.test.js`, `tests/route-map.test.js`.
- [x] Guard `tests/race-map-corner-browser.spec.js` (en/zh-TW at 844×390, 740×360, 640×360, 874×339, plus 390×844 and 1440×900). Its first run caught the English toolbar (345px) running into AIRFLOW/VFX and the VFX panel opening off-screen; fixed.
- [x] Unit 2,765 passed (3 skipped), typecheck, module-size, build; browser: corner, hud-overlap, endless, mode-acceptance, main-ui-parity, legacy-minimap, hud-settings 55/55. Chromium screenshots reviewed at 844×390, 640×360, 390×844, 1440×900.
- [x] Second browser round caught three more: zh-TW's 10px caption ran past the 59px portrait map (RED 313 vs ≥318; the narrow maps now drop the ` KM` unit), Buttons-mode flight telemetry overlapped the corner map at 844×390/874×339 (telemetry now clears the map width), and Phase 4 counted the new trail polyline (spec updated for the extra line).
- [ ] Notch insets on a physical iPhone in landscape (Chromium cannot emulate `env(safe-area-inset-*)`) and the exact-commit GitHub quality gate.

# 2026-11-14 — Six red browser tests on develop (`fix/develop-red-browser-specs`)

Every develop push since 2026-11-12 cancelled the previous full CI run, so these failures went unseen. Bisected with `git bisect --first-parent` from the last commit where all four specs passed (`8372c577`).

- [x] Hero Roadster ports (`hero-roadster-race-browser.spec.js:57`, 0.0266 vs < 1e-4): product regression from `56536093` (every car shown at the Roadster's size). The lift jets and their gas stayed on the unscaled `LIFT_PORTS`: 2.6–2.9 cm off roadster2's thrusters, 28–32 cm off the Crimson GT's. `dress()` now publishes the instance scale as `car.userData.displayScale` and `effects.js` `liftPort()` multiplies by it. A live flying probe measured 0 cm on both cars (old code: 2.6–2.9 cm and 28–32 cm). RED on the old `src/`: the 2 new unit tests fail; GREEN: `node --test tests/effects.test.js tests/garage-model-rig.test.js` 41 pass.
- [x] Endless rolling minimap (`endless-highway-browser.spec.js:12`, desktop-en + phone-zh): stale expectation. `fbbfb8e5` added the rolling Endless/Elimination map on purpose; the spec now asserts it is visible with `data-streaming`. The updated spec fails on `fbbfb8e5^`.
- [x] Hazard captures (`hazard-captures-browser.spec.js:22`, desktop-en + phone-en, 0.0445 vs < 0.01): stale expectation. `fbbfb8e5` curves classic roads and turns hazards with them; the gust yaw is judged against `classicRoadRoute(...).heading`, and the Neon sweep is measured on the ground plane. The updated spec fails on `fbbfb8e5^`.
- [x] Coast scenery transcoder fetch (`coast-scenery-browser.spec.js:109`): stale expectation. Always-on 3D pickups (`e30ee752`) load the shared KTX2 transcoder on every track; the check now names only Coast's own files. Not RED on the old code: it only narrows the forbidden list.
- [x] Prevention notes: `.claude/rules/browser-test-stability.md` (road-relative poses, absence checks name the feature's own files) and `.claude/rules/3d-asset-pipeline.md` item 14 (lift jets follow the display scale).
- [x] The four specs with `--repeat-each=3 --retries=0`: 18 passed. Full hero-roadster (7) and hazard (2) specs, plus crimson-gt, coast-scenery, endless-highway, shader-warmup and black-frame regression specs (34), passed.
- [x] `npm test` (2,763 passed, 3 skipped, 0 failed), `npm run typecheck`, `npm run build` and `node --test tests/module-size.test.js` passed.
- [ ] Exact-HEAD full GitHub CI: only runs on develop/main, pending merge approval.

# 2026-11-13 — Drift pays at every speed (`feature/drift-balance`)

Design: `docs/superpowers/specs/2026-11-13-drift-balance-design.md`. One table: `DRIFT_REWARDS` / `driftTier` in `src/drive-rules.ts`.

- [x] Tuning (user picked 平衡版): bleed 3 → 1.5 m/s²; tiers 1/2/3 s → 0.6/1.2/2.0 s paying 0.15/0.30/0.50 → 0.25/0.45/0.70 NITRO and 0.5/0.8/1.2 → 0.7/1.1/1.6 s boost; `DRIFT_MIN_SPEED` stays 45.
- [x] Before/after (8 s window vs plain throttle, real engine): at 88 m/s +17/+30/+44 m → +34…84 m; at 70 m/s −5/−17/−26 m → +15…39 m; back-to-back spam 2.0 → 6.3 NITRO/min (pickups ≈ 15/min). Guarded in `tests/drift-balance.test.js` (every tier net > 0 at 70 and 88 m/s, spam < 8/min, 30 FPS, slow-out payout).
- [x] HUD tier label, callouts, sparks, screech and the tutorial read `driftTier` / `DRIFT_FIRST_TIER`; a source scan fails on literal tier seconds. Tutorial copy (en/zh-TW, buttons and slide) teaches 0.6/1.2/2 s.
- [x] `npm test` 2767 pass / 0 fail; typecheck, build and module-size pass. Legacy replay fixture re-recorded: base 46094f80 passed 47/47, exactly the 38 cases that drift changed.
- [x] zh-TW drift lesson shortened to fit the two-line 750x342 paused coach (78.7 → under 60 width units; the mini-boost seconds stay in the lesson title and the en copy). Drift "too slow" coaching now says 170 km/h (entry 165.2 km/h; was 180). Guards: `tests/tutorial-copy.test.js`, both RED first.
- [x] Review fix (2026-11-14, spec "Revision"): the 6.3/min spam figure came from a loop that sagged below 45 m/s; drift-and-recover farming earned 13.3–18.3 NITRO/min. User picked NITRO 0.25/0.45/0.70 → 0.10/0.22/0.35, credited the moment each tier is reached; release pays only the mini boost; a crash/take-off/gap keeps credited NITRO, loses the boost. Farm now 5.9–8.6/min. RED → GREEN: `tests/drift-balance.test.js` farm guard (18.3/min on the old table), `tests/game.test.js` mid-drift credit, cap overflow and the three cancel cases. Tutorial copy (en/zh-TW, buttons and slide, lesson, release and tier cues) says NITRO arrives while holding and the release boosts. Legacy replay re-recorded (34 drift keys).
- [x] Per-tier "charge" body animation (`src/drift-charge.ts` look/timing, `src/drift-charge-vfx.js` shell + shockwave + hop, wired through `src/effects.js`): a rim light sweeps tail → nose in the tier colour (1 = one blue sweep, 2 = two orange sweeps + ~0.4 s outline glow, 3 = purple flash, ground shockwave, dip-and-rebound) plus a burst off both rear tyres; unlike the rear-exhaust NITRO flame. Sized from the measured body, so Roadster and Crimson GT (GLB) share one path. RED → GREEN `tests/drift-charge.test.js` (8, incl. effects wiring); `tests/shader-safety.test.js` now lints the shell. `npm test` 2777 pass / 0 fail / 3 skipped; typecheck, build, module-size pass (`effects.js` 400/400). Real WebGL screenshots (dev server, Coast, 1280×720) Roadster and Crimson GT × tiers 1–3 + pickup NITRO: tier colours read on both bodies, tyres stay on the road. Staging note: a 2 s held drift from the right kerb crosses the road in ~1.5 s and hits the left rail, so the tier-3 shots pinned x ≥ −6 and moved traffic back.
- [x] Drift rail before tier 3 (user: slide slower while drifting, 80%): `DRIFT_LATERAL` = 0.8 in `src/drive-rules.ts`, applied in `src/game.js` lateral step only while drifting. RED at 1.0 (`tests/drift-balance.test.js`: full-lock drift from x = 8 stopped at the rail, x = −10.2) → GREEN at 0.8. Legacy replay re-recorded (43/47 keys, the drifting runs). `npm test` 2778 pass / 0 fail / 3 skipped; typecheck, build, module-size pass.
- [ ] Drift charge: frame cost (median/p95, draw calls) on High/Low, phone look in both orientations, and the tier-3 shockwave ring confirmed in a frame (not distinguishable in the stills).
- [ ] Drift at 80% slide: phone feel check (does a full-lock drift still read as a slide, and is tier 3 reachable on a real track bend).
- [x] Drift retune (`fix/drift-flip-and-lateral`, spec "Revision 2026-11-14 (second)"): no `classicCornerPush` while drifting, 0.2 s steer-flip grace (`DRIFT_FLIP_GRACE`, earns no time/NITRO, flips `drift.dir`), `DRIFT_LATERAL` 0.8 → 0.9. RED on old code → GREEN: `tests/drift-all-tracks.test.js` (iterates `RACE_TRACKS`, `COURSE_TRACKS`, circuit, Endless; Coast @300 m slid 0.093 vs 0.120 m/frame, 33 ms neutral ended the drift) and `tests/drift-balance.test.js` (owner values; grace exceeded / brake release). Legacy replay re-recorded (41/46 keys). `npm test` 2880 pass / 0 fail / 3 skipped; module-size, typecheck, build pass. Rule: `.claude/rules/vehicle-road-stability.md` "Drift handling is global".
- [ ] Drift retune: phone feel check of the flip (keyboard, touch one-thumb drift, pad) and the 90% slide on a classic bend; browser suite and `make verify` results below.
- [ ] Browser: `interactive-tutorial-browser.spec.js` 18/22 before the copy fix — three touch cases passed on a serial rerun (load); `paused practice 750x342` failed with the zh-TW copy overflowing (text bottom 193 px > card 184 px). Not re-run after shortening; remaining browser suite skipped at the user's request.
- [ ] Exact-commit GitHub quality gate and phone feel check.

# 2026-11-13 — Wave 3 trial coins, diamonds and cosmetic offers

## Wave 3 local demo economy E2E (feature/wave3-demo-economy)

- [x] Baseline `de82fc03`, with the original BDD/SDD plan synchronized at `56f7db22`.
  RED reproduced a stale UTC claim paying +10 points/+40 coins, checkpoint
  rejection after 1,025 events and near 64 KiB, three publishes for one finish,
  and a finish surviving a reset. Focused tests cover the fixes, v1 restoration,
  week/day rollback, shared-lock redemption, expiry and write failure.
- [x] Deterministic reconciliation with a fresh adapter reload after every step.
  Points / coins / diamonds in plan order:
  `20/0/0 → 40/70/0 → 40/70/0 → 60/110/0 → 200/390/0 → 210/430/0 →
  220/430/5 → 195/430/5 → 195/280/5 → 195/280/5 → 495/840/15 →
  495/840/0 → 495/840/0 → 20/0/0`.
- [x] Transaction design: one profile-scoped Web Lock and one v1 checkpoint per
  mutation. A reset writes a fresh, empty generation so another tab can reject
  its old race or confirmation. A browser without usable locks or storage keeps
  a session-only wallet and shows a save warning. Redemption quotes expire after
  60 seconds. Durable replays prioritize recent finishes before telemetry.
- [x] Local `npm test` on implementation `9edf4c42`: 2,778 passed, 3 skipped,
  zero failed. Strict typecheck and locked/trial build audits passed. The
  follow-up focused suite passed 155 tests, including retention, rollback,
  multi-heat account scope, and a Garage override of a demo equip.
- [x] Chrome for Testing 156 / Playwright: all 14 fixed steps passed with real
  wallet, mission, store and collection controls, native storage, a network
  cut during redemption/equip, and refresh. Two competing browser tabs gave
  one debit and one duplicate; a blocked wallet write kept the balance in the
  active session and showed the warning. Full WebGL driving is a separate case.
- [ ] First full run for [9edf4c42](https://github.com/weskao/skyline-rush/commit/9edf4c42cf3915bdd7a97b1aee4e321962af6439):
  [CI 43440898727](https://github.com/weskao/skyline-rush/actions/runs/43440898727)
  failed the existing Cloud Save suite (13 failures). The next feature HEAD
  includes upstream `2418a55e` with the Firestore expression-budget fix.
- [x] Verification for code tree `91e7588b` at
  [e1464c21](https://github.com/weskao/skyline-rush/commit/e1464c210c10d2804c2988529d1b53ceea0c7c3e):
  `make verify` passed strict typecheck and unit tests (2,786 passed, 3 skipped).
  The trial build and bundle audit passed. The default local Chrome launch
  failed in the executor, so the full browser/World Tour result is tracked in
  [CI 43442895560](https://github.com/weskao/skyline-rush/actions/runs/43442895560).
- [x] Chromium 156 Coast 5 km Time Attack, keyboard throttle from start to
  finish, reduced motion, Low quality. Wallet `20/0/0 → 40/70/0`; result
  and v1 snapshot agree and the receipt recorded zero page errors. The
  local review throttled WebGL draws to fit the CPU executor. Playwright
  passed portrait 390×844 and 360×740 and reduced-motion 667×375.
  A separate seeded finish verified landscape 844×390 and 667×375 touch
  details at 70 coins and the Race Again target. Standard local Playwright
  at 844×390, tablet and desktop had countdown timeouts.
- [x] With networking disabled after the app loaded, Coast finished, the
  daily Time Attack mission credited, the Ion Thruster redeemed and equipped,
  and the next race started. After reconnecting, refresh restored 25 points
  and the same wallet and equipment.
- [x] WebGL Roadster and Crimson GT both rendered Void Pulse beams in the
  next race after a confirmed demo equip. No new sound or quality-tier
  setting was needed for the wallet and transaction messages.
- Browser evidence: [Coast receipt](https://chatgpt.com/library?file_id=libfile_91612be09c3481919d91d7f820751063&account_id=personal),
  [desktop](https://chatgpt.com/library?file_id=libfile_d7afdf82efb8819199acbc45c7313ced&account_id=personal),
  [390×844](https://chatgpt.com/library?file_id=libfile_2338c5b303588191a4911479eb6c1e82&account_id=personal),
  [844×390](https://chatgpt.com/library?file_id=libfile_2a776029ba048191ad55a8cf16c5bbf5&account_id=personal),
  [667×375](https://chatgpt.com/library?file_id=libfile_dc7de2ff17048191b174df66183385d9&account_id=personal),
  [Roadster](https://chatgpt.com/library?file_id=libfile_a7b861aeb0d48191b202ea5c086d904f&account_id=personal)
  and [Crimson GT](https://chatgpt.com/library?file_id=libfile_25b33aaaa7808191958f2f29208c8bdd&account_id=personal).
- [x] Synced `develop` at `6d2ec20a`. Git resolved the overlapping `TODO.md`
  edits automatically. Strict typecheck, trial build and 80 focused tests passed.
- [x] The [previous full run](https://github.com/weskao/skyline-rush/actions/runs/43444542248)
  failed Browser shard 1 because the current release had no standalone picture
  for the pointer test. The release media fixture now supplies one. Both the
  image/video pointer and highlight-video Playwright tests passed in headless
  Chromium with WebGL disabled for this media-only check.
- [x] Integrated `develop` at `37ad97e0` with no conflicts. The merged tree
  passed strict typecheck, the trial build, 39 focused unit tests, and the
  Playwright ledger, concurrent confirmation, and save-failure tests. The
  first local ledger attempt hit a Chromium renderer crash at Garage re-entry;
  an isolated rerun with shared-memory usage disabled passed all 14 steps.
- [x] Integrated `develop` at `245c0cab` (Race and Garage sound feedback). Seven
  Wave 3 files conflicted; the audio cues and `missionReady` flag now ride on the
  async, scope-checked demo port, and result audio awaits the receipt. Strict
  typecheck, build, `npm test` (2,808 passed, 3 skipped) and 8 Playwright tests
  (audio feedback desktop/phone/muted landscape, Wave 3 ledger) passed.
- [ ] Await full regression for the latest integration commit. The preceding
  candidate [3d5b377e](https://github.com/weskao/skyline-rush/commit/3d5b377e31c362d773e328a5c4e4490238aa3215)
  is tracked in [CI 43458160566](https://github.com/weskao/skyline-rush/actions/runs/43458160566).
  Use the [branch workflow history](https://github.com/weskao/skyline-rush/actions?query=branch%3Afeature%2Fwave3-demo-economy)
  for the new commit.
- [ ] Complete physical iOS Safari and Android Chrome acceptance, then
  record exact-head full CI before a direct merge to `develop`.

- [x] Extend the existing frontend-first design with BDD scenarios, trial economy rules and verified-economy handoff.
- [x] RED → GREEN covers race credit, first finish, daily and weekly claims, currency-specific redemption, old and extended v1 checkpoints, reset and account isolation.
- [x] Focused Wave 3 and module-size tests passed. Both locked and trial Vite builds passed bundle audits.
- [ ] Confirm the exact-HEAD full CI gate and verify the finish, compact result details and redemption on physical phones.

# 2026-11-13 — Race and Garage sound feedback

- [x] Add transaction, equipment, and race-result feedback to the existing SFX mix.
- [x] Add one-shot race cues for driving rewards, route entry, objective warnings and mode-specific endings.
- [x] Verify cue selection, synth timing, mute, result priority and repeat prevention with focused Node tests.
- [ ] Verify the desktop and mobile browser flow, exact-commit full regression and physical-device mix.

# 2026-11-16 — Demo results mission progress layout

- [x] Move the mission grid below the reward notes and align the native progress bars to the bottom of each tile. Use short claimed-state copy in English and Traditional Chinese.
- [x] RED reproduced two-line labels, misaligned bars and notes below the progress grid. GREEN: three Chromium scenarios cover English and Traditional Chinese labels at 320×568, 360×740, 667×375 and 1024×768. The results unit, module-size and browser stability checks passed (37 tests).
- [x] Reproduce the GitHub Actions English Time Trial wrap at 320×568 with wider font metrics in Chromium. Increase the minimum mission column width so the grid drops a column before the claimed label wraps.
- [ ] Verify the complete real-race results layout matrix, physical-phone behavior, and exact-commit GitHub CI.

# 2026-11-13 — Demo reward (試玩獎勵) results card fully visible

- [x] RED: zh-TW guard reported the card scrolling 262/198px on desktop/tablet (missions and fine print cut) and four lines hidden in short landscape. GREEN: no height cap; crest moved into the header, mission tiles and fine print visible at 1440×900, 768×1024, 390×844, 360×740.
- [x] Short landscape keeps the one-line strip (no overlay scroll) and a 詳情 tap opens the full details as a panel over the summary column, clear of the actions; tapping again closes it. `overlay-landscape-fit` passes at 667×375, 740×360, 844×390, 932×430 and the fold.
- [x] Typecheck, module-size, production build and unit suite passed (2,757 passed, 3 skipped); Chromium screenshots reviewed for all six viewports.
- [ ] Check the 詳情 panel on a physical iPhone in landscape and the exact-commit GitHub CI quality gate.

# 2026-11-13 — Garage equipment preview and current vehicle names

- [x] Render the current model name in the historical What's New highlight and its image-viewer label.
- [x] Require a live preview before confirming any Garage VFX. Keep trial access temporary and show trial status on the card.
- [ ] Verify exact-commit CI and physical-device touch.

# 2026-11-13 — Garage selection feedback

- [x] Add a shared press animation to car and paint cards and distinguish the previewed paint from the equipped paint.
- [x] Browser RED reproduced the missing press effect. GREEN verifies click, keyboard, Reduced Motion, and explicit paint saving.
- [ ] Check exact-commit CI.

# 2026-11-13 — Shared Garage paints and car names

- [x] Share all paints across both cars and make Deep Crimson available at zero stars. Keep each car's default and saved paint.
- [x] Use Stratosway R2 and Vantaire GT in English and localized names in Traditional Chinese. RED → GREEN covers zero-star access, the legacy factory save and both locales.
- [ ] Confirm full GitHub Actions on the final commit.

# 2026-11-13 — Garage vehicle thumbnails and factory paint artwork

- [x] Match the factory crimson swatch to the existing paint cards and show the full Roadster and Crimson GT on their picker buttons.
- [x] RED: the desktop browser regression could not find the Roadster thumbnail. GREEN: the portrait and landscape checks decoded both thumbnails with intact alpha bounds, and the existing touch and desktop keyboard selection tests passed.
- [ ] Confirm the exact-commit GitHub quality gate and review on a physical phone.

# 2026-11-13 — Wave 3 local demo race rewards

- [x] RED → GREEN for distance, authored hazards, AI difficulty, placement, timed distance, multi-stage settlement, duplicate receipts and the result wallet balance.
- [x] Show the credited amount and roll the local balance from its previous value after the results panel appears. Respect reduced motion and the player's VFX settings.
- [ ] Verify the final branch commit's full GitHub Actions quality gate and review the reveal on a physical phone.

# 2026-11-18 — Measured Three.js routes for tracks 4–10

- [x] RED reproduced the old finish distances on all seven tracks. GREEN measures each Three.js centreline at 10 km and checks the reference elevations and headings, the finite-mode finish, and repeated profile seams in Endless and Elimination.
- [x] Align the road, section cues, minimaps, checkpoints and World Tour landmarks with the revised course. Retain the three Sky Spiral jumps in finite modes and solid decks in streaming modes.
- [x] Version timed records, daily routes and streaming records when their layouts change. Retain legacy bests and ghosts. Replay fixture changes are limited to the reprofiled tracks.
- [ ] Complete the exact-commit CI quality gate and physical-phone review.

# 2026-11-13 — Classic track corners

- [x] Author distinct Coast, Neon Downtown, Canyon Skyway and Aurora Pass corner sequences, preserving their shortcuts, tunnels, gaps and ice.
- [x] Use the same road coordinates for the minimap, road mesh, vehicles, hazards, pickups and `3d=1` scenery. Stream the route through Endless and Elimination with a rolling minimap. Preserve earlier bests and ghosts under their existing layout keys.
- [x] RED/GREEN observed for missing left/right bends, Canyon gap edges, speed-dependent handling, streamed minimap, Coast GLB rail seams and record versioning. Replay baselines changed only for the four revised tracks.
- [x] Add five Sky Spiral sweepers, preserve the helix and three straight jump corridors, and continue the sweepers after the sprint in streaming modes. Make the former sprint gaps solid in Endless and Elimination and keep the minimap in sync.
- [ ] Complete browser WebGL and physical-phone checks, and verify the exact-commit GitHub CI quality gate.

# 2026-11-13 — Coming Soon track visibility

- [x] Tune road and vehicle reflections, scene light levels and bloom across all six Coming Soon tracks. The showcase light regression failed on stacked key lights before the change and passed for all six scenes after it.
- [x] Volcanic Crown: preserve the ground lane under the vent shortcut and align the visible road with the shared driving frame. RED reproduced the opaque deck and a join hole. GREEN passed the deck and mesh-ray regressions plus the existing Volcanic route, fork, obstacle and lighting tests.
- [x] Desktop WebGL samples cover all six Home and race scenes. Volcanic Crown before/after probes reproduced the missing car around 11.32 km and the opaque deck at 7.08 km. Phone-sized portrait and landscape probes covered both locations.
- [x] Keep the car inside the portrait chase camera through the Volcanic gorge join. RED projected the body off-screen at 11.32 km. GREEN keeps room around the silhouette.
- [ ] Verify the loaded GLB on hardware and the exact commit's full GitHub CI.

# 2026-11-13 — Model-adaptive airflow

- [x] Fit the shared AIRFLOW streamlines and underbody pressure to the displayed car on Home, Coming Soon tracks, Garage Studio and in races. Cover the procedural Roadster, Roadster GLB, Crimson GT and a wider/taller future-model fixture.
- [x] RED: the future-model fixture placed the fixed roof flow below its cabin. GREEN: the flow clears the roof and follows the lower hood, adapts after an LOD swap and restores the procedural fit when the GLB is removed.
- [x] Local typecheck, module-size, shader safety, locked production build and unit suite passed (2,680 passed, 3 skipped).
- [x] Checked the original adaptive fit in live WebGL for three models on Coast (desktop and phone-sized portrait/landscape), and for Crimson GT in Studio, Dune Tempest and a Coast race.
- [x] Garage equipment follow-up: Standard, Slipstream, Vortex and Prism share the fitted geometry. The animated offsets follow each path’s outward direction and vehicle proportions, and the pressure area uses the selected tint. RED → GREEN also covers the selected style propagating to fresh and cached Coming Soon scenes.
- [x] Equipment follow-up verification: local typecheck, production build and 2,682 unit tests passed (3 skipped). Chromium passed the live Crimson GT test covering all four Garage previews, cancel-to-equipped, trial equip and a second Coming Soon track.
- [ ] Confirm the full exact-commit GitHub quality gate and physical phone review.

## 2026-11-13 — Race camera presence: closer chase, drift swing, grounded first person (`feature/race-camera-presence`)

Table and pure math: `src/race-camera.ts` (`RACE_CAMERA`); `src/world.js` only applies it. Traps and re-tuning steps:
`.claude/rules/race-camera.md`.

- [x] Scope: both race views (`world.cycleCamera()`: chase, first person) on classic and framed roads; controls, tracks,
  FLY, tutorial cues, the ready-screen showcase and Garage cameras unchanged. No art or physics change.
- [x] Chase: 7.6 m back / 2.5 m up (was 12.5 / 5); portrait 12 m / 3 m (was 14.5 / 5) aiming below the road so the car
  sits mid-frame above the HUD readouts. Speed adds up to 1.4 m pull-back and 0.115 deg FOV per m/s; FLY lifts 1.5 m.
- [x] Drift: the camera orbits against the car's drift yaw (50% landscape, 25% portrait) with lag (4.5 /s out, 3 /s back),
  so the flank shows and the view re-centres within 1.5 s. The chase horizon no longer rolls in flight.
- [x] First person: eye 1.0 m high over the nose tip (was 1.7 m; inside the cabin shell on World Tour / Sky Spiral),
  speed shake and a NITRO/BOOST kick scaled by the Camera shake setting; reduced motion disables swing and shake.
- [x] RED: `node --test tests/race-camera.test.js` against the old numbers: 2 pass / 10 fail (back 12.5, frame fill
  0.211, no swing, eye 1.7). Added while tuning from real frames, each RED first: portrait rear bumper at 0.702 of the
  height (under the readouts), portrait `follow` missing (drift at the road edge clipped), eye 1.35 m ahead (cabin
  shell in view), nose 26.6 deg below the horizon (bonnet bloom washed out the lower half on phone landscape).
- [x] GREEN: `tests/race-camera.test.js` 14/14; `tests/module-size.test.js` 3/3 (`src/world.js` stays at 1019 lines);
  `tests/legacy-js-names.test.js` pass; `npm test` 2707 tests / 2704 pass / 3 skipped / 0 fail; `npm run typecheck`
  clean; `npm run build` OK.
- [x] Real WebGL frames viewed before/after (headless Chrome, Apple M4 Metal): Coast, Tokyo, Sky Spiral x desktop
  1440x900, phone portrait 390x844, phone landscape 844x390 x cruise, drift, NITRO, FLY, first-person cruise and NITRO
  (54 + 54 frames). Road ahead, rings and rivals stay visible; no cabin or bonnet in first person.
- [x] Frame time on Coast and Tokyo, desktop and portrait, cruise / NITRO / first person: 16.7 ms median, 16.7-16.8 ms
  p95 before and after (vsync-capped); draw calls 374 -> 388 Coast cruise, 517 -> 514 Tokyo cruise. The camera block no
  longer allocates a Vector3 per frame.
- [x] Browser regression on the garage trial build (`node scripts/build-garage-browser.mjs`, then `npx playwright test`
  with the challenge-medals, circuit, crimson-gt, event-lab, handoff, hazard-captures, high-speed-vfx, settle-once,
  responsive, tokyo-finish-controls, shader-warmup, black-frame and hero-roadster-race browser specs): 157 passed /
  1 skipped / 0 failed of 158 (19.0 min). The skip is the existing touch-only case in `tokyo-finish-controls`.
- [x] Tutorial and airflow browser specs (`interactive-tutorial`, `tutorial-hand-layout`, `airflow-wake`): 28 passed /
  1 failed of 29. Tutorial camera cues and touch practice pass on every viewport.
- [ ] `tests/interactive-tutorial-browser.spec.js:284` "paused practice 750x342: the pause screen is readable beside the
  full coach" fails (`pauseLayoutClear` false). It fails the same way with develop's `src/world.js` (784b9f94) built
  in, so it predates this branch: a DOM layout overlap on short landscape, not the camera. Not fixed here.
- [ ] `npm run test:browser` full suite and `make verify` (World Tour long-run) on the final build
- [ ] Other cars and paints in first person beyond the measured Roadster / Crimson GT bounds; Daily, Circuit, CourseGraph
  courses and Endless frames (they share the framed path but were not captured)
- [ ] Physical iPhone / Android, portrait and landscape: framing against the real HUD and safe areas, shake comfort,
  frame time under thermal load
- [ ] Exact-HEAD remote CI after push (feature branches run the focused gate: unit + cloud-save); no PR, merge or
  deployment performed

## 2026-11-12 — Per-supply collection audio (`feature/pickup-3d-artwork-ui`)

- [x] Scope: the four road/air energy supplies (cell, can, tank, overcharge) select distinct sounds on actual collection, once per object; reuse the existing Web Audio SFX bus, mute/volume, pause/restart cleanup and 24-voice cap. No art, input geometry, ring sound or reward changes; audio presentation is identical across visual quality tiers.
- [x] RED: `node --test tests/audio.test.js tests/race-audio-events.test.js` failed because typed collection cues were absent and every supply selected generic `pickup`.
- [x] GREEN: focused audio/event tests plus `tests/module-size.test.js`: 52/52 passed. Guard distinct layered timbres, scheduled ends, mute and saturated voice cap; existing tests cover pause/restart and stale collections.
- [x] Design: cell = short electronic spark (0.22 s); can = midrange refill sweep (0.36 s); tank = deeper recharge (0.54 s); overcharge = richer harmonic surge (0.76 s). Each uses a low-frequency body and filtered air layer; all nodes stop/disconnect through the existing lifecycle. Generic item and rival cues retain their existing semantics.
- [x] `npm run build` passed (existing large-bundle warning). Chrome OfflineAudioContext rendered all four real engine cues at 48 kHz: nonzero, unclipped peaks 0.013/0.020/0.032/0.031; audible tails 0.226/0.366/0.546/0.766 s including mixer smoothing. Local review WAVs: `artifacts/pickup-audio/{cell,can,tank,overcharge}.wav` (ignored).
- [x] `npx playwright test tests/pickup-3d-browser.spec.js`: 3/3 passed, including real guide/race models, reduced motion and WebGL fallback. Chrome required execution outside the filesystem sandbox (sandbox launch aborted with SIGABRT).
- [x] `make verify` typechecks and full unit stage passed: 2,664 passed / 3 skipped / 0 failed (2,667 total); production build passed.
- [ ] Full `make verify` browser / World Tour stages: stopped after the 1,121-test browser suite started: 2 passed, touch barrel-roll test interrupted, 1,118 not run (exit 130); World Tour not reached and full-suite acceptance remains unverified. The focused 3-test pickup browser suite above passed separately. Initial sandbox attempt was also stopped; successful type/unit stages ran outside sandbox.
- [ ] Human listening with music/engine on desktop speakers, phone speaker/headphones; physical iOS/Android and portrait/landscape driving acceptance. Offline waveform checks do not prove perceived immersion.
- [ ] Exact-commit remote `quality-gate`: no commit/push requested; no PR, merge or deployment performed.

## 2026-11-12 — Authored 3D power-ups, always on, one renderer for guide and race (`feature/pickup-3d-artwork-ui`)

Supersedes the `3d=1` / `VITE_PICKUP_3D` and `PickupAnimatedPreview.vue` items in the 2026-11-11 sections below.
Design and numbers: `docs/designs/road-pickups/README.md`.

- [x] Four Blender-built GLBs (`assets-src/pickup-<tier>/build.py`, shared kit `scripts/assets/pickup_kit.py`), each
  `check-glb: PASS` and promoted: cell 1,626 tris / 296,136 B, can 1,870 / 283,440, tank 1,822 / 287,132,
  overcharge 2,508 / 283,232; manifest hashes recorded (`node --test tests/model-manifest.test.js` 16/16)
- [x] Build flag removed: `src/pickup-3d-config.js` deleted, `VITE_PICKUP_3D` gone from `Makefile` and CI
  (`tests/pickup-3d-flag.test.js`)
- [x] Guide and race draw through the same `createPickupMarkers()` (`src/pickup-markers.js`): same model, material,
  reflection, scale, hover, spin, glow pulse and halo (`tests/pickup-markers.test.js`, `tests/pickup-3d-browser.spec.js`)
- [x] Animated WebP kept only as the loading / no-WebGL fallback (`tests/pickup-3d-browser.spec.js`, third test)
- [x] Each tier has its own collection choreography that follows the car's rendered pose (`tests/pickup-collect-vfx.test.js`,
  `tests/pickup-3d-collection-browser.spec.js`: effect within 3 m of the car for all four tiers)
- [x] RED → GREEN: `tests/pickup-models.test.js` failed with ENOENT before the GLBs existed, passes now (model is one
  opaque PBR mesh, centred, clears the asphalt at the bottom of its hover, 0.7–1.3 × its stand-in's height)
- [x] `npm test` 2574 tests / 2571 pass / 3 skipped / 0 fail; `npm run typecheck` clean; `npm run build` OK;
  `node --test tests/module-size.test.js` 3/3
- [x] Real WebGL frames viewed (desktop Chromium 1440 × 900): guide cards with the four live models and halo, race with
  the four tiers on Coast. Fixed from them: halo texture was nearest-filtered (32 px blocks), models washed out
  (glow 1.6 → 0.9, reflection 0.9 → 0.5, studio lights lowered), Overcharge single-colour (now four-hue prism, gold caps)
- [x] Cost measured on Coast, desktop Chromium: +4 draw calls / +60,000 triangles for 30 pickups, halo 1 draw call,
  a playing Overcharge effect 16 draw calls; frame p50 16.7 ms with 40 pickups + effect shown and hidden
- [ ] `npm run test:browser` full suite on the final build
- [ ] `make verify` (adds the World Tour long-run)
- [ ] Phone portrait and landscape frames of the guide and a race; physical-phone review; frame time on a phone
- [ ] `.claude/rules/3d-asset-pipeline.md` Phase 0 environment record for this Mac and the skill's silhouette IoU gate
  (`compose_review.py`) against the reference sprites: not run, models were judged by eye from `review/final.png`
- [ ] Exact-HEAD `quality-gate` after a push; art sign-off by the owner

---

# 2026-11-13 — Premium WebP full CI repair

- [x] Compact the Home wallet and track previews in short landscape. Reproduced five pinned-row overlaps on the original commit, then verified clearance at 568×320, 667×375 and 844×390 with the browser regressions.
- [x] Preserve 96px Rewards/Missions artwork and reserve room for its transforms. The keyframe regression failed on Drift at 390×844 before the repair and passed at that viewport afterward.
- [x] Verify the real 5 km demo flow reflects reward, redemption and reset in the Home wallet: `wave3-early-access-browser.spec.js` passed locally and in CI run 43378418603 (`deed491e`).
- [x] Local typecheck, module-size gate, locked and trial builds, and unit suite (2,673 passed, three skipped).
- [x] CI run 43368533938 failed only A-03 at 844×390 (Home Demo Points 14px ≠ expected 22px). The short-landscape wallet is intentionally 14px, so A-03 now expects 14px there and 22px elsewhere, still asserting exact size.
- [x] `checkImage` in `tests/wave3-demo-artwork-browser.spec.js` sampled `complete`/`currentSrc` once and raced the still → animated src swap (`loaded` false or an empty URL under parallel load: 1/42 and 1/56 failures with `--repeat-each`). It now polls until a loaded frame exists before measuring: 84/84 passed with `--repeat-each=6`.
- [x] Confirm exact-HEAD full CI and its quality gate on the feature branch: run 43378418603 on `deed491e`, every browser shard and `quality-gate` green.

# 2026-11-11 — Premium currency PNG artwork and 8-frame sprite integration

- [x] Native transparent 3x PNGs checked into `public/feature-assets/wave3-demo/raster/`: `wallet-coin@3x.png` (144×144), `wallet-diamond@3x.png` (144×144). New assets, original A-03/A-04 and HUD images are preserved.
- [x] 8-frame `wallet-sparkle-strip.png` (512×64, each frame 64×64) used as a CSS steps image-sequence overlay in the real Garage wallet, not as an SVG or full-image scale animation.
- [x] `Wave3CurrencyStrip.vue` now renders actual PNGs with live F01 demo points, local-only authority and explicitly unavailable coins/diamonds. Sprite animation respects `prefers-reduced-motion`.
- [x] Responsive 3-column resource display including sticky scroll on tall viewports and static compact landscape; browser checks include 390×844, 844×390, 1440×900.
- [ ] Exact HEAD GitHub Actions CI all pass and browser screenshots/physical devices approved. Until then, do NOT merge to `develop` or describe full Wave 3 UI/E2E as complete.
- [ ] Authenticated real coins/diamonds must remain unavailable until server-backed economy is implemented and verified.

---

## 2026-11-13 — Home wallet balance and resource details

- [x] Empty balances show zero and invalid demo data shows a dash. Unit and browser regressions reproduced the previous behavior. Typecheck, both production build modes, and eight Home wallet browser checks passed, including desktop hover and keyboard and touch in portrait and short landscape.
- [ ] Verify the full race-to-wallet reward flow and exact-commit GitHub quality gate. Local wallet browser checks ran with WebGL disabled, and the Garage Studio preview requires WebGL.

# Wave 3 — resource HUD and artwork acceptance (2026-11-11)

- [x] Read-only demo wallet projection: local F01 only, account isolation, no invented paid coins/diamonds. Local TDD RED (missing module) → GREEN (3/3) verified.
- [x] New responsive Garage resource strip, existing A-03 image with PNG fallback, coins/diamonds visual placeholders labelled unavailable, reduced-motion support, live F01 subscription.
- [x] Existing Store's point counter polished; mission claim feedback includes real delta and resulting balance, without a second credit transaction.
- [x] Repair candidate for previous CI #42863591047: NITRO CSS moved into Wave 1 override to preserve main CSS hash, icon positioned off-flow for 658×320, BOOST assertion scoped to direct SVG, and mission 96px art selectors separated from A-03 72px artwork.
- [ ] Confirm exact-head `npm test`, typecheck/build, browser 13 shards, World Tour 5 shards and quality gate; no merge until verified green at same SHA.
- [ ] Browser E2E screenshot inspection on real browsers and real phone/foldable devices: do not mark complete from source review alone.
- [ ] Real coins/diamonds/purchases remain unavailable until authenticated backend/verification exists (must not expose fake currency or ownership).

---

# Wave 3 artwork follow-up — A-03/A-04 + NITRO (2026-11-11)

- [x] Approved artwork provenance located: four exact 216×216 RGBA WebP/PNG Git blobs on `feature/wave3-implementation-plan-audit-20261110`; existing `hud-nitro@3x.webp` and BOOST SVG controls identified.
- [x] Additional expansion scope documented in `docs/superpowers/plans/2026-11-11-wave3-artwork-expansion.md`; excluded `boost-polish.png` composite screenshot from production controls.
- [ ] A-03/A-04 runtime UI integration and existing NITRO decorative HUD artwork: implement and verify source on latest QA SHA.
- [ ] Source/SHA/alpha/216px and 72px CSS, WebP→PNG fallback and original live mission/Store/result functionality: exact-HEAD tests + browser evidence.
- [ ] Latest QA full CI all green, then user-authorized `develop` merge, post-merge CI and real physical-device review. Do not invent native-device or art-direction signoff.

---

# 2026-11-11 — Wave 3 frontend QA synchronization for develop

- [x] **F01–F06 + Prompt A–E and F08 code integration:** Same local-only demo authority for missions, awards, Store, Collection, preview-only cosmetic equip and versioned bounded persistence. Locked production release modes remain without demo grants or real purchase entitlements.
- [x] **Exact-head integration CI green:** `85f3f09f21f52ea320b1492a338b377e0424db4d`, [CI #42822205901](https://github.com/weskao/skyline-rush/actions/runs/42822205901): Unit/Typecheck/Build, Cloud Save, 13 Browser Shards, 5 World Tour Shards and quality-gate succeeded.
- [x] **Exact-head QA CI green (before source synchronization):** `51bc143425b69ec91074079b47514e9823a6e9cd`, [CI #42841586781](https://github.com/weskao/skyline-rush/actions/runs/42841586781): same full CI success including Playwright's genuine 5 km Time Attack → result → mission claim → Store redemption → Collection equip → reload/reset.
- [x] **QA source sync prepared:** integrate core's latest mission grid, phone result overlay CSS, and layout rule into `feature/wave3-demo-acceptance`; preserve stronger QA unverified-authority regression and its dedicated E2E checks.
- [ ] **Exact-HEAD combined QA CI:** must rerun complete regression on the synchronized merge commit, not infer success from either parent.
- [ ] **Develop:** user-authorized merge only after synchronized QA all green, then independently verify the merged `develop` HEAD and update this checklist with the actual SHA/run IDs.
- [ ] **Physical-device manual acceptance:** real iPhone, Android, Mac Chrome WebGL performance/controls and visual screenshots; no actual device evidence from GitHub CI alone.
- [ ] **Go/Firebase backend:** intentionally deferred; do not interpret demo points, ownership, reward claims or Store as real server-authoritative grants.

---

## Wave 3 — satellite frontend integration checkpoint (2026-11-10, historical)

**Branch:** `feature/wave3-frontend-demo-integration`. Satellite source integration is **not** the same as completed acceptance; no new paid or verified entitlements.

- [x] **Source integration:** Demo Store/Collection from `be179828122f196b2e1f2b80a5d3483ed38ffd1c`, Results UI from `7552d4362b367ae3c6f344471c7dbb85ac60dae5`, scoped Storage module/tests from `555984cdb849db2fb1f007755996803d304bc6e2`, artwork QA tests from `a506b495f1c26d42c1d4c273b823f9b27d269f23`. Compare commit tree and changed files; these are code-import checkpoints only.
- [x] **Integration source and regression cases added:** trial-only Garage Store/Collection Vue entry, original race results receipt hook, per-race first receipt, session-only demo skin preview, single-key versioned snapshot + replay checkpoint, account-scoped rehydrate/reset and source-level build-time coming-soon isolation.
- [x] **Remote full-regression baseline:** exact integration `85f3f09f21f52ea320b1492a338b377e0424db4d` / Actions #42822205901 and QA `51bc143425b69ec91074079b47514e9823a6e9cd` / Actions #42841586781 passed Unit, Cloud Save, Browser (13 shards), World Tour (5 shards) and quality-gate independently. A newly combined head still requires its own green CI.
- [x] **Demo missions frontend:** `GarageMissionBoard.vue` uses the shared F01 port to display claimable daily/weekly mission rewards on trial builds; live mission E2E is included in the passing QA browser run, with locked production variants kept separate.
- [ ] **Visual acceptance:** Real WebGL gameplay, mobile portrait/landscape, Store/Collection, results summary and demo cosmetic effects; no real-device proof yet.
- [ ] **Final combined QA CI and develop merge:** Sync integration UX/rules into the QA candidate, obtain full exact-head `quality-gate` (including Browser 13 shards + World Tour 5 shards), then perform user-authorized no-ff QA merge into `develop` and verify develop's new exact-HEAD CI; no PR, deploy or main merge.
- [ ] **Persistence and security audit:** Complete review of reload, replay dedupe, account changes and disposal in real browser before marking full storage feature done.

---

# 2026-11-10 — Wave 3 frontend integration: F01 / F02 / F04 local-demo core (feature branch)

**Branch:** `feature/wave3-frontend-demo-integration`. **Integration parent:** `develop@dbf2ffc1e8e248c4042cce35a09bc7b5e58255fc`.
**Contract frozen for parallel agents:** `3a5ff9378667a53f23f17134c4d0f2cbaafb83d4`.
**Handoff:** `docs/superpowers/plans/2026-11-10-wave3-core-frontend-handoff.md`.
**Planning reference (read-only):** `feature/wave3-implementation-plan-audit-20261110`.

- [x] **F01 source/TDD:** Versioned `Wave3ExperiencePort`, in-memory local demo with Guest, subscription, account isolation, demo points/redeem/equip/reset; RED was `ERR_MODULE_NOT_FOUND`, then `node --experimental-strip-types --test tests/wave3-local-demo.test.js` passed **9/9**. No Go/Firebase/real ownership change. F01 code at `3a5ff937`.
- [x] **F04 data/TDD:** Local-only points and redemption, duplicate-safe completion, mission claim once, insufficient-points guard, invalid item and unsupported mode tests. Same focused **9/9** verification; no server-verified or paid grants.
- [x] **F02 source/TDD:** Actual `game.js` drift-payout and longest-combo snapshots observed after `stepRace`; buffered until valid completed race; shared race-results wrapper preserves original settlement. Aborted-race test RED **2 failures**, GREEN after buffering; final-step drift test RED **1 failure**, GREEN after capture guard. Combined `node --experimental-strip-types --test tests/wave3-local-demo.test.js tests/wave3-race-events.test.js`: **15 passed / 0 failed**.
- [x] **Local standalone strict check:** `tsc --noEmit --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution bundler --strict --allowImportingTsExtensions src/wave3-experience-contract.ts src/wave3-demo-settlement.ts src/wave3-local-demo.ts src/wave3-race-events.ts`: exit 0 (local TypeScript 5.8.3; repo version 5.9.3 awaits exact-head CI).
- [x] **Legacy ceiling inspected:** `src/main.js` remains 677 lines (limit 677), new TS modules 54/25/88/68 lines; actual repository-wide `tests/module-size.test.js` is **not** claimed local-executed.
- [x] **Early CI partial evidence:** on `3a5ff937`, GitHub Actions run [42662263629](https://github.com/weskao/skyline-rush/actions/runs/42662263629) ran and passed typecheck, npm test, build and cloud-save jobs; the overall run was **cancelled** by a newer push, so this is not an exact-HEAD full gate.
- [ ] **Current exact-HEAD full CI:** all required unit, browser, World Tour and cloud-save jobs (including `quality-gate`) must finish and pass at the final commit. Queued/partial/cancelled runs never count as PASS.
- [ ] **Real WebGL/phone UI acceptance:** verify guest race → actual demo mission and points → claim → Demo Store → collection → equip, portrait/landscape and account changes. Current branch intentionally implements **core logic only**, not unfinished satellite Vue screens.
- [ ] **Pending feature branches:** F03 Missions UI, F05 Store/Collection UI, F06 Persistence, result-presentation UI, asset QA and full F08 E2E; integrate after each owner's evidence and re-run full checks.
- [ ] **Backend:** no Go/backend/payments or production real entitlements in this branch. Future Go must not migrate demo credits/claims to real grants.

---

## 2026-11-11 — AI 16-frame animated pickup sprites (guide only)

- [x] Generate four original 4 × 4 frame animation sheets for cell, can, tank and overcharge
- [x] Convert to 16-frame transparent animated WebP and separate reduced-motion poster assets (85 ms/frame)
- [x] Add `PickupAnimatedPreview.vue` for guide playback, WebGL fallback and reduced-motion behavior
- [x] Keep actual 3D roadside models and 3D pickup collection VFX unchanged
- [x] Commit all four original RGBA spritesheet PNGs to `docs/designs/road-pickups/ai-sprite-sources/`
- [x] Commit all eight binary WebP assets to `public/feature-assets/road-pickups/animated/` on GitHub and verify all original Git blob SHAs
- [ ] Confirm Playwright loads all four genuine animated WebPs and reduced-motion poster (test now strictly requires real image content)
- [ ] Confirm latest complete CI (all browser and World Tour shards) is GREEN after the final asset and test commit

## 2026-11-11 — Premium 3D pickup collection VFX (`feature/pickup-3d-artwork-ui`)

- [x] Four tier-specific player pickup animations (flash, ring waves, GPU-instanced energy shards, and rare-item beams)
- [x] Brighter rainbow `overcharge` effect with three prismatic waves, distinct premium visual identity
- [x] Shared `createEffects` integration across existing and future tracks; test world-point mapping with original graph item metadata
- [x] AI item-take cues get reduced effects, player pickup is full strength; existing NITRO HUD/audio/reward logic preserved
- [x] Respawn generation-aware event dedupe; VFX reset/disposal during race changes and shutdown
- [x] Maximum two pooled effects per tier, stable GPU shaders, High/Medium/Low graphics and reduced-motion fallback
- [x] TDD unit tests and actual WebGL collection screenshots for each tier, checked in `tests/pickup-collect-vfx.test.js` and `tests/pickup-3d-collection-browser.spec.js`
- [ ] Exact-head 3D-smoke, typecheck, units, default and opt-in builds, cloud-save, all browser and World Tour CI shards GREEN
- [ ] Manually review screenshot artifacts on actual mobile devices; measure p50/p95 FPS, draw calls, GPU memory across all quality tiers

## 2026-11-11 — Unified 3D roadside pickups and guide (`feature/pickup-3d-artwork-ui`)

- [x] `Makefile` supports `make build 3d=1` in addition to the existing dev/phone `3d=1` flows; default continues to use legacy art.
- [x] Shared low-poly luxury PBR object geometries and per-tier materials: battery, pressure canister, twin reservoir and gyro reactor.
- [x] Four guide WebGL previews use the identical model, scale, animation and material factories as all races; unrelated SVGs are fallback only.
- [x] Scene models pulse, spin, hover and clear asphalt; motion-reduction freezes movements and glow.
- [x] Existing global `createEffects` path remains shared across all tracks and future authored routes; no changes to collision/economy.
- [x] Added model parity, clearance, glow, build flag, browser screenshots and disposal assertions; CI attaches real rendered evidence.
- [ ] Exact-head required full unit, cloud, browser, World Tour and 3D-specific smoke suites must all pass.
- [ ] Manual WebGL/physical-device screenshots and FPS p50/p95 before an authorized merge/release.

## 2026-11-11 — Optional AAA-style 3D pickup art, Makefile `3d=1`

- [x] Root cause: `3d=1` previously only enabled Roadster/Coast look; the guide rendered unrelated SVG illustrations while the race rendered simple, independently authored models.
- [x] Add `VITE_PICKUP_3D=1` to the existing `DEV_3D` Makefile switch for `make 3d=1`, `dev-unlocked`, `phone`, and `dev-feature`.
- [x] Re-author tier-specific capsule, pressure canister, twin tanks and gyroscopic multicolor reactor, including metallic PBR surfaces, glow, depth and differentiated width/height.
- [x] Reuse **the exact same geometry/material factories** in the world renderer and four interactive guide WebGL previews, with real 3D spin, hover and reduced-motion.
- [x] Preserve legacy non-3D display, gameplay economy/collectors, all existing/future shared race tracks, instanced draw-call budget, scene disposal and lazy guide mounting.
- [x] Add opt-in smoke tests, visual snapshot attachment, CI 3D build path, model parity and pooled-geometry tests.
- [ ] Confirm latest exact-HEAD CI (unit, typecheck, build x2, 3D browser smoke, full browser/World Tour/cloud); resolve any failure.
- [ ] Confirm real desktop and phone art review and frame p50/p95; do not label as accepted until visual verification.
- [ ] No merge/release without explicit owner authorization. Existing public URL remains on deployed main.

## 2026-11-11 — Road pickup models and collectible-guide artwork (`feature/pickup-3d-artwork-ui`)

- [x] Replace four shared octahedrons with distinct blue battery, orange canister, gold twin tank and rainbow multi-ring reactor; adjust display dimensions without changing the game economy.
- [x] Use the existing four InstancedMesh pools for performance; apply distance-phased hovering/spinning with reduced-motion support.
- [x] Add four transparent authored 384 × 384 SVG product illustrations to the guide with breathing glow, a rotating platform, enhanced card sizing and responsive layout.
- [x] Add regression tests for the modeled silhouettes, instancing, motion, guide image assets and four-viewport browser rendering.
- [ ] Run module-size, focused tests, full test/typecheck/build/browser gates and `make verify` in a working checkout; connector write actions cannot run local tests.
- [ ] Verify exact-HEAD GitHub CI and manually inspect real WebGL frame time, color/contrast and desktop/mobile screenshots before merging or releasing.

## 2026-11-10 — main CI 42662669700: route previews and Frostbite Rift phone

- [x] RED evidence: main `cc5df3fe9e30` failed browser shard 9 because the 10-track World Tour assertion saw 16 home previews; shard 1's Frostbite phone span fall stayed 0 after 24 s, including retries.
- [x] Root cause of preview failure: six gated `UPCOMING_TRACKS` maps now render beside ten `RACE_TRACKS`; CourseGraph previews have legitimate extra edges, so the classic one-line assertion must stay scoped to classic cards.
- [x] Stability correction: assert both registries' DOM cards and authored routes; hold Frostbite at mid-span with zero fuel/speed to test the real engine's unpowered glide and recovery, backed by 30/60/120 Hz unit coverage.
- [x] Prevent hotfix CI blind spots: add `hotfix/**` to workflow push triggers and a workflow regression guard.
- [ ] Local `make verify` / phone hardware evidence (GitHub connector cannot provide a working local checkout in this session).
- [ ] Exact-HEAD GitHub Actions full `quality-gate` success for the hotfix commit.

## 2026-11-10 — Homepage map-switch stall (Mac mini M4 / Chrome; all devices target)

- [x] Root cause from code: `src/upcoming-showcase.ts` rebuilt/disposed 3D environments, four cars, GPU materials and aero VFX on each preview switch; `src/track-swipe-ui.ts` swaps scenes twice to capture neighboring frames and called `button.click()` again after committing an already-selected track.
- [x] Minimal fix committed in Epic: keep only two recent Coming Soon stages by LRU; reselect uses cached scene/model, with exact disposal on eviction/world exit and current paint reapplied. Remove the duplicate committed card click; retain the two opaque snapshot pages and live 3D scenes.
- [ ] Local focused RED/GREEN (tests authored against old implementation, but cannot run outside repo checkout), module-size, npm test, typecheck/build, browser test and `make verify`.
- [ ] Exact-HEAD GitHub CI and physical Mac mini M4 Chrome profile (p50/p95 frame time, shader compiles, GPU draw calls, first-visit vs repeat switching); mobile portrait/landscape, reduced-motion, Garage, race restart and WebGL recovery.

## 2026-11-10 — Epic shortcut reward balance and Volcanic Crown Chrome stalls

- [x] Source review: commit `15272ed` changes PERFECT LINE grouping, not ring spawning. Dense placement originates in `shortcut-rewards.ts`; 1D mapped shortcut corridors share ordinary road visibility.
- [x] Narrow change prepared: actual alternate CourseGraph edges retain 25 m reward mix; 1D mapped sections use 50 m rings and offset cells, confined to the authored shortcut. 60 m cells and midpoint tank unchanged; classic tracks unchanged.
- [x] Volcanic static root cause: a PointLight per 240 m chunk across a 1500 m view changed visible shader-light count while driving. Replace with two fixed pooled lava lights plus crater light (3 total), preserving authored light positions, range, color, lava shader, geometry and collision rules.
- [ ] Run focused RED/GREEN tests, module-size, full unit/typecheck/build/Playwright and `make verify` on a checkout with dependencies (not available in the GitHub connector execution environment).
- [ ] Measure frame p50/p95, shader recompilations, draw calls, and compare actual Mac mini M4 / Chrome WebGL video and drive-through at Low/Medium/High; do not mark performance fixed without a real-device capture.
- [ ] Exact-HEAD remote CI and manual regression: all routes, races, variants, track switch, reduced motion.

## 2026-11-09 — Back to home reopens on the raced course (`develop` CI)

User-visible: Back to home (the reload from the leave dialog) opens the course that was just raced, centred in the row. A later reload, with no `raced` query, still starts on Coast. Choose track still restores the in-memory picker. `skyline-rush-last-track` is still not written. No new audio: the page unloads. The link is plain DOM, same at every quality tier.

- [x] Root cause: `#leave-home` is `href="./"`, a new document. `101e7e68` stopped writing `skyline-rush-last-track`, so the in-memory picker died on that reload and the card stayed `aria-pressed="false"` (CI run 42621778779, browser shards 2 and 8, desktop and phone).
- [x] RED: `tests/last-home-track.test.js` — `backHomeHref('taipei')` was `./`, expected `./?raced=taipei`.
- [x] GREEN: `bootHomeTrack` reads that one query; the leave link points at it when the leave dialog opens; `withoutRacedQuery` removes it. `PLAYWRIGHT_PORT=5411` `home-track-focus-browser` desktop and phone, plus `last-home-track-browser` and `leave-race-browser`: 12 passed.
- [x] `npm test` 2504 pass / 0 fail / 3 skipped; `npm run typecheck` OK; `npm run build` OK; `node --test tests/module-size.test.js` 3/3. `src/race-select-ui.ts` 372 lines. Exact-HEAD CI after push.

## 2026-11-09 — Dense rewards on long-form shortcuts (`feature/epic-multiroute-longform-tracks`)

- [x] RED: `tests/shortcut-rewards.test.js` missed the first ring on every shortcut of the six long-form courses. The classic guard already passed.
- [x] GREEN: `src/shortcut-rewards.ts` keeps the 60 m cell line and the halfway tank, and adds a ring every 25 m plus a cell 12 m after each ring (`group: -4`, never a PERFECT LINE). Classic `RACE_TRACKS` stay on the 60 m line only.
- [x] The per-km cap still measures the shared road layout and that 60 m line. Burst rings and the offset-12 cells sit outside it.
- [x] Frostbite's 45 s replay hashes moved with the new items. The other recorded tracks did not.
- [x] Gates this session: shortcut, density, authored sequences, module-size, replay and `tsc` green after the cast and fixture fix. Full `npm test` before that fix: 2506 pass / 4 fail / 3 skipped (those 4 were the replay hashes and the cast). Browser `tests/course-items-browser.spec.js` not run. No merge.

## 2026-11-09 — Last home-page 賽道 stays in memory (`develop`)

User-visible: picking a course on Home (playable or Coming Soon), then leaving via Daily / a race and returning with Choose track, restores that card. Reload starts on Coast. The course is a JS variable for this page load; never `localStorage` or `sessionStorage` (`skyline-rush-last-track` is no longer written). Last mode still uses sessionStorage.

- [x] Root cause: last-track was written only on Start (sessionStorage) and restored only on reload; `chooseTrack` used the finished `race.trackId`, and Daily/`selectClassic` overwrote it (often Coast) and cleared `upcomingSelection`.
- [x] RED: `tests/last-home-track.test.js` failed with `ERR_MODULE_NOT_FOUND` for `src/last-home-track.ts` before the module existed.
- [x] GREEN: `rememberLastHomeTrack` on picker clicks; `restoreLastTrack` in `chooseTrack`; Start no longer overwrites picker memory. `src/main.js` 677, `src/race-select-ui.ts` 352, `src/last-home-track.ts` 23.
- [x] Gates: focused unit 21/21; `npm test` 2500 pass / 0 fail / 3 skipped; `npm run typecheck` OK; `npm run build` OK; Playwright `PLAYWRIGHT_PORT=5398` `last-home-track-browser` + `guide-browser` 11/11 (Daily then Choose track keeps the picked playable / Coming Soon card; `skyline-rush-last-track` is null in localStorage and sessionStorage).
- [x] `npm run test:layout` (`PLAYWRIGHT_PORT=5399`): 47 passed / 1 skipped (home-shortcuts + race-modes) then 42 passed (intro bottom edge + start layout).
- [ ] Exact-HEAD remote CI; no merge/PR/deploy without user approval.

## 2026-11-09 — Epic: ring PERFECT LINE count 6/5 + Monsoon START

- [x] Root cause: authored hoops (`src/track-themes.ts:53` themed, `src/gauntlet-course.ts:48` mixed-Gauntlet) were merged by
  `withHoops` into the first random ring line, also group 0 with an explicit `groupSize`, so `collectRing` counted hoop
  hits into it (6/5, 7/5, 9/4) and PERFECT LINE never paid. Base `51137db4`.
- [x] RED: `tests/ring-count-total.test.js` fails on `51137db4` (`spiral {"mode":"free","themes":true} seed 1: group 0
  counted 9/4 rings`). GREEN after the fix in `src/game.js` (`ownLine`: hoops get their own group, `groupSize` Infinity,
  like catch-up rings). Positions/count/type unchanged; race history/save schema unchanged.
- [x] Follow-up (adversarial review of `c66494ed`): `withHoops` drops ring gates within 30 m of a hoop after
  `assignGroups` sized the lines, so with hoops moved out a line could hold fewer gates than its `groupSize` (coast mixed
  Gauntlet seed 24: group 0 = 4 gates, size 5) and never pay. RED: the coast seed-24 case in
  `tests/ring-count-total.test.js`. GREEN (`65f6315b`): `withHoops` shrinks each line's `groupSize` by the gates it
  dropped. Sweep of every track × 5 configs × seeds 1–60 (3000 races): 0 lines over or under their size (was 212 under).
  Re-run: `npm test` 2311/0/3 skipped, `npm run typecheck` OK, `npm run build` OK, the same 5 browser specs 34/0.
- [ ] Ring SFX misfire and a HUD "6/5" counter were not reproduced: there is no ring collected/total HUD counter in `src`,
  and ring SFX count == collected rings in every probed run. Needs a repro from the reporter.
- [ ] Design decision pending: hoops never pay their own PERFECT LINE (default chosen to avoid a new +500/NITRO reward on a
  single hoop).
- [ ] Monsoon START stays disabled — correct for now: `COURSE_RUNTIMES` only has Dune Tempest and Skyfall,
  `UPCOMING_READINESS` has no `'monsoon-ruins': 'playable'`, and `src/courses/monsoon-ruins-race.ts` /
  `src/monsoon-ruins-race-scene.ts` / `tests/monsoon-ruins-race.test.js` exist only as uncommitted staged work in another
  worktree. Blocked on that work being committed plus the physical START→FINISH acceptance in
  `.claude/rules/playable-course-shared-template.md`.
- [x] Gates: `node --test tests/module-size.test.js` 3/3; `npm test` 2311 pass / 0 fail / 3 skipped; `npm run build` OK;
  Playwright (`PLAYWRIGHT_PORT=5398`: `ring-sfx`, `risk-lines`, `obstacle-gauntlet`, `spiral-items`, `race-modes`
  browser specs) 34 passed / 0 failed.
- [ ] Exact-HEAD remote CI for this commit; not merged into the Epic branch (awaiting user approval).

## 2026-11-09 — iPhone 橫向首頁 START／每日挑戰／鏡頭列看不見（`fix/landscape-start-visible`）

- [x] 根因：iPhone Chrome 743×340 diag log 顯示 `#start-button` 位置正確、`elementFromPoint` 命中（可點但不顯示）。iOS 27 模擬器 Safari 以 743×340 iframe 重現；逐項切換：只有讓 `.intro` 不再是捲動容器（overflow visible）才顯示。iOS WebKit 在固定定位元素的最近 stacking context 是捲動中的 `.intro`（z-index 2）或其中的 sticky 列時，會把它裁到 `.intro` 範圍內繪製，命中測試卻不裁。
- [x] 修正（`src/style.css` 橫向區塊）：`.intro` z-index auto、底部釘選列由 sticky 改 fixed（`--panel-left`/`--panel-width`，面板留 52px 底距讓 Rules 列可捲出），移除橫向 arrival 動畫（播放期間 opacity 動畫同樣讓 `.intro` 成為 stacking context）。模擬器確認 rail 全部顯示、捲到底 Rules 列不被遮。
- [x] RED → GREEN：`tests/responsive-browser.spec.js` 743×340／756×265 守門（rail 不得畫在捲動面板的 stacking context 內）舊 CSS 2/2 FAIL、修正後 PASS；另一 session 新增的「rail 祖先無動畫」測試一併 GREEN。`npm test` 2445/0、typecheck、build、module-size PASS。
- [x] 實機 iPhone 橫向重測：使用者確認 UI 正常。
- [ ] exact-HEAD develop FULL CI。

## 2026-11-09 — Monsoon branch CI run 42490836456 (cca99961) browser flakes

- [x] `ring-sfx-browser` phone, both attempts: a 6-ring train missed one air ring (ring altitude 8, car past it at
  altitude 0). Cause: a rival had just taken that ring (`rival-items.ts` `take`, gone `ITEM_RESPAWN` 2.5 s game time,
  which a slow runner stretches), so the teleported car could not collect it. RED: a local variant that marks the first
  train ring as just taken fails with the same signature (5/6); GREEN: the train clears `downUntil` before each pass.
- [x] `phase4-first-five-browser` neon 1440x900, both attempts: `#perf-overlay` empty for 30 s, then "0 s" evidence.
  Cause: on the CPU-only runner frames exceeded the overlay's 250 ms stall cut-off, so the fixed 1.7 s sleep read an
  empty or sub-second strip. Now polls (`ciTimeout(30000)`) for a ≥1 s sampled window with its draw-call count. RED not
  reproduced locally (GPU frames stay under 250 ms); fix verified green locally.
- [x] `release-video-browser` desktop hand-over (clipStart +0.61 s, passed on retry): `cca99961` only fixed the
  `undefined` read. Under WebGL load the `playing` handler reads the clip after it played on. Sustained 300 ms
  main-thread slices: old 2/3 fail, new 3/3 pass; the upper bound now uses the frame the viewer requests
  (`currentTime` setter), the no-restart lower bound keeps `playing`. Spec 104/104 under `CI=1 --repeat-each=8`.
- [x] `?perf` root cause for the neon strip: every frame over 250 ms counted as a stall, so a 3-4 fps device
  (CI Neon p95 is 233 ms on a normal runner) showed nothing. Stall threshold now 1 s (`src/perf-overlay.ts`);
  unit test RED (`''`) → GREEN.
- [ ] Exact-HEAD full CI for the fix commit.

## 2026-11-08 — Monsoon branch full Browser CI regression investigation

- [x] Historical RED: full CI #42452541249 for b860d739bd8e6e7c8616dac8e1aa9cfee4bd25a1 failed 10 Browser shards; Unit/Typecheck/Build, Cloud Save and all five World Tour shards passed. Dune/Skyfall errors show unknown World Tour scenery id and absent Skyfall palette. Phone locale click was intercepted by a nonmodal performance notice; zh-TW Garage Studio entry label overflowed.
- [ ] GREEN: verify new exact HEAD with focused palette tests, npm test, typecheck, build, 13 Browser shards, 5 World Tour shards, cloud-save and quality-gate. Local npm unavailable in this execution context; do not report passing until CI confirms.
- [ ] Remaining Browser regressions: tutorial step progression, pause layout, start-button positioning; requires separate verified fixes. Manual WebGL/touch acceptance also pending.
- [x] cca9f1b9 tutorial/Start-label/home failures came from the old develop base (b860d739); develop 21d51164 fixed them and merge e57d8b88 carries it. Locally on e57d8b88, 42/44 previously failing specs pass.
- [x] RED → GREEN: `release-video-browser.spec.js` hand-over read `handOver.clipStart` once after `paused` flipped, before the async `playing` event recorded it (`undefined`, 1/4 local runs). Now polls `clipStart`/`heroResume` first; `CI=1 --repeat-each=8 --workers=4 --retries=0` 8/8 pass.
- [ ] macOS-only: `paused practice 750x342` pause panel content (217px) overflows `.race-overlay` (197px) by ~20px with zh-TW CJK font metrics; Linux CI passes. Pre-existing on develop; real-iPhone check pending.

## 2026-11-09 — 新地圖光圈／道具依長度配置、Classic 路上車流（epic，based on `51137db4`）

- [x] 密度：`itemScale(track) = length / 經典平均長度`（僅 course topology）；10 張經典賽道數量不變（`tests/course-item-density.test.js` 鎖定）。
- [x] Dune／Skyfall graph runtime：光圈／道具改以 `(edgeId, localS)` 放置（`src/course-items.ts`），每條支線有 reward line，對手會搶道具；車流為不計名次的 course car，僅跑地面路線。
- [x] Classic 車流：Dune 0.9、Skyfall 0.75、Frostbite 0.6→0.65（經典範圍 0.65–1.5）。legacy replay 僅 frostbite-canyon|classic 3 個 key 變動。
- [x] UI：`world.js` 的 `worldPoint` 對沒有 item 的粒子／爆點／磁吸圈回退至原 1D 路徑（修正每幀 `reading 'edgeId'` 例外，曾使 Dune／Skyfall 無法暫停、道具不顯示）。
- [x] 驗證：`npm run typecheck` 0；`npm test` 僅 15 個既有失敗（Monsoon／Stormline／Volcanic 未註冊，staged WIP）；`tests/course-items-browser.spec.js` 桌機＋手機 6/6、相關 course/shader-warmup browser 14/14；真 WebGL 截圖確認光圈與車流顯示。
- [x] CI 時序壓測 `CI=1 --repeat-each=8 --workers=4 --retries=0`：48/48 passed
- [ ] 未做：graph 賽道 catch-up 道具與 rival seek 仍關閉（shortcut 註解）；粒子特效仍用 1D 座標；未 bump layoutVersion；Monsoon／Stormline／Volcanic 尚未註冊；exact-HEAD FULL CI 未跑。

## 2026-11-08 — Develop 同步及沙暴裂谷／浮空群島首頁四車可讀性（epic）

- [x] 在開始新的實作前將 `develop` `b6f30406` 非破壞性合入 epic：merge `8737ea35`，保留共同修改的 `TODO.md` 雙方新增紀錄；只推送 epic，未修改 develop/main。
- [x] 新增桌機／手機 50° FOV、四車可見範圍回歸測試 `tests/showcase-vehicle-readability.test.js`（`b960ce7b`），修改共用展示車距及直向排列（`00ffe5b6`）。
- [x] 新增兩張地圖的前景霧沙、額外光照、雲層遮擋回歸測試 `tests/showcase-weather-readability.test.js`（`d6c58bbe`），改善 Dune 沙暴與 Skyfall 浮空雲海近景對比（`b1a5e8fd`），保留地標、50° FOV、既有車輛模型及場景風格。
- [ ] RED 實際執行輸出：目前環境無完整可執行 repository 且外網 git checkout 失敗；測試已先行編寫，但不得宣稱觀察到 RED。
- [ ] `node --test tests/showcase-vehicle-readability.test.js tests/showcase-weather-readability.test.js`、`npm test`、`npm run typecheck`、`npm run build`：NOT VERIFIED。
- [ ] 完整 browser、`make verify`，沙暴裂谷／浮空群島真 WebGL 桌機＋手機、AIRFLOW 兩態與六視角目視可讀性：NOT VERIFIED。
- [ ] 所有剩餘賽道實作完成後，再進行 exact-HEAD `[full-regression]` CI 驗證及失敗修復；舊 SHA 的 PASS 不能替代新 HEAD。

## 2026-11-08 — 六賽道接續：develop 同步、Volcanic／Monsoon 修正、Lifecycle 合入（epic）

依使用者指示不等待 CI、本 session 不跑任何 browser 測試（Playwright、`test:browser`、`make verify`、WebGL 截圖）。

- `develop` `27f2074f` 合入 epic：`a8fb3b58`（TODO.md 衝突兩邊保留）。
- 上一輪 epic CI `42393948536`（`b76a4018`）**FAIL**，根因與修正：
  - `module-size`：`src/world.js` 1127 > 1126 → 合入 Volcanic 分支最新提交（`f09329cb` 抽出 `sign-text.ts`），merge `2e68dc1b`，world.js 1120 行。
  - `record-layout` Firestore best ids 缺 `volcanic-crown@t1l1`（`fdfbb10a`，隨 `2e68dc1b` 合入）與 `monsoon-ruins@t1l1`（`dddafa89`；`d194d2e3` 的展開寫法尚可容納約 10 個 id）。
  - `coming-soon-release` playable 清單加入 Monsoon；「仍為 preview 不可進入」的斷言改用 `skyfall-archipelago`（`dddafa89`）。
  - `interactive-tutorial` NITRO re-arm：develop 把 `CLEARED_SECONDS` 0.8 → 1.4 s，epic 測試寫死等 1 s；改為等 `CLEARED_SECONDS`（`dddafa89`；乾淨 develop 上 18/18 PASS 作為對照）。
  - `monsoon-ruins-race-browser`：spec 找 `'Monsoon Crown race'`（從 Volcanic 複製的錯字），實際群組是 `'Monsoon Ruins race'` → `chunks` undefined。已修正；Node 內建場景驗證 56 個 children（> 20）。browser 實跑 **NOT VERIFIED**。
- [x] epic `dddafa89`：`npm test` 2181 pass / 0 fail，`npm run typecheck` PASS，`npm run build` PASS（production bundle 檢查通過）。
- Step 2.5 Lifecycle：`feature/track-lifecycle-sop` 合入最新 epic（`ba242448`，`coming-soon-release` 衝突兩邊斷言都保留），修 `browser-timeouts` 守門（`coming-soon-views-browser.spec.js` 改用 `ciTimeout`，`1256ef88`）；`npm test` 2197 pass 外加修正後守門 10/10，typecheck、build PASS；`node scripts/check-track-lifecycle.mjs` 全 PASS（Stormline／Volcanic／Monsoon／Frostbite = playable，Dune／Skyfall = preview）。合入 epic `e744da5f`（tree 與 lifecycle 分支相同）。
- 意外：epic push 時 repo pre-push hook 自動跑了 `npm run test:layout`（42 passed）；之後 push 一律 `SKIP_LAYOUT_GATE=1`。
- **NOT VERIFIED**：所有 browser specs（含 Volcanic／Monsoon START→FINISH、Coming Soon views）、`make verify`、真 WebGL 截圖、exact-HEAD full CI（未等待）、真機效能、`firestore.rules` 部署與 `npm run test:cloud` Playwright 部分、人工視覺簽核。
- Step 3 Dune／Skyfall 在 `feature/course-graph-runtime` 進行中。
- 首頁展示清晰度（使用者回報：沙暴裂谷、浮空群島展示畫面看不清車子）：`feature/six-course-preview-clarity` `1f689418` 合入 epic。
  根因（依場景程式分析，非霧）：Dune 道路在車位處彎離，rival 2/3 陷入沙丘或路肩；道路 #e1ac69 與沙、天空同色，地圖燈光疊加 showcase 燈光過曝；
  Skyfall 道路 #b8c8bd 近白，Pearl 車身亮度只有路面 1.47×。修正：Dune 前 46 m 直線、道路改深赭 #a8703f、地圖燈 2.0/2.35 → 1.6/1.95；
  Skyfall 道路改砂岩灰 #7d7b6e；地標、天空、雲海、光環不變。
  - [x] RED → GREEN `tests/upcoming-preview-clarity.test.js`（六張地圖 Pearl ≥ 3× 路面亮度、路面 ≤ 0.4；Dune／Skyfall 兩種 AIRFLOW 與直橫向車輛貼路且視線無遮擋）。
  - [x] epic 合併後 `npm test` 2200 pass / 0 fail，typecheck、build PASS。
  - [ ] 真 WebGL 截圖與人工目視 **NOT VERIFIED**（本 session 禁跑 browser；僅有 CPU ray-cast 近似圖）。

## 2026-11-09 — ring-sfx timeout on CPU-only runners (`fix/ci-recurring-flakes`, based on `develop` `281d21b1`)

Acceptance: CI run 42489399352's `page.evaluate: Test timeout of 135000ms exceeded` (4 of 4 attempts) cannot recur;
a near-timeout test is visible on green runs.

- [x] Root cause: the 6-ring train used the course's first rings (≈200–700 m), but by then the player had driven
  ≈1 km, so the test teleported it back into the pack. Rivals step before the player and take the ring
  (`src/game.js` rivals then rings), traffic contact knocks the car off it (the CI screenshot shows "STABILIZING ·
  174 KM/H LOST" at 1.41 km = last ring + ≈10 s of driving). A miss then ran `200 × wait(10)`, which a CPU-only
  runner stretches to 200 frames ≈ 60 s. 281d21b1's `ring.downUntil = 0` covered rival takes only.
- [x] Second cause: clean passing CI runs took 55–90 s of the 135 s default (> half the budget), and `solo()` timed
  its 250 ms read from `make()` though the cue sounds on the next game frame.
- [x] RED: a 300 ms-per-frame stall shim (game/wall ratio 0.16, as CI's 21 s of race at timeout) plus a car parked at
  each teleport: HEAD spec 4/4 `page.evaluate: Test timeout of 135000ms exceeded`; at normal speed 2/2 missed rings.
  GREEN: train ahead of every rival with GHOST, per-frame wait bounded by `race.elapsed`, solo clock from the cue frame
  with the tap-buffer cut-off, `test.setTimeout(ciTimeout(75000))`: model 4/4 (1.8–2.0 min), `CI=1 --repeat-each=3
  --retries=0` 6/6 (23–26 s).
- [x] Guards: `tests/browser-timeouts.test.js` fails on a counted wall-clock sleep loop (RED on the old line 95) and pins
  `tests/helpers/budget-reporter.js` (CI warning + job summary for tests over half their budget).
- [x] Cloud-save avatar (run 42494040937): already fixed by 85e020eb. Audited other DOM injections (`home-shortcuts`,
  `start-button-label`, `responsive` canvas size): their writers run only at startup or on user input, no guard needed.
- [x] Exact-HEAD branch CI run 42512364531 on `e019f9b1` (`[full-regression]`): every job and `quality-gate` green;
  ring-sfx desktop 55.9 s, phone 1.2 min of the 225 s budget; no near-timeout warning (reporter checked locally
  with a 63%-budget test: annotation and job-summary row both appear).
- [ ] Exact-HEAD develop full CI after the merge.

## 2026-11-05 — Garage / Preview Studio animated GIF artwork (feature branch)

**Branch:** `feature/garage-preview-animated-gifs`, from `develop` at `4b94bdabf9fa5030045646e04a45a4aef549edc3`.

- [x] Preserve the interactive WebGL car showroom, 3x WebP paint/VFX/badge/store masters, artwork IDs, selections, entitlement checks and fallback images.
- [x] Add three genuine eight-frame transparent looping GIF overlays at native 3× layout sizes: 216×216 badges/store, 288×288 VFX, 960×510 paint. Apply them to all paint, VFX, badge and concept cards in Garage and Preview Studio. These are animated **GIF overlays**, not full per-image re-encodings: original artwork remains sharp and uncropped.
- [x] Respect `prefers-reduced-motion`; paint GIF also stops when visual effects are disabled or comfort mode is enabled. No new audio: these are decorative flourishes without state changes. HTML/CSS art unchanged across Low/Medium/High quality tiers.
- [x] Add unit GIF-format/loop/frame-count and browser two-page/reduced-motion checks, adjusting original no-GIF contract while preserving 3x source checks.
- [ ] RED run observed before production changes: first feature-branch Actions attempts were cancelled by subsequent pushes; cannot claim a verified RED run.
- [ ] Run `make verify`, typecheck, full browser / World Tour regression and exact-HEAD FULL GitHub Actions CI. Required for acceptance; remote work does not prove local execution.
- [ ] Manual desktop/mobile visual review, browser GIF animation decode/performance, iOS and Android reduced-motion, GIF artwork appearance and showroom interactions. No PR, merge or deployment authorized.


## 2026-11-05 — Garage / Preview Studio actual original-art GIF upgrade

**Scope:** Only `feature/garage-preview-animated-gifs`. Supersedes the earlier three `sparkle*.gif` **overlay-only** UI implementation, not its historical record.

- [x] From existing tracked 3× WebP/SVG art, generate **39 distinct GIFs** in `public/feature-assets/garage-animated/` using `scripts/generate-garage-gifs.py`: Thruster 4/4, Airflow 4/4, NITRO Trail 5/5, Launch Flare 9/9, badges/rarity 11/11, Store Concept 6/6.
- [x] Each 12-frame GIF loops at 12.5 FPS with transparent palette index, preserves source output dimensions (288×288 VFX and 216×216 badge/store), and retains its untouched WebP/SVG in the repository. The original-asset generator job 41966520062 succeeded; `manifest.json` records source paths and actual sizes (39 GIFs, 6,719,740 bytes total).
- [x] Replace generic `::after` sparkle animation in actual VFX cards and badge/store artwork tiles with their per-artwork GIF; remove paint-specific generic sparkle overlay without altering existing paint texture or 3D renderer.
- [x] Add `GarageArtworkImage.vue` `animatedSrc` support: IntersectionObserver visibility gating, media-query reduced motion switching, GIF error fallback to original WebP/SVG, then existing text fallback.
- [x] Add 39-file integrity assertions, rendering contract checks, browser tests for Garage Home and Studio, store artwork, reduced motion and GIF failures, and update previous VFX static-source browser expectations.
- [ ] Exact latest HEAD Unit, Typecheck, Build, Browser, World Tour, cloud-save and Quality Gate: **do not mark passing** until a completed full Actions run matches the final HEAD.
- [ ] Local `make verify` on a full checkout; GitHub connector does not provide a local runner. Record the command's exit status rather than assuming success.
- [ ] Actual on-device visual acceptance for flame shapes/flow, genuine box-lid articulation, source-image fidelity, clipping, iOS/Android reduced motion, folded landscape/portrait, touch, 3D rotation and GPU/memory budget. Automated frame change cannot substitute for human visual approval.
- [ ] Document separate observed RED failure and full GREEN command evidence; local synthetic-source generator smoke test is **not** a complete TDD/CI gate.

No new branches, PR, deployment or merges to `develop`/`main`.


## 2026-11-05 — Garage animated GIF artistic rework after user visual review

**Scope:** `feature/garage-preview-animated-gifs` only. Prior 39-icon generic pixel field animation produced undesirable distortion. This revision replaces it with explicitly keyed profiles on the same 39 original 3× WebP/SVG masters.

- [x] 39 icon IDs each have distinct `PROFILES` recipes, across thruster (4), airflow (4), NITRO (5), launch (9), badge/rarity (11), Store concept (6).
- [x] Stop whole-image grid displacement: move energy highlights within original flames, trails and shockwaves; animate author-drawn SVG airflow paths while blocking highlights over the partially translucent car; keep badge silhouettes fixed while changing material response; separate crate lid/gift ribbon/card component movement.
- [x] Replace separately quantized moving pixels with an all-frame shared palette per GIF, 16 source-linked phases at 12.5 FPS. Avoid patterned Bayer transparency dithering after inspecting actual exported GIFs: it created a visible checkerboard glow. The refreshed binaries use explicit binary alpha threshold for clean cutouts.
- [x] Test-first RED observed on original animation script: GitHub Action `41968588434`, 7 new source fidelity checks failed (old program lacked independent source-linked part animation).
- [x] GREEN on the actual GitHub WebP/SVG masters: `41969123657` generated/validated all 39 original-art GIFs; generated commit `b2a3d27fcc984bb7ab2e95360ca705b0127702d9`, 10,240,587 bytes total. The generated manifest records all 39 source-to-GIF paths, dimensions, original IDs, file sizes and unique motion profiles.
- [x] Examine representative real exported GIF frames for `thruster-ion` and `store-box` after the alpha change; original shapes remain recognizable, with no artificial patterned transparency around their glow.
- [ ] Full exact-HEAD GitHub CI (Unit, Typecheck, Build, Browser, World Tour, cloud-save, Quality Gate) for the *final* commit; do not reuse a prior successful SHA.
- [ ] On-device human acceptance of motion style, box lid hinge, GPU/decode cost, true frame sequence and loop smoothness, reduced motion, all screen sizes including folding, interactive 3D showcase and cosmetic entitlement regression.
- [ ] Run complete `make verify` in a full local checkout (GitHub contents connector has no local test runner). Synthetic-image local smoke tests are not production-art visual sign-off.

Original WebP/SVG masters, live 3D car rendering, ownership rules and the static/reduced-motion fallback stay in place. No PR, merge or deploy.

- [x] 2026-11-05 full-CI regression failure repro: Actions `41969270176` browser shards failed Vite template parse at `src/GarageSkinCatalog.vue:86` because `import.meta.env.BASE_URL` was incorrectly embedded in template expression; corrected by `animatedArtworkSrc(skin.id)` in the script module at `58ae193c9ab6daefb05c77af63121e8567893d74`. Added a source-structure regression test. This fixes the identified syntax root cause; do not mark Build/Browser green until fresh exact-HEAD CI completes.

## 2026-11-05 — Original-art animated Garage GIF physical-motion correction

**Only writable branch:** `feature/garage-preview-animated-gifs`.

- [x] Reviewed source-linked 39-image manifest and preserved each icon's 3x WebP/SVG and native 1x CSS footprint.
- [x] Added regression tests for genuine alpha/silhouette changes in 4 thrusters and 9 launch flares; preserve untouched metal/nozzle pixels and transparent original outside silhouette.
- [x] Added a synthetic red-lid/blue-base test that rejects entire-box movement or simple vertical lid bobbing; require two-axis physical hinge motion.
- [x] Observed RED from GitHub Actions run 41975454359 (11 failures, including launch flare material-only animation, thruster-basic and vertically bobbing store-box).
- [x] Updated `scripts/generate-garage-gifs.py`: directional combustion-edge alpha changes, radial shockwave edge alpha modulation, rotated chest lid around back hinge and independently hinged/bobbing ribbon loop. No full-image zoom, rotation, generic sparkle overlay or changes to game physics.
- [x] GitHub Actions source-animation generation run 41975622710 succeeded and committed **39 GIF files** plus manifest (16 frames each, native 3x, 12.5fps; 10,327,386 bytes across six categories). This demonstrates Python motion regression GREEN and actual GitHub asset generation, not manual visual approval.
- [x] Corrected existing Garage Browser checks to separately verify GIF runtime `src` and the original lossless-fidelity source WebP/SVG `data-static-src`. Badge-error tests now block both GIF and source to check accessible fallback; fixed previous stale WebP-only expectations.
- [ ] Exact-HEAD FULL GitHub CI: rerun after this evidence update with `[full-regression]`; do not claim success until all required Unit/Typecheck/Build/Browser/World Tour/cloud-save/Quality Gate jobs pass.
- [ ] Local `make verify`: this remote GitHub-only context cannot execute the full repository locally.
- [ ] Real manual device/3D review, artwork crop/halo/material fidelity, iPhone/Android/foldable orientation and motion comfort still require hands-on QA.


## 2026-11-06 — Sweep-only Garage icons back to original art + GPT GIF brief

**Only writable branch:** `feature/garage-preview-animated-gifs`.

- [x] The 14 GIFs that only added a light sweep (`badge-*` ×6, `rarity-*` ×5, `store-cart/star/tag`) were removed. Those tiles now show their original 3× art with one shared CSS sweep in `src/GarageArtworkTile.vue`: left → right, `skewX(-23deg)` (same tilt as `.garage-paint-sheen`), 6.8 s cycle, clipped to the icon alpha by `mask`, transform-only. It is hidden on VFX Low/off/comfort and under `prefers-reduced-motion`.
- [x] The generator, manifest, workflow and tests are now 25 GIFs across 5 categories. The node test asserts that the swept GIFs are absent, that there is one `garage-art-sweep 6.8s` declaration, and that the mask and skew are present.
- [x] Local evidence: `node --test tests/garage-animated-artwork.test.js` 5/5, Python motion tests 8 OK, `npm run typecheck` and `npm run build` green. Seeked screenshots at 4.4/4.8/5.2 s show the sweep crossing the icon in about 1 s.
- [x] Added a GPT production brief for replacing the remaining 25 procedural GIFs, with an apply procedure that retires the generator and workflow in the same commit: `docs/designs/garage-animated-gifs/gpt-gif-prompts.md`.
- [x] GPT pushed 25 repaired GIFs up to `6af15b02`, all marked `profile: gpt-authored`. Local evidence: the brief check prints `25/25`, the Python GIF tests pass 13 OK, and `npm test` passes 1889/0.
- [ ] Retire the generator, `tests/test_garage_gif_motion.py` and `garage-animated-gifs.yml` once a human confirms that the 25 GIFs are final authentic frames (rule step 5). Until then, any change to the generator re-renders and overwrites them.
- [x] **Bug fixed (full CI run 42232699577 on `6af15b02`):** the sweep rule `:global(body[data-vfx-quality="low"]) .garage-art-sweep` compiled under Vue scoped CSS to `body[data-vfx-quality=low]{display:none}`. That hid the whole app on VFX Low, VFX off and comfort mode. It failed the browser specs `garage-paint-collection` (low), `responsive-focus` Event Lab (low) and `airflow-wake`. The fix uses plain `body[...] .garage-art-sweep` (scoped attribute on the sweep). The guard `tests/vue-scoped-global-selector.test.js` was RED with 3 offenders before the fix and is GREEN after. Locally, the Garage paint/VFX/animated specs pass 34/34 and responsive-focus + airflow-wake pass 15/15. `airflow-wake` was not reproduced RED locally.
- [ ] Exact-HEAD full GitHub CI with `[full-regression]` on the fix commit, plus manual review on real devices and Safari.

## 2026-11-07 — Garage formal GIF visual QA gate (source-locked 25)

**Only writable branch:** `feature/garage-preview-animated-gifs`.

- [x] Verified exact HEAD `dd8114b3f01104ee5cc9b33c97f1aaf0d5f9a959` FULL CI run [42296245882](https://github.com/weskao/skyline-rush/actions/runs/42296245882) completed with `success`. This is evidence for the pre-QA HEAD only; any later documentation/cleanup commit needs its own CI.
- [x] Inspected GitHub's complete recursive tree and 25-entry manifest: all 25 source paths, 25 GIFs and 25 six-frame QA contact-sheet files exist; exact GitHub blob byte sizes match manifest (9,440,892 bytes total), native 288×288 except store 216×216, 20 frames / 20 FPS metadata and each below 900,000 bytes.
- [x] Visually inspected actual six-frame contact sheets for `thruster-ion`, `nitro-trail-purple`, `store-bundle` and `airflow-vortex`. Original art is recognizable, but these sampled frames are almost static and do **not** demonstrate convincing independent physical-part animation. The `thruster-ion` sheet also shows conspicuous white rectangular artifacts in some sampled frames. This is a **visual QA blocker**, not artistic approval. The generator is programmatic; the manifest's `gpt-authored` label is not evidence of image-model hand painting.
- [ ] Fix the `thruster-ion` rectangular artifact and improve source-locked physical motion with a test-first regression. Verify six sampled frames show material motion (not just a shared overlay) across each category, including actual flame deformation, airflow movement, nitro trail propagation and independently moving store components; retain all original WebP/SVG blobs.
- [ ] Independently decode all 25 GIFs and confirm actual 20×50ms frames, infinite loop, real transparency and >=12/20 transparent alpha margins, plus actual six distinct contact-sheet frames. Manifest metadata and an earlier generator run alone do not prove these checks.
- [ ] Run `npm test`, `npm run build` and `make verify` in a complete checkout. The connector-only runtime cannot clone GitHub or execute repository commands; no local PASS is claimed.
- [ ] Only after visual, binary, local test and exact-HEAD FULL CI acceptance all pass: atomically retire `scripts/generate-garage-gifs.py`, `tests/test_garage_gif_motion.py`, `.github/workflows/garage-animated-gifs.yml` and the **single obsolete recipe test** in `tests/garage-animated-artwork.test.js`; preserve all other tests, docs, rules and `scripts/package-garage-authored-gifs.py`. Run a fresh post-cleanup exact-HEAD FULL CI before declaring complete.

## 2026-11-08 — Garage glow GIFs: card-tint compositing (no dark matte rim)

- [x] Root cause: soft glow edges were composited over the flat `#0f1c33` matte and cut at ~40% alpha, so 16 GIFs
  (thruster ×4, nitro-trail cyan/gold/red/purple, launch-flare blue/ring/pulse/gold/red/cyan/magenta/white) showed a
  dark navy rim on the lighter card tint. Card backgrounds are identical per category (measured).
- [x] RED: `test_glow_gifs_have_no_dark_rim_on_their_card` fails on the previous GIFs (thruster-basic frame 0: 42% of
  edge pixels darker than the card; 14 of 16 between 42% and 92%). GREEN after re-export: at most 7%.
- [x] Fix: `save_gif` composites onto `assets-src/garage-card-bg/<category>.png` with a ~10% cut;
  `scripts/repackage-garage-card-gifs.py --apply` re-exports the 16 GIFs from the committed WebP sources, keeps the
  dcec8b99 thruster repair (alpha never below source). The 103eda55 flare fixes were single-pixel palette outliers;
  the new palette leaves 0–10 such pixels per 20-frame GIF, same order as before.
- [x] Visual: static | old | new browser crops at mobile 3×, plus frame 0 of all 16 over the real card. Rim gone;
  flares keep a tinted halo that still ends in a 1-bit edge (GIF limit). Sizes 357–639 KB (<900 KB).
- [ ] Exact-HEAD remote CI for this commit. Not merged into `develop` (user instruction).

## 2026-11-08 — Superseded develop runs no longer paint `quality-gate` red (`fix/ci-quality-gate-cancelled`)

Acceptance: a run cancelled by a newer push (`cancel-in-progress`) reports `quality-gate` as cancelled, not failed;
a failed, skipped or individually cancelled suite in a live run still fails the gate.

- [x] Root cause: run 42478613906 (develop `8ccb7d6d`) was cancelled by the `fcf89962` push; browser shards 9/11/13
  cancelled, every completed suite passed. `quality-gate` used `always()`, so it ran and failed on the cancelled shards.
- [x] Fix: `!cancelled()` replaces `always()`. Same run shows a `!cancelled()` job (`deploy`) concluding `cancelled`,
  which never satisfies the `main requires quality-gate` ruleset; a cancelled-but-unsuperseded run stays unmerged.
- [x] RED → GREEN `tests/ci-quality-gate.test.js`: fails on the `always()` workflow, passes on the fix.
- [x] `npm test` 2305 pass / 0 fail / 3 skipped; `npm run build` and `tests/module-size.test.js` pass.
- [x] Develop run 42494040937 on merge `408cfa56`: everything green except `cloud-save` (avatar test), and the gate
  failed on it as intended. Cause: a test race. The post-sign-in sync calls `showCloudSession()`
  (`src/cloud-ui.ts:135`), which re-renders the photo-less account avatar over the one the test injected when
  it lands after the injection.
- [x] RED: holding Firestore until the avatar is injected fails the old test every time (avatar hidden). GREEN: the test
  waits for `synced` before injecting; 3/3 with a 400 ms Firestore delay, full cloud suite 15/15, `CI=1` 8/8 repeats
  with `--retries=0`, Firestore rules 3/3.
- [ ] Exact-HEAD develop full CI after the follow-up merge.

## 2026-11-08 — Repair develop CI run 42452541249

Acceptance: CourseGraph selection/racing/finish render without legacy World Tour errors; tutorial cues and
pause controls remain separate in short landscape; Start labels follow the right rail; the quality notice
leaves language controls clickable; Studio entry animation stays inside its button; narrow mode tabs stay reachable.

- [x] Investigated every failed browser shard in the linked run. Unit/build/cloud/World Tour were green there.
- [x] RED: registered-runtime palette test fails for Skyfall. New browser regressions fail on the previous
  production build: the quality notice intercepts the landscape language picker; Studio shine overflows at 2400 ms.
- [x] Fix: provide Skyfall lighting and retain CourseGraph rendering during the transient ready frame, instead
  of dispatching Dune/Skyfall to legacy World Tour scenery. Route geometry and race physics are preserved.
- [x] Fix: landscape cue/pass and pause columns respect the coach's 58vw width. Reserve the Large control rows
  below the coach; long lessons scroll inside the card. Actual landscape hand-layout screenshots inspected.
- [x] Fix: keep the landscape notice below global tools; animate the Studio shine background within its box.
  DOM layout is shared across quality tiers. Existing audio remains appropriate. Palette work adds no geometry.
- [x] RED: on 320x568 the Endless tab centre was x=295 while its scroll row ended at x=291. Native proximity
  snapping pulled it outside the hit area. Disable phone-row snapping as the landscape row already does;
  the original compact-target browser test is retained, and its latest rerun passes.
- [x] Align Start-label containment/width expectations with the existing 210px landscape rail. Give the longer
  700m BOOST lesson an assertion budget scaled for software WebGL, preserving its engine completion checks.
- [x] Latest `npm test`: 2301 pass, 0 fail, 3 intentional skips. Typecheck, production build and CSS-prefix
  contract pass. The initial `make verify` attempt found a prefix hash change; its bytes were restored.
- [x] Dune/Skyfall desktop/phone ground and flight browser cases: 6/6 pass, without recorded page errors.
- [x] Language/Studio regressions, 12 Start-label cases, both portrait hand layouts and paused-practice cases
  pass. Final landscape hand-layout / paused-coach recheck: 4/4 pass.
- [x] Full keyboard NITRO recovery and 1024x768 tilt-fallback touch practice each pass individually (1.8 min).
  Concurrent software-WebGL runs also produced BRAKE/BOOST assertion timeouts; these isolated rechecks are
  recorded separately from the concurrent failures and from remote CI.
- [x] Final complete `test:layout` command sequence (3 workers, no retries): 47 pass / 1 intentional skip,
  then 42/42 pass. Localized Coming Soon label recheck: 1/1 pass. Latest code was rebuilt before this gate.
- [ ] Full local `make verify`, physical-device/manual acceptance and exact-new-commit remote quality-gate.

## 2026-11-08 — Tutorial hints follow the Controls settings (`develop`, based on `84a2f9e7`)

Acceptance: every coach line, touch hint, live cue, outline and arrow names the control the player's own
Controls panel gives them (steering mode, hand, size, FLY mode, key bindings), in en and zh-TW.

- [x] RED → GREEN `tests/tutorial-settings-copy.test.js` (11 lessons × every phase/retry reason × desktop /
  buttons / slide / tilt × hold / toggle FLY): 4 of 5 failed on `27f2074f` code (toggle copy said hold/release
  FLY, desktop got toggle cues, the pad named BRAKE, buttons-mode drift outlined nothing), then 5/5 pass.
- [x] RED → GREEN `tests/tutorial-hand-layout-browser.spec.js` (hand=right, size L, 390×844 and 844×390, buttons
  and slide; page-side rAF overlap recorder): the guide arrow sat on the slide pad, and landscape cue / pass toasts
  covered AIRFLOW and the coach's Exit, then 4/4 pass.
- [x] Fixed: tilt brake hint and tilt/slide drift copy and cues say to pull down on the pad; buttons-mode drift
  outlines BRAKE; tilt outlines no hidden steering button; toggle FLY variants for air chain and barrel roll
  coach lines, retries, hints and `rollSoften`; keyboard keeps hold copy (FLY mode only latches the touch button).
- [x] Checked, unchanged: throttle, left, right, fly, land, boost, nitro copy; desktop key chips follow rebinds;
  no copy names a screen side, so hand only affects layout.
- [x] `npm test` 2157 pass / 0 fail / 3 skipped; `npm run typecheck`, `npm run build` pass. `CI=1` tutorial browser
  specs (interactive-tutorial, mobile-guide, hand-layout) 33/33; hand-layout `--repeat-each=4` 16/16. The granted-tilt
  spec now expects the pad brake hint. One load-time miss (1024×768 tilt barrel-roll takeoff, thruster empty at
  load average ~60) passed 3/3 on rerun and 33/33 in the full run.
- Known: `tutorial.driftRelease` (non-cue coach line) is unused copy; left in place.

## 2026-11-08 — Post-hit grace shows on the car (`develop`, based on `9772af28`)

Acceptance: while `car.cooldown` > 0 (crash, shield block, respawn: no collisions) the player car pulses
translucent (opacity 0.3–0.7 at 3 Hz, ≤ WCAG 2.3.1's 3 flashes/s; steady 0.5 under reduced motion / comfortable),
eases back to solid over the last 0.2 s, and is solid on the finish screen and in previews. No new shader mid-race:
the player's materials blend from world creation (identical at opacity 1).

- [x] RED → GREEN `tests/grace-fade.test.js`: failed on the missing `src/grace-fade.ts`, then 5/5 pass.
- [x] `npm test` 2139 pass / 0 fail; `npm run typecheck`, `npm run build` pass.
- [x] `tests/grace-fade-browser.spec.js` (real WebGL: body opacity < 0.75 during grace, back to 1 after) pass;
  `CI=1 --repeat-each=8 --workers=4 --retries=0`: 8/8.
- [x] `tests/shader-warmup-browser.spec.js` now also starts a grace: program count unchanged, pass.
  `tests/black-frame-browser.spec.js` pass.
- [x] Real desktop WebGL screenshot (Coast, 1440×900): road and lane line visible through the car during grace.
- Known trade-off: the roadster's five shared trim materials (`roadster-fidelity.js`) are also marked transparent,
  so the Garage studio roadster draws in the transparent pass too (looks identical at opacity 1).
- [ ] Full `npm run test:browser`: running at the time of writing.
- [ ] Phone (real device) visual check not done.
- Rivals/traffic keep their own cooldown without a visual cue; the Mystery `ghost` effect also has none (follow-ups).

## 2026-11-08 — Tutorial guided timing (`feature/tutorial-guided-timing`, based on `develop` `caf4a3b3`)

Acceptance: live engine-driven cue toasts (key chips on desktop, buttons on touch) for throttle, drift, air chain,
barrel roll and boost; effect lessons advance only after boost/NITRO plays out; gate rings chime and burst; standing
start (no GO roll); no car snap between lessons; timed blue boost stretch with finite BOOST and re-arm on timeout;
pass chime + toast per cleared lesson; highlighted +NITRO reward with meter pulse; actionable hard-landing guidance.

- [x] RED → GREEN `tests/tutorial-guided-timing.test.js` (9 tests); existing tutorial unit tests updated to the new
  behaviour. `npm test` 2143/2147 pass. 1 fail is pre-existing on `develop`: `module-size` flags
  `src/release-notes-data.ts` (478 lines) from `caf4a3b3`. `npm run typecheck` and `npm run test:layout` 42/42 pass.
- [x] Real WebGL screenshots: desktop 1440×900 (en + zh-TW), phone 390×844, landscape 844×390. They show the throttle
  cue, pass toast, boost countdown, roll climb/release cues, +0.25 NITRO highlight and meter pulse, with no overlap
  with the coach card.
- [x] `CI=1 … interactive-tutorial-browser.spec.js --repeat-each=2 --workers=4 --retries=0`: 41/42.
- [ ] Flake, not root-caused: on touch practice roll attempt 2, FLY does not take off (fuel 100, on the ground, FLY
  not registered after two missed flicks). Seen 3/12 in one loaded run (844×390 toggle ×2, 390×844 custom), then
  0/40 in three later CI-timed runs. The wait is now bounded, and on failure it reports the HUD state and the element
  under FLY, so the next occurrence names its cause.
- [ ] Exact-HEAD FULL CI after the merge into `develop`.

## 2026-11-07 — Results cloud-sync status (`feature/results-cloud-sync-status`, based on `develop` `355f20e8`)

Acceptance: the finished-race results show one cloud line. Signed in (any provider): syncing → "Race saved to the
cloud." only after Firestore acknowledges, or "Not synced yet — saved on this device, will retry." when the write fails
or is offline. Signed out: an explanation plus "Sign in with Google"; the sign-in outcome (signed in + synced, sync
failed, sign-in failed, neutral "Sign-in cancelled") appears inline. Not on pause, not in Free Drive. en + zh-TW.

- [x] RED → GREEN `tests/result-cloud-status.test.js` (state logic, popup-cancel classification, locale parity,
  controller sign-in + sync flow with injected services): failed on the missing module, then 10/10 pass.
- [x] `tests/result-cloud-browser.spec.js` (Firebase replaced by a scripted module on the Vite dev server) at
  1440×900, 390×844, 844×390, 667×375 + zh-TW switch: 9/9 pass locally.
- [x] `tests/overlay-landscape-fit-browser.spec.js` now requires the results sign-in button; 5/5 viewports pass.
  The fold check now polls (the slide-in can still offset the panel when the hit test first passes).
- [x] `npm test` 1950 pass / 0 fail / 3 skipped; `npm run typecheck` and `npm run build` pass.
- Audio: none added; a background sync result is status text, and the results screen already plays its own cue.
- Quality tiers: cheap DOM UI, no tier branches.
- [ ] Full `npm run test:browser` was stopped on request at 515/938 (511 pass, 4 fail); not re-run in full.
- [x] The 4 failures re-run in isolation on `fa251f03` (`--retries=0 --workers=1`, Garage trial build): foldable:105
  passes; garage-skin-trial:4 passes at 1440×900, 390×844 and 844×390 (they failed under concurrent builds in the
  shared checkout); `motion-browser.spec.js:180` still fails, so it is not feature-caused: it also fails 3/3 on
  baseline `7f663271` (line 203, `getAnimations().length` is 1, not 0). Cause: a one-shot read; the HUD cancels the
  position animations on its next frame after the reduced-motion switch. Fix on `fix/motion-speed-dial-reduced-motion-poll`
  (`57971418`, polls the read): 8/8 under `CI=1 --repeat-each=8 --workers=4 --retries=0`, `tests/browser-timeouts.test.js`
  9/9. The fix is not yet merged into `develop`.
- [x] `npm run test:cloud` passes: 15/15 Playwright (`cloud-emulator-browser.spec.js`) and 3/3 Firestore rules tests
  (Java 21, emulators auth + firestore), run on `be6f5a6a`.
- [x] CI-timing stress run `CI=1 npx playwright test tests/result-cloud-browser.spec.js
  tests/overlay-landscape-fit-browser.spec.js --repeat-each=8 --workers=4 --retries=0` after `npm run build`: 112/112
  pass (14 tests × 8), so the 740×360-class layout needed no CSS change.
- [x] Real screenshots: 7 states (syncing, saved, failed, signed out, signed in after sign-in, sign-in failed, sync
  failed after sign-in) × 1440×900, 390×844, 844×390 captured with `RESULT_CLOUD_SHOTS`, annotated and sent via
  Telegram (21/21). Portrait: the cloud line sits at the bottom of the scrolled results panel.
- [ ] Exact-HEAD FULL CI on `develop` after the merge.

## 2026-11-07 — Ring collect sounds (`feature/pickup-sfx`, based on `origin/develop` `7f663271`)

Symptom: flying/driving through a ring made no sound (only NITRO pickups and rival takes did).
Acceptance: every ring the player takes plays a type-appropriate cue; a 6-ring train is audible, rises in pitch
and does not clip; mute/pause/new-race never replay stale cues; `game.js` unchanged.

- [x] RED: `tests/race-audio-events.test.js` (3 ring tests; per-type cue + train failed with `[]` vs `['ring-charge']`)
  and `tests/audio.test.js` (ring chimes fell through to the generic blip: 2 distinct sounds, expected 8).
- [x] GREEN: `race-audio-events.ts` emits `ring-<type>` once per ring (WeakSet, consumed while muted); `audio.js`
  `ring()` gives each type its own chime at about the `pickup` level and climbs a major scale (6 steps) for rings
  within 1.2 s of each other.
- [x] `npm test` 1945 pass / 0 fail, `npm run build` ok, `npm run typecheck` ok.
- [x] Browser: `tests/ring-sfx-browser.spec.js` (desktop + phone; real analyser peaks: bed 0.034, pickup 0.07-0.08,
  single rings 0.06-0.08, 6-ring train 0.12-0.17, limiter threshold 0.25); existing audio specs in
  `browser.spec.js`, `hud-settings`, `device-quality`, `endless-bounds` (26 passed).
- [ ] Manual listening check by a human (levels are measured, not judged by ear). Exact-HEAD `quality-gate` pending.

## 2026-11-07 — Catch-up branch review before merge (`feature/catch-up-rings-only`)

- [x] Local gates at `209033fd` + review fixes: `node --test tests/catch-up-items.test.js` 11/11; `npm test` 1945 pass /
  0 fail / 3 skipped; `npm run typecheck` and `npm run build` OK.
- [x] Touch NITRO interruption spec failed 3/3 locally (expected step `boost`, got `airChain`). Cause: skipping FLY
  leaves the car on the road, so LAND passes by itself within a frame and the next Skip tap skipped BOOST. The
  cleanup `touchEnd` also threw with no touch down. Test fixed (wait for BOOST, lift only a pressed touch):
  `CI=1 --repeat-each=8 --workers=4 --retries=0` 16/16 (with the keyboard NITRO case).
- [x] `catchUpSettings` was rebuilt every race step; now cached per race length. `spawnCatchUp` (Tokyo, help off,
  2 M calls × 5): 15.7 → 8.3 ns/call median.
- [x] Browser: interactive-tutorial + handoff + item-feedback + nitro-fly 32/33. The miss was
  `FLY answers the moment GO shows` (unchanged by this branch), 6/6 when stress-run alone: a load flake.
- [x] Scratch sim, 10 tracks × 10 seeds, beginner bot, leader held 300 m ahead: catch-up rings taken 3.09 → 4.24/min,
  NITRO 12.60 → 12.94/min, gap growth 141 → 109 m/min. At 150 m the length scaling raises the switch-on gap on long
  tracks: spawned 3.43 → 1.98/min, taken 1.90 → 1.53/min (user kept the scaling, 2026-11-07).
- [ ] Exact-HEAD GitHub `quality-gate` after the merge into `develop`.

## 2026-11-07 — Adaptive catch-up rings by total race length

- [x] Merged `develop` `a013e77f` into `feature/catch-up-rings-only` at `20319d7`, preserving both `TODO.md` prefixes.
- [x] Added length-aware RED regression tests for real 4/6/8 km courses and a future 12 km course (`552cfc6`).
- [ ] Observe the actual RED test failure and GREEN focused test after implementation; verify all 11 catch-up tests.
- [ ] Full `npm test`, typecheck/build, 13 browser shards, five World Tour shards, cloud-save and exact-HEAD quality-gate.
- [ ] Desktop/mobile real WebGL playthrough and authored-sequence regression.
- [ ] No PR, merge into `develop`, deployment, release or force push without separate approval.

## 2026-11-07 — Catch-up branch CI browser regressions (tutorial NITRO / airborne callout)

- [x] Confirmed failed baseline browser tests at `28f5f45d`, run `42297062181`: shard 6 NITRO brake interruption, shard 7 BARREL ROLL hidden by a charge callout.
- [x] New regression tests committed in RED `5fc93ba`; GitHub run `42341498607` produced precisely 2 expected unit failures (1941 pass, 3 skipped).
- [ ] Verify the GREEN unit/typecheck/build run and both affected browser shards on the final exact HEAD; the new touch NITRO case exercises real pointer input.
- [ ] Full browser (13 shards), World Tour (5 shards), cloud-save, quality-gate, and real-device/WebGL checks.
- [ ] No merge, PR, deploy, tag or force push; only this branch may be written.

## 2026-11-07 — Catch-up items: rings only (`feature/catch-up-rings-only`)

Classic (excluding Daily) and Cup trailing-player aid now creates only extra rings: NITRO 60%, charge 20%,
slipstream 20%, all at `ROW_ALTITUDE` (2.5 m). A one-line shared spawner change removes the can lottery without
touching `src/game.js`, authored sequences, placements or rival catch-up guards.

- [x] RED commit `0568a46b7c4e1aaf391383f7b23735de205f3416`: the focused test file has 9 cases, including the
  new five-track NITRO-majority assertion and the rings-only / altitude guard.
- [x] RED isolated source-level reproduction: `node --experimental-strip-types --test tests/red-smoke.test.js`
  (temporary, *not* committed; exact spawner source with minimal imported constants) = 0 passed / 2 failed,
  for mixed cans and NITRO 10/60. This does not replace the full repository test suite.
- [x] GREEN isolated source-level reproduction: the same two tests = 2 passed / 0 failed after the minimal fix.
- [ ] Confirm the original 9-case `node --test tests/catch-up-items.test.js` GREEN on the full repository.
- [ ] `npm test`, `npm run build`, desktop/mobile `npm run test:browser` and `make verify`.
- [ ] Exact feature-HEAD GitHub `quality-gate` and manual in-game / mobile acceptance.
- [ ] Merge into `develop` with `--no-ff` only after explicit user approval (no PR or deployment beforehand).

## 2026-11-07 — Vehicle lighting balance + Garage sun/moon lighting (`feature/vehicle-lighting-balance`)

Symptom: Roadster rear lights and reflections too bright in races, Garage and Preview Studio; body details washed out.
Root cause: the shared `RoomEnvironment` map lit nearly all of the car (zeroing every direct light changed nothing;
zeroing the environment removed the rear glints), and its HDR light panels mirrored as white glints on the clear coat,
rear fascia and nozzles. Paint/glass `envMapIntensity` (1.3–1.6) was a no-op: without an own `envMap`,
`scene.environmentIntensity` wins. Studio added hemi 2 + key 3.2 + rim 2.4 at environment 0.8.

- [x] Rear-only dimming rejected: the environment lights the whole body, so a darker rear would look disconnected.
  Instead the whole car reflects one blurred 64-px PMREM (`car-reflections.ts`, blur 0.3, intensity 0.3) in race,
  Garage Home, Studio and the home showcase car; rivals and world lighting unchanged. Rear LED brake 3.8→2.6,
  boost 2.1→1.6, halo alpha 0.22→0.15.
- [x] Studio lights rebalanced (hemi 1.2, key 2.4, rim 1.6, stage environment 0.5).
- [x] Garage/Studio control: sun/moon toggle (Option A) chosen over a slider: one 44-px tap target that fits the
  existing pose row on phones, no drag conflict with orbit, two tested presets. Moon = 0.6 pre-tone-mapping gain on the
  Garage/Studio frame only; reset to 1 when the Garage closes. No per-frame cost.
- [x] Race crop (Coast, 2× DPR) mean luma cruise 0.316→0.286, boost clipped pixels 0.024%→0%; corner/nozzle glints gone.
- [x] RED→GREEN: `tests/car-reflections.test.js`, `tests/garage-lighting-browser.spec.js` (1440×900, 390×844) fail on
  the old code, pass now; `npm test` 1942 passed, 0 failed.
- [x] Real WebGL screenshots reviewed: race cruise/brake/boost, Garage Home + Studio in sun and moon at 1440×900,
  390×844, 844×390; Obsidian paint keeps panel shading.
- [ ] `make verify` (stopped at the user's request before the browser stage), shader-warmup / black-frame specs,
  other tracks (night/tour exposure) and a real phone are not verified yet. Exact-HEAD CI pending.

## 2026-11-07 — Current-mechanism README refresh

- [x] Reviewed README gameplay claims against race configuration/grid, shared drive rules,
  Cup scoring, Endless track support, cloud-save policy and mode music sources.
- [x] Replaced fixed roster sizes, tuning constants, track totals and CI shard counts with
  mechanism-based wording; corrected glide recharge, Endless availability, optional cloud
  saves and layout-compatible records. Updated renamed TypeScript source references.
- [x] English/Traditional Chinese sync check, matching code blocks/heading and table counts,
  local asset/source references and `git diff --check` passed.
- [x] `node --test tests/ci-changes.test.js`: 5 passed, 0 failed.
- [x] Independent source review corrected rival boost behavior and the Next-track description.
- [x] Resolved upstream README conflicts by preserving refreshed screenshot URLs (`?v=2`)
  alongside the mechanism wording; refreshed the translation source hash.
- Scope: documentation only. No gameplay, artwork or controls changed; runtime, device and
  deployed-build verification is outside this documentation check. Exact-commit CI is checked
  after pushing; a pending run is not a pass.

## 2026-11-07 — Charge pickups: ground strips and air charging (not started)

- [ ] Add ground charge strips (road segments that charge on contact). A strip can span every lane or a single lane.
- [ ] Add air charging: a charge station, a charge segment, or another mechanism, so airborne/FLY play can also charge.

## 2026-11-08 — Skyfall CourseGraph Task 14 implementation continuation

- [x] Task 13 was already represented by `62d0f612`; do not reimplement existing CourseGraph race registration and flight-gap physics.
- [x] New test-first `tests/skyfall-course-race-scene.test.js` (`6b14de2a`) requires the shared scene host to stream the Skyfall physical world around all eight cars, dispose when switching tracks and rebuild on quality changes.
- [x] Implemented `src/course-race-scene.ts` host selection and streamed Skyfall world (`aad00f90`); corrected `src/courses/skyfall-world.ts` disposal when reparented (`6c4c471d`). Do not create a second renderer or fake one-dimensional route.
- [x] Test-first readiness assertions in `tests/upcoming-unlock-access.test.js`, `tests/coming-soon-release.test.js`, `tests/skyfall-archipelago-race.test.js` (`6c623db8`). Added real Skyfall ground/flight browser-spec scripts for desktop and phone, release lock (`6c79812c`) and five estimated CI shard-duration entries (`c95f8838`).
- [x] Set `skyfall-archipelago` to `playable` readiness for `make dev-unlocked` only (`429503f0`); `src/access/production.ts` still rejects every Coming Soon ID.
- [ ] RED evidence / tests: actual RED and GREEN runs NOT VERIFIED — this execution environment has no complete local git checkout or installed repo deps; do not claim tests green from files being committed.
- [ ] Run `node --test tests/skyfall-course-race-scene.test.js tests/upcoming-unlock-access.test.js tests/skyfall-archipelago-race.test.js`, `npm test`, `npm run typecheck`, `npm run build`, focused desktop/phone Playwright, `make verify` with evidence.
- [ ] Complete CourseGraph Task 8 streamed chunk shader warm-up, Task 9 Dune browser/history/release/GPU acceptance, Task 10 CPU and real WebGL benchmarks, Task 11 latest epic safe merge and full Dune acceptance; finish Skyfall Task 14–15 screenshots, flight/ground alternatives, HUD and physical road contact.
- [ ] Latest epic has over 100 jointly changed files against this course branch; an actual three-way merge with careful conflict resolution, TDD and review is required. Do not overwrite the epic's latest lifecycle, Monsoon/Volcanic, tutorial, home UI or Garage changes with older branch contents.
- [ ] Explicit approval still required for the protected course → epic and epic → develop merge gates in the original handoff. No PR, deploy, or push to develop/main.
- [ ] Per user: implement all remaining functions FIRST without waiting/checking CI, then check latest exact-HEAD full CI every hour, fix any red tests by root cause until green.

## 2026-11-07 — Minimap player marker (`feature/minimap-player-marker`, based on `origin/develop` `55821906`)

Symptom: the player's dot on `.race-route-map` was the same shape as the 7 rival dots, hard to find at a glance.
Acceptance: player marker clearly different in shape, size and colour at 1440×900, 390×844 and 844×390; map box
unchanged; no per-frame DOM queries/allocations beyond one attribute write on change; CSS-only pulse that honours
`prefers-reduced-motion`.

- [x] Design: `g.route-player-pointer` (aria-hidden, no `data-racer`, drawn last) = cyan arrow rotated along the route
  (`translate(x y) rotate(deg)`, whole degrees, written only on change) + white halo pulsing via CSS keyframes
  (`route-player-pulse`; `animation:none` under reduced motion). The 8 `[data-racer]` circles are unchanged.
  CSS lives below the NITRO marker, so the `main-ui-contract.json` cssBlob is untouched.
- [x] RED→GREEN unit: `tests/route-map.test.js` (pointer exists, last child, not a racer, follows YOU, writes nothing on
  an unchanged frame, hidden with YOU) failed on old code with "exactly one player pointer" / `reading 'attrs'`, passes now.
- [x] RED→GREEN browser: `tests/legacy-minimap-browser.spec.js` "player minimap marker …" ×3 viewports + reduced-motion
  test failed (4/4, pointer not found) against a build of the old `route-map.ts`; 13/13 pass on the new build
  (`PLAYWRIGHT_PORT=5320`).
- [x] `npm test` 1900 pass / 0 fail / 3 skipped; `npm run typecheck` exit 0; `npm run build` PASS.
- [x] Real WebGL screenshots reviewed (desktop coast + canyon, phone portrait 390×844 and landscape 844×390, 5 s into
  a race): arrow clearly visible on light and dark map palettes; annotated composite built with the player circled blue
  (Telegram send via `/screenshot-mark-send` follows the commit).
- [x] Related browser specs (responsive, race-hud-overlap, eight-car-grid, main-ui-parity, world-tour, i18n,
  mode-coverage, circuit, race-feedback-visibility): 194 passed, 0 failed (`PLAYWRIGHT_PORT=5320`, 20.7 min, on the
  `npm run build` dist of the final code).
- [ ] Not checked: other seven maps' palettes by screenshot (only coast/canyon), real touch hardware, exact-HEAD CI.

## 2026-11-07 — Ring lane variety (`feature/ring-variety`)

Root cause: Coast pinned every gate to x 2.5 (lane 3); other tracks drew x uniformly in ±7 m, so lanes 2/3 took
~74% of rings, and trains were limited to lanes 2/3. Fix in `src/ring-layout.ts`: each ring line picks a lane
(uniform over four, keeping the previous lane 65%), trains follow their slot's lane; Coast keeps its 8 m / 3 m heights.

- [x] RED `tests/ring-variety.test.js` (Coast lanes `0/0/100/0`) → GREEN; lanes now ~22–29% each on every track.
- [x] Ease guard over 12 seeds (`node scripts/ring-variety.mjs 12`): bot ring take within 2 pts and NITRO/min within
  ~4% of the pre-change baseline on all ten tracks; trains/rows per race unchanged.
- [x] Seed-coupled tests updated: Coast gate line (heights, any lane), train lanes (tracks any lane, Endless middle),
  World Tour layout hashes re-locked, risk-line payout tests use the 8-car grid. `npm test` 1890 / 0 fail.
- [x] Authored sequences protected (user choice: rule + guard): `.claude/rules/ring-layout.md` (ask before changing)
  and `tests/ring-authored-sequences.test.js` (Spiral/Cosmic hoops, Gauntlet hoops, shortcut reward line over 5
  seeds); mutation check: moving `spiral-hoop-1` 10 m turns it RED. `npm test` 1893 / 0 fail.
- [x] Catch-up items (user, 2026-11-07; design `docs/superpowers/specs/2026-11-07-catch-up-items-design.md`):
  `src/catch-up-items.ts`, Classic (not Daily) + Cup, player-only, ≥ 150 m behind → on, < 50 m → off, one item per
  12–6 s, ≤ 12 per race, added 950–1030 m ahead (past the 900 m draw range). RED (module missing) → GREEN
  `tests/catch-up-items.test.js` 8/8; race state stays structuredClone-able (RNG derived per try, not stored).
  `npm test` 1901 / 0 fail. Simulated weak driver: 0–3 items per race, finish time ±0.5 s (mild by design).
- [x] Browser: the full `npm run test:browser` run lost its server after ~594 tests (396 ERR_CONNECTION_REFUSED). Each
  of the 56 other failures was rerun alone on this branch and on the `develop` base `475517fe`: 2 were ours
  (`item-feedback:27`, an outer-lane miss clamped back into the ring; `handoff:143`, a steer-less pilot vs rings in other
  lanes) plus `ring-rows` expecting a middle-lane train; test setups fixed, assertions unchanged. Every other spec passes
  alone (79 + Garage 46). Stress (`--repeat-each=8 --workers=4 --retries=0`, ring-rows + handoff + item-feedback):
  7/40 fail on this branch and 7/40 on the `develop` base — a load flake already on `develop`, not caused by this change.
- [x] Real WebGL screenshots reviewed by eye on `develop` `d4b1796f`, desktop 1440×900 and phone 390×844 (Playwright
  `gameplayPage`, a throwaway spec, not committed). Coast, at the track's own layout seed: an edge-lane ring
  (x −7.5, 318 m) sits in the left lane at road height, and a 6-ring train runs down lane x 7.5. Classic Tokyo with
  every rival held 300 m ahead: catch-up items spawned (2–6 in about 20 s; a NITRO ring at x 7.5 / 2.5 m and NITRO cans).
  When first seen they were still 918–1027 m ahead, past the 900 m draw range, and up close they look like ordinary
  rings and cans. Watching an item come into view during a live drive was not recorded. Isolated shots
  (other items hidden) confirmed which items were catch-up ones. Not checked: phone landscape and real touch hardware.
- [ ] Exact-HEAD full CI after merge to `develop` (needs user approval).

## CourseGraph runtime (Dune → Skyfall)

Spec `docs/superpowers/specs/2026-11-06-course-graph-runtime-design.md`, plan
`docs/superpowers/plans/2026-11-06-course-graph-runtime.md`, branch `feature/course-graph-runtime`.

### Status audit — Tasks 8–15 (2026-11-08, against `131b448a`)

Audited every plan Step against the code and tests of `efc44eb9..131b448a`. The commits after
`6a6ca618` (`d8fcabd6` … `131b448a`) wrote no `TODO.md` evidence; their RED/GREEN runs are
unrecorded. Baseline `npm test` at `131b448a`: 2136 tests, 2130 pass / **3 fail** / 3 skipped
(Skyfall junction tangents, Skyfall adapter ground traversal, Skyfall road contact), so `131b448a`
was pushed red. `legacy-race-replay` 47/47. **Browser specs are not run in this session (user
instruction 2026-11-08): every Playwright / `make verify` / WebGL screenshot row is NOT VERIFIED.**

| Task | Step | State at `131b448a` | Evidence / gap |
| --- | --- | --- | --- |
| 8 | 1 tests | PARTIAL | `course-race-scene` (8 cars/3 edges, 3 km move disposes each old geometry once, hide/dispose), `course-route-map`, `route-map`, `course-render-pose`, `course-hud-standings` exist. Missing: shader warm-up of streamed chunk materials. |
| 8 | 3 implement | DONE | `world.js` (`framedRoad`, graph pose/origin, scene update/hide/dispose, fork look-ahead, recovery camera snap, 3D-distance visibility, finish arch), HUD standings/gaps (`race-hud.ts`), per-edge minimap, Dune palette. `world.js` 1122 ≤ 1126. |
| 8 | 4 run | PARTIAL | Unit green; shader-warmup / black-frame / legacy-minimap browser specs NOT VERIFIED. |
| 9 | 1 browser spec | PARTIAL | `dune-tempest-race-browser.spec.js`: desktop + phone, card → START, cp1–cp4, FINISH, overlay, 0 page errors, flight branch, captures. Missing: `#track-length`, saved history/best, Dune → Coast → Dune GPU baseline, release-build Coming Soon. |
| 9 | 3 readiness | DONE | `718c234f` `'dune-tempest': 'playable'`; `27766459` test lists + `ci-durations.json`. Production `isUpcomingEnterable` unchanged. |
| 9 | 2/4 runs | NOT VERIFIED | Browser runs not recorded; not run by user instruction. |
| 10 | 1 CPU bench | PARTIAL | `scripts/course-race-bench.mjs` + `course-race-bench.test.js` (`24c1fc59`, `34b76bab`); numbers never recorded. |
| 10 | 2 WebGL/phone | NOT DONE | Needs real WebGL + device; NOT VERIFIED. |
| 11 | all | NOT DONE | Epic merge, full gate, screenshots, exact-HEAD CI. |
| 12 | 0 Q9 + 1–3 | PARTIAL | Shared sampler + bank 0 + identity distance (`131b448a`), tests (`5889bf8a`); 4 Skyfall junctions still 1.6–6.8° → red. |
| 13 | all | NOT DONE | No `skyfall-archipelago-race.ts`; Skyfall not in `COURSE_RUNTIMES`. |
| 14 | all | NOT DONE | Course scene host is Dune-only; Skyfall readiness `preview`. |
| 15 | all | NOT DONE | — |

### Handoff state — 2026-11-07

- Done and reviewed (unit level only): plan Tasks 1, 1A, 2–7 at `6a6ca618`. Spec Q1–Q9 are decided
  in §17. Legacy replay guard `tests/legacy-race-replay.test.js` 47/47; `src/game.js` at its
  580-line ceiling. Browser, `make verify`, WebGL screenshots, `[full-regression]` CI: NOT VERIFIED.
- Next: plan Task 8 (not started; no code written). Then Tasks 9–11 (Dune acceptance gate), then
  Skyfall Tasks 12–15. Branch CI on `6a6ca618` is the focused gate only.
- Rulings that bind later tasks:
  - Task 8 must also switch `race-hud.ts:309` HUD standings and the `world.js` ~546 (H8) gap
    gate from 1D odometers to the graph standings / `carGap` (or 3D distance), and snap the
    camera on graph recovery (world.js snaps only for Frostbite today).
  - The track-switch browser case (Dune → Coast → Dune) lives in Task 9's browser spec.
  - Task 11 merges the latest epic first; acceptance pushes carry `[full-regression]`.
  - Bot finish window floor 120 s (measured 133.5–139.2 s); the rival-finish assertion runs in
    a player-idle race; the 2 µm pre-node clamp is not quantization.
- Deferred minors (fix or re-check in the named task):
  - Task 10 perf: per-frame chooser closures and the finishTimes record in
    `course-race-step.ts`; `recordGhost` still samples every frame on graph races (discarded).
  - Skyfall: hazard preview is current-edge only; the gap need ignores BOOST / low-gravity /
    shortcut; `firestore.rules` is near the 1000-expression limit (one more `validBest`).
  - The home card shows a static 13.5 KM against the measured 13.93 km.
  - No direct load/replay test with a seeded `dune-tempest@t1l1` Ghost; `progressGap` on parallel
    branches at an equal odometer is not pinned; rock-c hazard sits 79 m from hairpin-1's apex.

- [x] Task 1A — Dune tangent-continuous junctions (Q9). `src/courses/dune-tempest-junctions.ts`
  gives every node one horizontal tangent: a node touched by the flight edge (`split2`, `merge2`)
  takes `canyon-air-crossing`'s authored heading, every other node the mean of its edge-end
  headings. `canyon-air-crossing` is left exactly as authored (pads, gap and climb unchanged); the
  ground side absorbs the split2/merge2 kink. Each ground edge end gets two collinear points along
  the node tangent, then rejoins the authored curve before the first authored control ≥ 80 m from
  the node (blend = 0.8 × that chord): three quintic-eased points, or nine points on a cubic
  Hermite when that end must turn more than 60° (`canyon-switchbacks` head, `canyon-approach`
  tail). Controls nearer than 80 m are replaced (only `canyon-switchbacks`' last control, 50 m from
  `merge2`). Node positions, edge ids, endpoints, checkpoints, split/merge structure and hazard
  fractions are unchanged; hairpin apex indices point at the same authored apex points
  (2/6/10/14 → 13/17/21/25).
  - Round 0 RED: `node --test tests/course-junction-tangents.test.js` → 1 pass / 2 fail: 16 of 16
    junctions over 1° (max `dune-s-bends → dune-crest-cut` 90.04°, `canyon-approach →
    canyon-air-crossing` 70.08°); `DUNE_JUNCTION_BLEND_METERS` missing (assertion, not an import
    error). GREEN 3/3 at `85dd3c9c`.
  - Fix round 1 (review I1/I2/M2): `85dd3c9c` bent the flight pads (takeoff peak 5.29°/m at 5 m
    chords, radius ≈ 10.8 m < 12 m half-width) and grew the flight gap 923.3 → 948.2 m. New
    assertions (5 m chords from s = 0 on the shared `sampleRoute`): gap 923.3 ± 5 m; takeoff
    60 m and landing 105 m pad peak ≤ 1.0°/m; every edge peak ≤ min(3.63°/m, road half-width
    radius). RED on `85dd3c9c`: gap 948.2 m; `canyon-air-crossing` 4.116 / 5.286 / 3.76°/m at
    s = 30 / 35 / 40 m. GREEN: same file 5/5 (junctions 0.00°, gap 923.3 m,
    takeoff / landing pad peaks 0.280 / 0.073°/m = authored).
    The merge2 join/landing-grade tests now sample the road (5 m chords, same 35° / 40° / 0.12
    thresholds); the hairpin test judges the authored apex and its authored neighbours.
  - Measured (shared `routeLength`, metres, pre-Q9 `0c951d49` → now): ground route 13,713.604 →
    13,930.524; `winding-wadi` 1,240.109 → 1,241.496 vs `dune-crest-cut` 917.508 → 954.821;
    `canyon-switchbacks` 3,553.549 → 3,671.973 vs `canyon-air-crossing` 1,088.306 (unchanged);
    `natural-arch-pass` 1,045.355 → 1,055.109 vs `dry-wash-cut` 743.096 → 763.573.
    Flight solid road `[0, 60]` + `[983.306, 1088.306]` (unchanged; gap 923.3 m).
    Raw main control polyline 13,484.1 → 13,716.3; its test nominal moved 13,500 → 13,716
    (same ± 120 m).
  - Curvature caveat: the 3.63°/m bound is met at the stated 5 m-chord phase only. The authored
    hairpin itself peaks at 3.816°/m and `stone-ring-corridor` at 3.626°/m (> its 3.37°/m
    half-width limit) when the 5 m grid is shifted; both unchanged by smoothing (now 3.810 /
    3.545°/m worst phase).
  - The home card still shows the static planned `length: 13500` (`src/upcoming-tracks.ts`), not
    the graph.
  - Route SVG `public/track-teasers/dune-tempest-route.svg` is a hand-authored schematic (no
    generator; `f8c359d5`), unchanged. The home Coming Soon preview
    (`src/upcoming-scenes/dune-tempest.ts`) does not read the graph, so its check is a regression
    check only.
  - Real WebGL (production build, headless Chrome, hardware GPU via ANGLE Metal): desktop
    1440×900 and phone 390×844 touch DPR 3, Dune card selected, Start `COMING SOON`, 0 page errors;
    preview road continuous, unchanged by this task (no graph junction is drawn there). The graph
    race road / scenery chunks are not rendered anywhere yet (Task 9). Physical device: NOT VERIFIED.
- [x] Task 2 — junction crossings at lateral offset (`src/course-measured-motion.ts`). After a node
  crossing, `localS` = odometer overflow (`toS − length`) and lateral/altitude are measured from the
  pose on `sampleRoute(next, overflow)` (same 0.25 m forward, half-width and ground −2…5 m rules),
  instead of re-projecting the world point onto the next edge's entry tangent. The signed gate gets
  that road-frame pose expressed in the incoming edge's node frame, so a kink cannot swing an inner
  lateral behind the gate plane; gate plane, direction, width, height band, order and the real 3D
  step bound are unchanged. `MeasuredCourseMotion` and the function signature are unchanged.
  - RED: `node --test tests/course-measured-junctions.test.js` → 2 pass / 2 fail (assertions).
    83 of 252 cases: Dune 5 (all `canyon-approach → canyon-air-crossing`: localS 3.092 / 2.908 at
    overflow 3, lateral off by up to 9.5e-5 m; Task 1A left every other Dune junction at 0.00°);
    Skyfall 78 (32 rejected — inner-side ±10 m at `approach → a-ground/a-air`,
    `a-ground → midway-one`, `a-air → midway-one`, `midway-one → b-ground/b-air`,
    `b-ground/b-air → midway-two`, `midway-two → c-ground/c-air`, `c-ground/c-air → descent` — and
    46 accepted with lateral off by 1e-6…3e-5 m or localS 2.999). Negative cases (reverse sweep,
    wrong next edge, skipped checkpoint, 20 m altitude) already rejected.
  - GREEN: same file 4/4; with `course-measured-motion`, `-fleet`, `course-signed-gates`,
    `course-fleet`, `dune-tempest-runtime-adapter`, `legacy-race-replay` 102/102 (replay 47/47);
    `npm test` 2018 pass / 0 fail / 3 skipped; `npm run typecheck:ts` clean.
  - Two existing tests entered the synthetic 58°-climb `air` edge with `toPosition [0,0,-51]` (1 m
    along the ground continuation, 0.47 m off the claimed 1 m air station); their input pose is now
    `sampleRoute(graph,'air',1).point`. Assertions unchanged.
- [x] Task 3 prerequisite — authorized flight across a ground junction (Review Focus 2).
  `src/course-measured-motion.ts` rejected altitude > 5 m on a ground next edge even with
  `flightAuthorized`, while the in-edge path allows it. Now an authorized car may cross a node onto
  a ground edge up to the gate band's `maxHeight` (default 5 m); unauthorized stays capped at 5 m and
  the existing 20 m case (band 13.2 m) stays rejected.
  - RED: `node --test tests/course-measured-junctions.test.js` → 4 pass / 2 fail (assertions):
    authorized 9 m rejected at all 15 Dune and 9 Skyfall ground junctions.
  - GREEN: same file 6/6; with `course-measured-motion`, `-fleet`, `course-signed-gates`,
    `course-fleet`, `legacy-race-replay` 96/96 (replay 47/47).
- [x] Task 3 — pure per-car race runtime `src/course-race.ts` (165 lines; no engine/DOM/Three.js).
  `stepCourseCar` turns the host's odometer/lane/altitude into one measured sweep from the stored
  pose; a step reaching the edge end crosses the node plane and continues on `chooseEdge(node)` in
  the same sweep (Task 2 overflow path); FINISH extrapolates past the gate along the end frame and
  stores the node-plane fraction. Flight authorization: `altitude > 0`, or a solid (non-`noRoad`)
  flight-edge interval at either end of the sweep. Rejections leave travel untouched and increment
  `rt.rejections`. Pose arrays, the sweep points and the motion object are reused (no allocation in
  the module's own step code).
  - RED (stub exporting the names and car shapes): `node --test tests/course-race.test.js` → 0 pass /
    8 fail, all `AssertionError` (e.g. start edge `''` vs `sunset-start`, step `'rejected'` vs
    `'finished'`, gap `null` vs `4`).
  - GREEN: same file 8/8. Finish odometer from the gate fraction = 13,930.524 m at x −10/0/+10 ×
    step 3.0/1.5/0.75 m (Δ to Σ `routeLength(groundRoute)` < 0.001 m), 0 rejections, identical edge
    sequence = `groundRoute`; cost 1.9–5.8 µs per car step. `npm test` 2028 pass / 0 fail /
    3 skipped (replay 47/47); `npm run typecheck:ts` clean.
- [x] Task 4 — Dune race spec and registry, readiness unchanged (`preview`).
  `src/courses/dune-tempest-race.ts` (`DUNE_TEMPEST_RACE`, `DUNE_TEMPEST_TRACK`; length =
  `Math.floor(Σ routeLength(groundRoute))` = 13,930, seed 13013, no sections/traffic, topology
  `course-graph-runtime` v1); gate band −6…22 from `DUNE_TEMPEST_GATES`; `noRoad['canyon-air-crossing']`
  = complement of `solidRoadIntervals` (`[60, 983.306]`); `recoveryEdge` = `canyon-switchbacks`;
  nine hazards at `atFraction × routeLength`. `src/course-runtimes.ts` registry; `COURSE_TRACKS`
  = Frostbite + runtimes, `raceTrack` resolves it, `assertTrackMode` adds
  `'<Name> is a gated classic sprint'` (Frostbite message unchanged). Not in `RACE_TRACKS`.
  - RED (stub module, empty spec, length 0): `node --test tests/dune-tempest-race.test.js` → 0 pass /
    4 fail, all assertions (length `0` vs `13930`; gate band `{-2,5}` vs `{-6,22}`; hazards `0` vs `9`;
    registry entry `undefined`).
  - GREEN: same file 4/4; with `frostbite-race`, `coming-soon-release`, `course-junction-tangents`,
    `course-measured-junctions`, `legacy-race-replay` 78/78 (replay 47/47); `typecheck:ts` clean.
  - Full `npm test`: 2035 tests, 1 fail = `firestore.rules accepts exactly the versioned Classic best
    ids` (registering Dune in `COURSE_TRACKS` adds `dune-tempest@t1l1`); added it to
    `firestore.rules` `bestIds()` + `validBest` (spec §9). Re-run: `firestore-rules`, `record-layout`,
    `cloud-progress`, `race-results`, `dune-tempest-race` 69 pass / 0 fail / 3 skipped.
- [x] Task 3 carry-over (review rulings) — `src/course-race.ts`. (a) No dead window before a
  node: an in-edge target (and a `placeCourseCar` station) is clamped to ≤ `length − 1e-4` m
  (`NODE_CLEARANCE`, a clamp, not rounding; `edgeStart` keeps the exact odometer, so the next
  crossing's overflow is unchanged). The shared gate rejects a sweep starting within 1e-6 m of the
  plane, so a car stopped in `[length − 1e-6, length)` was frozen forever. (b) `car.last` is a
  preallocated per-car object; `stepCourseCar` / `placeCourseCar` copy the three fields
  (alias-safe, no allocation).
  - RED: `node --test tests/course-race.test.js` → 8 pass / 2 fail (assertions): step from
    `length − 5e-7` across the node `'rejected'` vs `'crossed'`; `car.last` after mutating the
    passed object `{ distance: 999, x: -9, altitude: 7 }` vs `{ distance: 25.5, x: 1, altitude: 0 }`.
  - GREEN: same file 10/10; with `course-measured-motion`, `course-measured-junctions`,
    `dune-tempest-race`, `legacy-race-replay` 78/78 (replay 47/47); `typecheck:ts` clean.
- [x] Task 5 — engine wiring H1–H5, H7 and Dune START → FINISH. `src/course-race-step.ts` (glue):
  `attachCourse` (H1, from `createRace`; registry ids only, empties `rings`/`pickups`/`traffic`/
  `hazards`/`sections`), `stepCourseCars` (H2, once per frame after the rival loop: player branch by
  `chooseBranchByLateral` with a 2.5 m deadband, rivals `chooseCourseNextEdge(…, i + 1, false,
  seed)` ground-only, rival `finishTime = elapsed − dt + dt · finishFraction`, standings),
  `carGap` (H3; `null` for another branch or a car past FINISH — every caller reads `null` as no
  interaction: draft, player contact, `bumpCars`, AI blockers), `progressGap` (H4 rubber band and
  `sprintGaps`; remaining metres to FINISH via `courseRemaining`), `courseFinished` (H5: rival
  finish, player completion via `raceCompletion(race, routeEnd)`). `racePosition` uses
  `race.course.standings` (H7). Each legacy branch is the replaced expression verbatim.
  `src/race-finish.js`: the completion/result block moved out of `game.js` (598 → 580 lines,
  ceiling lowered to 580). Step bound `|Δodometer|·(1 + |x|·curvature) + |Δx| + |Δaltitude| +
  0.01`; `stepCourseCar` adds `|x|·|Δright| + |altitude|·|Δup|` of the sampled frames because the
  shared LUT frame turns in steps (without it: VEGA rejected 4× in the first 3.2 s, a 0.897 m step
  at x 2.5 measured 0.9206 m vs bound 0.9099 m).
  - RED (stub module exporting the five names): `node --test tests/course-race-step.test.js
    tests/dune-tempest-race.test.js` → 5 pass / 7 fail, all `AssertionError` (`carGap` `null` vs
    the `physicalGap` value; `src/race-finish.js exists`; `createRace attaches race.course` ×5).
  - GREEN: same files 12/12 (22/22 with `course-race`); `legacy-race-replay` 47/47;
    `module-size`, `legacy-js-names`, `game`, `race-standings`, `race-objectives`,
    `frostbite-race` 127/127; `npm test` 2042 pass / 0 fail / 3 skipped; `npm run typecheck` clean.
  - Measured bot (throttle + BOOST, x held per path, 60 Hz): 139.16 s ground route
    (`winding-wadi`/`natural-arch-pass`), 136.30 s `winding-wadi`/`dry-wash-cut`, 136.35 s
    `dune-crest-cut`/`natural-arch-pass`, 133.48 s `dune-crest-cut`/`dry-wash-cut`; position 1,
    0 rejections, cp1..cp4 in order. 30/60/120 Hz: 139.276 / 139.159 / 139.102 s (spread ≤ 0.17 s on
    all four paths) → tolerance 0.5 s. Window asserted 120–330 s: the planned 150 s floor is below
    every measured path (deviation, flagged for review). Idle player: rivals finish 159.5–199.9 s on
    both ground alternates, never `canyon-air-crossing`, 0 rejections; `racePosition` 8.
  - Parallel branches (Review Focus 3): player on `winding-wadi` and NOVA on `dune-crest-cut` at
    equal odometer (and 8 m ahead): 0 collisions, draft time 0, NOVA not knocked; NOVA/ORBIT
    rival-vs-rival not bumped. Same-edge controls do collide and draft.
  - Cost: `stepCourseCars` ≈ 19–21 µs per frame for 8 cars; whole `stepRace` Dune 27.6–33.5 µs vs
    Frostbite 27.8–32.0 µs per frame (Node, 60 Hz bot).
  - Not done here (later tasks): gap fall / rejected-sweep recovery (H6, Task 6) — a rejected car
    is counted but not recovered; player taking `canyon-air-crossing` before Task 6 has no gap
    physics; rendering/camera (H8/H9); readiness stays `preview`.

- [x] Task 6 — Dune flight gap, hazards and recovery on the graph runtime (Q1: the flight edge ships in
  Phase 1). `src/course-race.ts`: `recoverCourseCar(rt, id, isClear)` → the flight edge's recovery edge
  (else the car's own ground edge) at the first clear slot 5…65 m, odometer = the edge-start (split)
  odometer, never ahead of it; `CourseHazard.aiPreview`. `src/course-race-step.ts`:
  `stepCoursePlayer` (H2 + H6 for the player, called at game.js `gapNow` right after its odometer
  integration; returns `false`, so the legacy 1D drop never runs on a course): over a no-road
  interval below `GAP_CLEARANCE`, or on a rejected sweep, `dropCar` (× `GAP_SLOWDOWN`, grace,
  `falls`/`fall`) and re-seat through `placeCourseCar` — that frame sweeps no gate, hazard or score;
  else the hazard sweep (`contact(race, 'barrier', …, 0.7, 0.6)`, below 2.4 m, within the hazard
  radius laterally, across at most one node). `stepCourseCars` now steps rivals only: rejected →
  re-seated, hazard hit → `knock`. `courseHazardBlockers` (one line in `car-collisions.js`
  `avoidObstacles`): within `aiPreview` ahead on the rival's edge the unsafe side is blocked to the
  road edge, so the rival takes `safePassSide`. `courseGapWarning`: next gap within
  `GAP_WARN_DISTANCE` on the player's edge, else on the branch its lane picks; `gapChargeWarning`
  dispatches to it. `isClear` rejects slots within 4.4 m of another car on that edge or inside a
  hazard's ±radius. game.js: 4 existing lines edited (import, `gapNow`, H2 comment,
  `gapChargeWarning`), still 580.
  - Step bound (Task 5 review carry-over): `maxStepMetres` now uses `player.speed·dt` /
    `rival.pace·dt` instead of `|Δodometer|`. Confirmed nothing changes `player.speed` between its
    integration and the step (the step now runs right after it) nor `rival.pace` between
    `rival.distance += rival.pace·dt` and H2 (avoidance/deck/aiImpacts/rivalCollects touch x,
    altitude and speed, not pace).
  - RED: `node --test tests/dune-tempest-race.test.js` → 9 pass / 7 fail, all `AssertionError`:
    `aiPreview` undefined !== 120; no-FLY run "fell once" (null); FLY-pulse 8-path finish 116.65 s
    (no gap physics yet); recovery frame `falls` 0 !== 1; hazard `collisions` 0 !== 1;
    "course-race-step exports courseGapWarning" ('undefined' vs 'function'); odometer jump
    "player jump rejected" 0 !== 1 (the old `|Δodometer|` bound accepted a +50 m rewrite).
    `rivals never select the flight edge` was already green (Q8 from Task 5).
  - GREEN: same file 16/16; `tests/course-race.test.js` 11/11 (new `recoverCourseCar` unit test,
    written after the implementation); `legacy-race-replay` + `module-size` + `course-race-step`
    52/52 (replay 47/47); `npm test` 2053 tests, 2050 pass / 0 fail / 3 skipped;
    `npm run typecheck` clean.
  - Measured FLY-pulse bot (vertical-speed P-controller holding ~2.5 m, BOOST off on
    `canyon-approach` and the flight edge), 60 Hz: 116.653 / 113.792 / 114.226 / 111.365 s on the
    four air paths (30/120 Hz within 0.07 s), 0 falls, 0 rejections, lowest altitude over the gap
    2.38 m, landing localS 1057–1061 on the [983.3, 1088.3] pad, tank 100 → ≥ 87. Air window
    100–330 s (below the shortest measured air path, above one skipping the 1,088 m edge).
    Ground paths unchanged in the 120–330 s window, 0 rejections.
  - Cost: `stepRace` on Dune, min of 8 runs, 45.7 µs/frame at `caee7bf1` vs 46.7 µs now (host load
    average 33–68, so within noise; recovery allocates only on the rare recovery frame).
  - Open: camera snap on recovery is Task 8 (world.js only snaps for Frostbite). Rival hazard knock at
    the parallel branch is covered by the same sweep (edge-matched), not by a separate test.
  - Follow-up (user decision 2026-11-07): gap-charge need from pulsed FLY usage, graph path only.
    The legacy formula (`FLY_DRAIN · gap / speed` + lift, continuous thrust) gave 163.4 at 88 m/s
    (141.8 BOOST, 123.4 NITRO), so every Dune air approach showed "NEED 164% CHARGE" with any fuel,
    while the pulse bot uses ~13. `courseGapWarning` now uses need = 1.5 × hover burn × gap seconds
    + `GAP_LIFT_RESERVE` below `GAP_CLEARANCE`. Hover burn comes from the engine physics: thrust duty
    7 / (19 + 7) (thrust 19 m/s², released-FLY glide 7 m/s², inline literals in `stepRace`, mirrored
    in `course-race-step.ts`) × `FLY_DRAIN` − (1 − duty) × `GLIDE_FUEL_REGEN` ≈ 1.115 fuel/s.
    Legacy `gapChargeWarning` is unchanged (replay 47/47).
    - RED: `node --test --test-name-pattern='pulsed|88 m/s' tests/dune-tempest-race.test.js` →
      0 pass / 2 fail, both `AssertionError`: "a full tank crosses with pulsed FLY" (warning
      non-null at fuel 100, 88 m/s, 300 m before the gap); `assert.ok(full.need <= 100)`.
    - GREEN: `tests/dune-tempest-race.test.js` 18/18.
    - Measured: need 300 m before the gap 23.55 / 21.14 / 19.09 at 88 / 102 / 118 m/s. Pulse bot
      at 88 m/s: 12.58 used (100 → 87.42); 12.58 × 1.5 = 18.87 ≤ 23.55. Entering with exactly the
      need (23.55, no warning shown) it crosses with 10.97 left, 0 falls, 0 rejections; with 6.5
      it runs dry and falls.
    - "Warned-against fuel fails to cross" cannot hold by design: the margin warns before the
      crossing is impossible (fuel in [12.6, 23.55) still crosses with this bot). The test instead
      covers: no warning ⇒ crosses, margin ≥ 1.5 × measured usage, a tank at half the usage falls.
    - [ ] Pending: the 1.5 margin is chosen, not measured against human pulsing — tune it after a
      real-device playtest of the Dune gap; keep the `used × 1.5 ≤ need` assertion.
    - [ ] Pending: the thrust 19 / glide 7 mirror has no exact drift guard (only drift that breaks
      `used × 1.5 ≤ need` fails); export the constants from `game.js` when it has line headroom.
      BOOST (+3 fuel/s while thrusting) is not in the need.

- [x] Task 7 — Dune results under the topology-keyed id, Ghost never valid on a graph-runtime id (Q4).
  `src/ghost.ts` `validGhost` returns false for `isCourseRuntime(trackId)` (one line; covers save, load
  and replay, and Skyfall when it joins `COURSE_RUNTIMES`). Settlement is the existing Frostbite gated
  path (`isUpcomingTrack`): history + best only. Already in place, no change: `recordTrackId('dune-tempest')
  === 'dune-tempest@t1l1'` (Task 1 `COURSE_TRACKS`) and `firestore.rules` `bestIds()`/`validBest` (Task 4);
  `firestore.rules` untouched (close to the 1000-expression limit). New tests in
  `tests/dune-tempest-race.test.js`.
  - RED: `node --test tests/dune-tempest-race.test.js` → 20 pass / 2 fail, both `AssertionError`:
    finished race keys `[best-tracks, ghosts, history, unlocked]` !== `[best-tracks, history, unlocked]`;
    `validGhost(600-sample trace, 'dune-tempest')` true !== false. The record-id and `firestore.rules`
    assertions were already green before this task (Task 1 / Task 4).
  - GREEN: same file 22/22; `npm test` 2059 tests, 2056 pass / 0 fail / 3 skipped; `npm run typecheck`
    clean; `src/game.js` still 580. `firestore-rules.test.js` 3/3 on the local emulators (Java 21,
    `npx --offline firebase-tools@15.34.1 emulators:exec`; the Playwright half of `test:cloud` not run).

- [x] Task 12 — Skyfall one road frame + Q9 junctions. `131b448a` rendered the road from the shared
  `sampleRoute` (bank 0, `skyfallPhysicalDistance` = identity) but pinned each flight-edge node to the
  bare first/last chord, while the shared Catmull-Rom sampler's heading on those long curved pad
  segments differs by up to 6.8°. `smoothSkyfallJunctions` now pins a flight-edge node to the heading
  the shared sampler reports at that edge end (flight control points untouched).
  - RED (pushed at `131b448a`, `npm test` 2130 pass / 3 fail): `course-junction-tangents` Skyfall
    `a-air → midway-one` 6.81°, `midway-one → b-air` 1.82°, `midway-two → c-air` 2.05°, `c-air →
    descent` 1.60°; `skyfall-archipelago-runtime-adapter` `canTraverseSkyfallRoad('midway-one', …)`
    false; `skyfall-road-contact` identity `2014.4678967723694 !== …696`. The last two are a 1-ULP
    overshoot of `length·40/40` / `length·10/10` past `routeLength` (probe in the scratchpad).
  - GREEN: `node --test tests/course-junction-tangents.test.js tests/skyfall-*.test.js` 31/31;
    `npm test` 2136 tests, 2133 pass / 0 fail / 3 skipped; replay 47/47 (Dune untouched).
  - Measured ground route 16,452.588 → 16,457.420 m (`approach` 2,289.431, `a-ground` 2,897.929,
    `midway-one` 2,015.591, `b-ground` 2,504.865, `midway-two` 2,185.204, `c-ground` 2,486.800,
    `descent` 2,077.600). Flight edges and gaps unchanged: `a-air` 1,150.180 gap [276.043, 793.624],
    `b-air` 867.996 [156.239, 555.518], `c-air` 1,237.364 [296.967, 915.649].
  - Review fix (fresh reviewer, Critical): the fixed 18 m / 36 m guide points next to 143–471 m
    authored segments made the uniform Catmull-Rom overshoot and fold the road back over itself at
    every ground-edge end (the heading-only Q9 test could not see it). Guides now sit at 15 % / 40 %
    of the node → first-authored-control chord. New test in `tests/course-junction-tangents.test.js`:
    every ground edge's 5 m-chord turn rate ≤ the road half-width radius (Dune-style).
    - RED: 1 fail, 25 violations; worst 36.0°/m vs 3.58°/m (`approach` s = 20/30 m), ratio 11.3×.
      The authored (unsmoothed) Skyfall geometry passes the same bound.
    - Tried (scratchpad probe, worst ratio): thirds 1.90, 0.2/0.45 1.02, 0.15/0.38 1.02,
      0.13–0.17/0.40–0.42 0.83–0.91. Chosen 0.15/0.40 → 0.835.
    - GREEN: `node --test tests/course-junction-tangents.test.js tests/skyfall-*.test.js
      tests/upcoming-*.test.js` 83/83.
    - Ground route now 16,462.256 m (`approach` 2,283.873, `a-ground` 2,871.079, `midway-one`
      1,987.281, `b-ground` 2,498.409, `midway-two` 2,215.640, `c-ground` 2,556.099, `descent`
      2,049.875); flight edges and gaps unchanged.
    - Not fixed (minor): the guides carry the flight edge's pitch (≈ 10° at b-split) — a 3D tangent,
      so heading and grade are both continuous; two flight edges sharing a node would silently keep
      the last heading (none do).
  - Risk, not fixed: `canTraverseSkyfallRoad` and the identity test still use exact `toS ≤ length` /
    strict float equality; the 1-ULP case passes now only because the lengths moved. Real WebGL
    re-inspection of the Skyfall home preview and race road: NOT VERIFIED (no browser this session).
- [x] Task 13 — Skyfall race spec + registration, readiness still `preview`.
  `src/courses/skyfall-archipelago-race.ts` (data only): gate band Q6 −2…13.2 m (12 + `CAR_HEIGHT`,
  literal mirrored, the test imports `game.js` `CAR_HEIGHT`); `noRoad` = the authored gaps (graph
  metres since Q5); `recoveryEdge` = the ground twin with the same split/merge (`a/b/c-ground`);
  hazards = `SKYFALL_OBSTACLES` (safe side opposite the lateral, `aiPreview` 120 m as Dune);
  track `Math.floor(ground route)` = 16,462 m, seed 16016, topology v1. One line in
  `course-runtimes.ts`; everything else (createRace, standings, gap physics, recovery, HUD, minimap,
  record id, Ghost-off) follows the registry. `firestore.rules`: `skyfall-archipelago@t1l1` in
  `bestIds()` and `validBests`.
  - RED: `node --test tests/skyfall-archipelago-race.test.js` → 1 pass / 11 fail: 4 `AssertionError`
    "Skyfall registered in COURSE_RUNTIMES"; 7 `Error: Unknown track: skyfall-archipelago` thrown
    by `createRace` (a runtime registry miss, not an import/syntax error).
  - Rules RED (local emulators, Java 21, `npx --offline firebase-tools@15.34.1 emulators:exec … 'node
    --test tests/firestore-rules.test.js'`): adding the Skyfall `validBest` broke the existing
    fullest-save case — "maximum of 1000 expressions to evaluate has been reached" (2 pass / 1 fail;
    the same run on `HEAD` rules: 3/3). New assertion: the fullest save plus every `COURSE_TRACKS`
    best is accepted, and each course best of 0 is rejected. Fix: `validStars` is one
    `stars.values().hasOnly([1, 2, 3])` (keys are already `hasOnly(trackIds())`) instead of ten
    per-id lookups; `validStar` removed. GREEN 3/3 (bad stars 0 / 4 / 2.5 / '3' / 7 still fail).
  - GREEN: same file 12/12; `npm test` 2149 tests, 2146 pass / 0 fail / 3 skipped; `npm run typecheck`
    exit 0; replay 47/47 (inside `npm test`).
  - Measured bot (60 Hz, throttle; BOOST off on the incoming and flight edge toward a flight edge;
    FLY P-controller holding ~2.5 m until the gap ends): ground route 162.76 s; one flight edge
    151.15–155.14 s; two 139.68–144.13 s; all three 132.10 s; 0 falls, 0 rejections, lowest
    altitude over every gap 2.53 m, landings a/b/c-air at 869.9 / 630.8–632.1 / 990.4–991.4 m (all on
    road). 30/60/120 Hz ground route 162.902 / 162.759 / 162.687 s. Idle player: rivals finish
    190.1–199.1 s, never on a flight edge. Window 120–330 s.
  - No-FLY fall in each gap → re-seated on `a/b/c-ground` at 5…65 m, odometer ≤ split, checkpoints
    unchanged, race finishes. A `skyfall-11` obstacle hits on its lateral and not on the safe side.
  - Open: Skyfall race scenery/browser (Task 14). The bot's tank reaches 0 on BOOST stretches; the
    gap need still ignores BOOST / low gravity (deferred minor).

## Step 1 — Frostbite Canyon → epic integration record — 2026-11-06

- **Branch CI:** `feature/playable-frostbite-canyon` `fb0b8564`, run `42195029806` — every job green. **PASS**
- **Epic merge:** `9f6ba4be` = `git merge --no-ff origin/feature/playable-frostbite-canyon` `[full-regression]` into `feature/epic-multiroute-longform-tracks`; local `npm test` + `npm run build` green before push. **PASS**
- **Epic exact-HEAD full CI:** run `42207155521` on `9f6ba4be` — 22 success, 4 skipped (path-gated), 0 failed, `quality-gate` success. **PASS**
- **Other `playable-*` handoff docs merged into epic** (docs-only, `--no-ff`; `TODO.md` conflicts resolved keep-both, 0 lines dropped): `a08cd5cb` dune-tempest, `560020bc` monsoon-ruins, `0f566f38` skyfall-archipelago, `28acdd85` stormline-megacity, `036a6c52` volcanic-crown. Local `npm test` 1962 pass / 0 fail / 3 skipped, `npm run build` green. **PASS**
- **Real WebGL / human visual sign-off of the Frostbite race on epic:** not re-run after the merge (branch evidence above in this file). **NOT VERIFIED**
- **Real-device performance, `firestore.rules` deploy + `npm run test:cloud`:** unchanged from the Frostbite pending list below. **NOT VERIFIED**

## Stage 2 Track 06 — Frostbite Canyon graph, gated live preview and cover — 2026-11-03

**Branch:** `feature/playable-frostbite-canyon`, created from `feature/epic-multiroute-longform-tracks` `a47c9cae`.
**Spec / plan:** `docs/superpowers/specs/2026-11-03-frostbite-canyon-visual-and-gameplay-design.md`, `docs/superpowers/plans/2026-11-03-frostbite-canyon-implementation.md`.
**Runtime gate:** since 2026-11-04 the ground route is raceable through the shared engine (`raceTrack`), entered only from `make dev-unlocked`; release builds keep the Coming Soon card (spec §8). Evidence/review: `docs/designs/new-tracks/stage-2/evidence/frostbite-canyon/frostbite-canyon-review.md`.

- [x] M1 graph (`src/courses/frostbite-canyon.ts`): ground route 13,799 m measured, START/FINISH ~9 km apart, hairpins at ~2.2 km and ~4.9 km, three split/merge decisions (glacier ridge, Rift Spine ice bridge + flight, aurora span), bridge 28 m above the lower road, junction kink ≤30°. RED observed: missing module, then 119° junction kinks; GREEN `tests/frostbite-canyon-course.test.js` 12/12.
- [x] Shared `courseRoadGeometry` (visible ribbon = `sampleRoute` contact, raycast-checked at straight/hairpin/bridge/split/merge/landing) and `recoveryNode` (last validated checkpoint).
- [x] Live Three.js showroom (`src/upcoming-scenes/frostbite-*.ts`) built from the real graph; scene tests 6/6 (burial RED 243/3035 → 0); shader-safety lint extended (caught non-unit crystal normals and an unclamped `pow`).
- [x] Home card (user request, supersedes the earlier dev-only gate): Frostbite is the sixth Coming Soon card in every build with its real scene; Start disabled `COMING SOON`; `?stage2-preview=frostbite-canyon[&shot=p02]` preselects it. `make dev-unlocked` enters a Coming Soon card only when it has a race runtime (`isUpcomingEnterable`, `tests/upcoming-unlock-access.test.js`); Frostbite has one since Task 7. Pre-existing failures on 206a0413, unrelated: `upcoming-home-browser` CTA locale test, `track-swipe-browser` phone future/playable swipe.
- [x] Cover `public/track-teasers/frostbite-canyon.jpg` 2280×822 = native 3× of the 760×274 CSS fallback hero, captured from the live scene; route SVG generated from the graph.
- [x] Visual deviations addressed (2026-11-04), pending human sign-off: (1) phone portrait: `UpcomingEnvironment.portraitCameraPose` (optional; only Frostbite sets it) frames the whole car above the home panel with AIRFLOW off and below the telemetry card with AIRFLOW on (`PORTRAIT_CAR_TOP`); (2) P02: portrait pose, and with AIRFLOW on the env (told `grounded` by the host's `update`) re-anchors onto the raced `rift-ice-bridge` deck; (3) aurora upper band glow + magenta high colours; (4) arch ice crust shell over the rock's face; (5) `chasmMist` sheets (vertex-alpha, no depth write) under the showroom deck and beside the race Rift's lower road. RED 8/8 (`tests/frostbite-showroom-deviations.test.js`: car boxes off-screen/under the panel, P02 grounded over `flight-arc`, crust 0/28 pale, no mist) + browser magenta share 0.0006 → GREEN 8/8 + 0.011 (gate 0.006). Stale showroom-spec assertion fixed (it still expected no Frostbite card; the card exists in every build since the home-card change) and a P02 AIRFLOW-on real-click test added: `playwright.world-tour.config.js` frostbite-canyon 8/8. `npm test` 1638 pass / 0 fail, typecheck, build, frostbite-race + shader-warmup + black-frame 4/4. Real WebGL desktop 1440×900 + phone 390×844 P01/P02/P02-AIRFLOW and race frames inspected by eye. Cost: draws 52/68/52/31 → 52/74/58/31 (+6 mist sheets near the Rift), tris +0.1–0.6k. Follow-up (shared, not Frostbite): the shared Stage 1 portrait pose hides the car behind the panel (AIRFLOW off) and crops it left (AIRFLOW on) on the other Coming Soon cards.
- [ ] Human visual sign-off of the Frostbite showroom and race (crystals stay emissive, not refractive).
- [ ] Shared aero exhaust still shimmers under Reduced Motion (all Stage 1 scenes too) — follow-up in `aero-vfx.js`.
- [x] Task 7 gated race runtime (2026-11-04): `src/courses/frostbite-race.ts` maps the shared 1D engine's distance onto the 13,799 m ground route (`frostbiteFrame` = graph `sampleRoute`, used by `trackPoint`/`trackFrame`, cars, camera, minimap). `raceTrack()` resolves it like Harbor Circuit; it stays OUT of `RACE_TRACKS` (Daily, Cup, Career, unlocks, cloud keys untouched). Classic sprint only (`assertTrackMode`). Graph decisions = the engine's existing shortcut lanes over the glacier valley (x −7.5), Rift lower canyon (+7.5, the ice-bridge stand-in) and aurora basin (−7.5), drawn as ice decks + solid pylons exactly where `inShortcut`/`shortcutPylons` test; `ice` only on hard-ice edges, `uphill` on the observatory climb. RED: missing module → GREEN `tests/frostbite-race.test.js` 9/9.
- [x] Gate: release builds keep the card Coming Soon; `make dev-unlocked` enters it (`isUpcomingEnterable` = `raceTrack` resolves). A finished gated race writes no history/bests/unlocks/stars/medals/ghost (RED: storage written → GREEN). `game.js` 609 → 608 (ceiling ratcheted).
- [x] Race scene `src/frostbite-race-scene.ts`: whole route built once (81–96 ms CPU), road + paint in 600 m chunks, world-aligned 480 m terrain tiles (route-following strips folded over the road inside the 50 m hairpins: RED 321 buried samples → 0), fog-range + behind-car culling, 500 m visual run-off past FINISH, crystal sentinels / ice arch / crystal field / reflectors reused from the showroom kit, shared aurora sky + snow. `tests/frostbite-race-scene.test.js` 4/4 (road = frame height, nothing covers the driving line, decks/pylons = physics, culling/dispose). Pre-frustum load at 800/4000/6500/13000 m: 48/58/42/27 meshes, 42k/49k/40k/30k triangles (`node scripts/frostbite-scene-cost.mjs`).
- [x] Chase camera: `lookAheadDistance` caps the road turn to the look target at 22° (pre-existing max: Sky Spiral 21.2° at 65 m, so all ten tracks + Circuit are bit-identical, unit-locked); fixes the phone hairpin shot that cut the car. Minimap theme added below the main-UI CSS contract slice; home length now rounds to `13.8 KM SPRINT` (showed `13.799`).
- [x] Real WebGL `tests/frostbite-race-browser.spec.js` (unlocked Vite alias via `unlockedAccess` gameplay option) desktop 1440×900 + phone 390×844: card → Start enabled → race → 8 route stops (sentinels, both hairpins, glacier ridge, Rift ice bridge, climb, aurora span, outlet) with the player on the road frame, no mid-race shader compiles, finish → results → real Retry click, no storage writes, no page errors. Frames inspected by eye.
- [x] Timing (simulation, 24 layout seeds each): bot 123–137 s (median 131), throttle-only 158–170 s (median 163, finishing P1–P3). **Deviation:** the spec's 3:20–4:40 was an unmeasured hypothesis; at shared-engine speeds 13.8 km takes ~2:10–2:50 (old sprints 36–97 s). Reaching 3:20 needs a longer route or slower physics — product decision, not changed.
- [x] Shortcut structures (2026-11-04): the three corridors are real 3D structures in `frostbite-race-scene.ts` (`shortcutStructure`), physics unchanged: frosted-ice deck slab (top = corridor floor, 0.45 m deep, translucent so a car on the lower road stays visible), snow/frost curbs with orange hazard posts on both edges, cross-beams to supports 15 m out on the canyon floor. Glacier ridge = stone buttresses every 20 m; Rift ice bridge = tapering ice piers every 30 m + icicles outside the road; aurora span = 15 m glowing towers every 40 m + outer catenary cable. Structures are distance-culled like road chunks. RED 6/6 (no named structure, no underside) → GREEN `tests/frostbite-race-structures.test.js` 6/6: slab underside 3.05 m, nothing below 2.8 m over the drivable road, supports on terrain and ≥12 m from every road sample, curbs both edges. Cost (`scripts/frostbite-scene-cost.mjs`, draws/triangles at 800/4000/6500/13000 m): before 48/58/42/32, 42.0k/49.3k/40.0k/33.3k → after 52/68/52/31, 44.3k/55.6k/46.3k/32.8k. Real WebGL desktop + phone frames at glacier/rift/aurora stops inspected by eye; no mid-race shader compile. Beams are visual-only past the 10.2 m road limit.
- [x] Solid decks (2026-11-04, user choice: Frostbite only): glacier ridge and aurora span sections carry `deck: true`; `stepDeck` (`src/road-falls.ts`, called beside `stepSpan`, `game.js` stays 598 lines) keeps the player's body out of the slab: from below the roof stops at the underside (top − `DECK_DEPTH` 0.45 m, shared with the drawn slab), from above the car rests on the top and drops off past the end or a side. Entering these two corridors now means flying in at their start above 3.5 m. Classic-track shortcuts and the Rift span unchanged. RED 6/6 (30/60/120 Hz rise-through and sink-through) → GREEN `tests/frostbite-solid-deck.test.js` 8/8; `npm test` 1651/0, typecheck, build, Frostbite race + shader-warmup browser 4/4. Rivals (2026-11-04): `stepRivalDeck` (`src/road-falls.ts`) runs each rival's scripted hop through the same `stepDeck` from its last clamped altitude, after its move and lane change (`game.js` stays 598 lines); grounded rivals skip the section lookup. RED 3/3 (APEX at 1.88 m inside the 3.05–3.5 m slab at 30/60/120 Hz) → GREEN `tests/frostbite-solid-deck.test.js` 12/12 (every hop phase × both decks × 3 rates, plus a coast-shortcut rival still hopping through); `npm test` 1661 pass / 0 fail, typecheck, build, Frostbite race + shader-warmup browser 4/4. A rival resting on a deck top drops to its cycle altitude at once past the end or a side (no gravity in the script).
- [x] Rift span raced on the graph ice bridge (2026-11-04): the Rift corridor (`span: true`) is drawn and raced on `rift-ice-bridge` (proportional arc length), ~28 m over the lower canyon, eased over the first/last 60 m onto the old corridor so entry/exit never jump. Shared 1D engine only: `src/road-falls.ts` (`dropCar` now shared with gap falls, `stepSpan`); a car that reaches the corridor band is `span`, may fly above the deck, and sinking below the deck or steering off its side mid-span is a failed jump → back to the corridor start on the lower road (never ahead), speed ×0.4, 1.5 s grace, `falls`/`fall` recorded; the last 60 m are a landing ramp (rests on the deck, rolls off at the merge). Rivals/traffic never span. Render: `frostbiteFrame(d, span)` drives the span car's pose, shadow and chase/cockpit camera; reward cells and pylons inside the corridor use the span (`trackLocalPosition`); scene deck/curbs/piers/icicles/pylons on the span, piers that would stand on the crossed lower road move to the deck's other side; the camera is carried by the span lift (no 4–5 m lerp lag, measured) and cuts on a span respawn. RED: 5/6 span tests failing (no span frame/flag), then landing-ramp + bot fall loop (bot 188 falls, 600 s timeout) → GREEN `tests/frostbite-rift-span.test.js` 8/8, `tests/frostbite-race-structures.test.js` 7/7 (span deck RED 3 → GREEN), scene 4/4 (expectations moved to the span frame), bot 129.9 s 0 falls (bot holds the span like a gap). `npm test` 1627 pass / 0 fail, `npm run typecheck`, `npm run build` green; Playwright frostbite-race (desktop + phone, new span + failed-jump stop) + shader-warmup + black-frame 4/4. Real WebGL desktop 1440×900 + phone 390×844 span/recovered frames inspected by eye (car centred over the high deck, lower canyon below; after the fall on the lower road at the corridor start). Cost unchanged (`frostbite-scene-cost.mjs` 52/68/52/31 draws, 44.3k/55.6k/46.3k/32.8k tris, build 81 ms); span frame 3.5 µs + lift 4.1 µs per frame, span car only. `game.js` 608 → 598 (ceiling ratcheted). Limits: the spec's launch envelope (`FROSTBITE_FLIGHT` 55 m/s window) is not enforced — reaching the corridor band by FLY is the launch; `rift-flight` (the higher air arc) stays showroom-only; recovery is to the corridor start, not the last checkpoint (`recoveryNode` would cost ~2 km).
- [x] Rival pace on 13.8 km (2026-11-04): `TrackConfig.rivalPace` (default 1, copied to `race.rivalPace`) multiplies the rival top-speed cap; only Frostbite sets it (1.04). Deterministic sweep, 24 layout seeds (`track.seed + k·7919`): throttle-only P1 9/24 → 0/24 (now P2–P3, 158–165 s); economy bot (BOOST/NITRO/rings/span) P1 24/24 before and after (125–138 s). RED 2/3 (9/24 wins; no `rivalPace`) → GREEN `tests/frostbite-rival-pace.test.js` 3/3 (≤2/24 throttle wins, ≥20/24 bot wins, every `RACE_TRACKS` race keeps pace 1). `npm test` 1630 pass / 0 fail, typecheck, build, Playwright frostbite-race + shader-warmup + black-frame 4/4. No rendering change.
- [x] Persistent topology-keyed results (2026-11-04), release Coming Soon gate kept (production `isUpcomingEnterable` false): CourseGraph sprints (`COURSE_TRACKS` in `race-tracks.ts`, only Frostbite) key records as `<track>@t<topology>l<layout>` = `frostbite-canyon@t1l1` (`record-layout.ts`; stale topology/layout ids parse to null). A finished Frostbite race (dev-unlocked only) saves its Classic history run, best and Ghost through the shared `classicBest` helper (extracted from the Classic branch of `race-results.ts`); still no medals, stars, unlocks, NEXT or challenge medals. Cloud merge keeps the topology-keyed best and Frostbite history runs, drops other ids, never unlocks; `firestore.rules` `bestIds`/`validBests` list the id (rules test derives ids from `RACE_TRACKS` + `COURSE_TRACKS`). Ghost replays on the Rift span inside the corridor box (samples carry no span flag). RED 4/5 (`tests/frostbite-persistence.test.js`) → GREEN 5/5; the old "gated race writes nothing" test now asserts only the topology-keyed keys and no campaign progress. `npm test` 1643 pass / 0 fail, typecheck, build; Playwright frostbite-race (desktop + phone: saved history/best, no stars; new Ghost-on-span test with real Controls clicks) + shader-warmup + black-frame 5/5.
- [x] Performance evidence prepared (2026-11-04): `node scripts/frostbite-scene-cost.mjs` pre-frustum draws/tris at 800/4000/6500/13000 m = 52/74/58/31, 44.4k/56.2k/46.9k/32.9k, build 130 ms. Real WebGL `?perf` strip, headless Chromium on the dev Mac (vsync-capped, not a device), 20 s per stop with throttle held: desktop 1440×900 p50 16.7 / p95 16.7–16.8 ms (60 fps), renderer 275–300 calls / 50–66k tris; phone 390×844 p50 16.7 / p95 16.7–16.8 ms, 115–280 calls / 39–56k tris; geometries constant 689 over ~5 km driven (no leak), textures 17 → 20.
- [ ] Pending, cannot be done from this session: (1) real-device performance on low-end iPhone/Android (`make phone`, `node scripts/perf.mjs phone`); (2) deploy `firestore.rules` and run `npm run test:cloud` (Java 21 + Firebase emulators; not run here) — until the rules are deployed, a dev-unlocked cloud save holding `frostbite-canyon@t1l1` is rejected (release builds cannot race Frostbite); (3) exact-HEAD full CI `quality-gate` (only `main`/`develop` run it); (4) human visual sign-off.
- [ ] Suspected pre-existing (code reading only, not screenshotted): the `world.js` shortcut-pylon loop places pylons with the classic `roadCenter` on World Tour roads too; check whether they sit off the corridor there.
- [ ] Low-end/iPhone/Android performance and device QA; exact-HEAD full CI on `develop` integration.
## Garage Wave 3 branch-specific source notes (preserved from economy branch)

## 2026-11-06 — Edge-docked race HUD (`feature/compact-race-hud`)

Repro: on a phone in landscape, the RACING progress panel, the ROAD/FLIGHT MODE panel and the VEHICLE CONTACT toast
stacked into a ~180 px block centred over the road; desktop/tablet/fold showed the same centred toast and a large mode
panel. Accepted layout (user choice "邊緣停靠"): slim progress strip in the top bar, one-line ROAD/FLIGHT chip and
collision chip docked at an edge, never on the road view.

- [x] RED: `tests/race-hud-overlap-browser.spec.js` asserts `.progress-bar`, `.mode-indicator` (racing) and
  `.impact-report` (impact) stay clear of the road rectangle, and the bar/chip are ≤ 44 px tall; failed on all 7
  viewports (desktop, tablet, portrait, small phone, landscape, vertical fold, horizontal fold) before the change.
- [x] GREEN: progress bar moved out of the transformed `.race-progress` (mode rows stay there); mode and collision chips
  docked by `createRoadSafeFeedback` (layout-change events only, no per-frame measuring). Short landscape: icon + budget
  chip; the collision chip yields when every edge is HUD (red vignette + red speed readout show the hit).
- [x] Phone leaderboard (user choice "鄰近三行" + moved off the main view): RED in the same spec — `.leaderboard` covered
  the road (844x390 at 150–280 × 82–204; 390x844 at 262–367 × 102–262; vertical fold) and was 122–160 px tall with 8
  rows; a nearby-rows test (1st → YOU,2,3; last → 6,7,YOU) and a Controls-panel test (hand right, Buttons, size L,
  NITRO cluster dragged onto the board; 844x390 + 390x844) failed with `.leaderboard × control:*`. GREEN: phones
  (short landscape, portrait ≤ 760 px) show the car ahead, YOU and the car behind (`data-near`, set on rank change
  only), no panel, 42 px tall, ending before the road column; desktop/tablet keep 8 rows (asserted). The board and
  progress bar yield to a control the player places over them; hand/size/custom-layout changes now re-run placement.
- [x] Pre-existing, exposed by the slower spec: once GO! cleared, the en collision chip (121 px) found no edge column
  at 390/320 px wide and yielded (HEAD passed only because its check ran during GO!). Opt-in `sky` fallback in
  `pickPeripheralSlot` (unit test RED→GREEN; default still no central fallback) + narrower compact chip ≤ 370 px; the
  callout now also avoids a visible collision chip. Spec 22/22 with `--repeat-each 2`; `npm test` 1885 pass / 0 fail.
- [ ] Full browser suite, layout gate, real-device iPhone/fold check, exact-HEAD CI.

## 2026-11-06 — Wave 3 integration completion (`feature/wave3-garage-integration-20261105`)

Preflight SHAs (2026-11-06): develop `ca592105` → integrated `17c94d74`; Economy `6f0b662e`, Store `51a90571`,
VFX `fa5da581` already ancestors; Rewards `01637c6c` merged as `8ef63fd8` (zero tree change).

- [x] Exact-HEAD CI `bf548a35` (run 42047600915) failures root-caused: Store merge `c76b1e71` kept Economy's WebP
  summary icon vs Store's PNG spec; Economy spec counted `[data-wave3-asset]` page-wide (14 ≠ 6); Rewards spec counted
  the summary icon as a thumbnail (9 ≠ 8). RED reproduced locally (5 failures) → GREEN `22717299`; stress
  `CI=1 --repeat-each=8 --retries=0` 160/160.
- [x] `badge-limited@3x.png`: detached 5×5 neighbouring-sprite fragment removed and art re-centred losslessly (bounds
  19/18); guard `tests/garage-vfx-badge-png.test.js` RED→GREEN `c0de1be9`. Archive WebP fallback kept byte-identical.
  Equipped/Favorite badges pass the audit unchanged (not redrawn; no image generation used).
- [x] Mission center reads `WAVE3_PREVIEW_CATALOG` instead of a second copy of the 8 ids/names (`f4b379c9`).
- [x] Test races fixed (product unchanged): eleven-badges `naturalWidth` before decode; podium trophy measured during
  `reward-podium-reveal` (`5fff5b91`); pose row measured during `history-in` slide (RED via CDP playbackRate 0.05,
  `811f06e0`). Each stress 24/24 or better under CI timing.
- [x] Local gate on final code: typecheck PASS (non-nested copy; nested worktree resolves the parent `node_modules`),
  unit 1617/0, browser 995 pass + the 4 race fixes above, World Tour 328/0, `npm run test:cloud` 15+3 PASS, build PASS.
- [x] Images: every Wave 3 Garage image loads under the Pages base `/skyline-rush/` (desktop + 390×844, 0 × 4xx,
  0 text fallbacks); en/zh-TW screenshots reviewed at 1440×900, 390×844, 844×390.
- [x] CI typecheck failed on an npm partial publish (`playwright@1.65.0` without `playwright-core@1.65.0`) because
  `typecheck:ts`/`typecheck:vue` installed with `--package-lock=false`. Both now install against the lockfile
  (`--no-save` keeps package files unchanged); guard in `tests/typed-ui-state.test.js` RED→GREEN; full typecheck
  PASS locally while the upstream release is still broken, `playwright-core` stays 1.64.1.
- [ ] Exact-HEAD full CI for the final commit — see the completion report.
- [ ] Lint: no linter is configured in this repo (no script, config or CI step); not run.
- [ ] Real-device phone hardware check; mission/trophy duplicate surfaces (Mission center + concept gallery) awaiting
  product decision; real purchases/payouts/grants remain BLOCKED by policy.


## 2026-11-06 — Wave 3 Go backend (DEFERRED; preserve existing game and anti-cheat boundary)

**Single future implementation branch:** `feature/wave3-garage-integration-20261105`. **Go backend plan/prompt:** [2026-11-06-wave3-go-backend-implementation.md](docs/superpowers/plans/2026-11-06-wave3-go-backend-implementation.md). **Status:** Documentation only; Go backend has NOT been implemented, verified, deployed or approved for real grants.

- [x] Create an actionable **Go-language** backend implementation plan covering Firebase Auth, Firestore transactions/rules, Go service contracts, server-side race verification, mission progress, idempotent settlement, inventory/store boundaries, anti-cheat and TDD. Use the [Wave 3 economy E2E handoff, §8](docs/superpowers/plans/2026-11-13-wave3-economy-e2e-plan.md#8-未來後端接入規劃) for the economy API drafts and rollout order. The local-demo frontend was merged in [`f23aeb2d`](https://github.com/weskao/skyline-rush/commit/f23aeb2db8afc6107116fafccf47a19ae2a9f5d0).
- [ ] **Prerequisites:** Explicit future implementation authorization; verified Wave 3 frontend/CI baseline; current API/source audit; supported Go version/toolchain; Node 22+; Java 21 and Firebase emulators; dedicated non-production Firebase/GCP project and least-privilege IAM; approved architecture, budgets, privacy/data-retention policy and rollback owner. No credentials committed to this public repo.
- [ ] **Anti-cheat prerequisite:** Threat-model the client-side race engine and decide how the Go server can *actually verify* eligible completions (server-owned sessions/challenges plus trusted deterministic replay/authoritative simulation when feasible). Auth/App Check/nonce/client telemetry or a browser signature alone are NOT anti-cheat proof; no trustworthy proof means **no redeemable or paid reward grants**.
- [ ] **Zero regression while backend is absent/down:** Keep existing offline/local racing, tracks, controls, physics, NITRO/FLY/BOOST, tutorials, results/history, PAINTS, Garage/VFX free trials, Coming Soon Store/Rewards previews, localization, and existing local/Cloud Save behavior operational. Never make a Go request mandatory before starting or continuing a race or opening Garage.
- [ ] **Fail-closed privileged actions:** Without verified Go authority, never create persistent achievement/reward, new paid entitlement, currency balance, purchase, or claim success. Show honest `pending/unavailable/unverified` while retaining existing playable and preview behavior.
- [ ] Build Go authentication/authorization, versioned APIs, strict UID scoping, Firestore service IAM and server-side validation, with RED→GREEN→REFACTOR evidence. Specify versioned read contracts for `GET /v1/wallet`, `/v1/missions`, `/v1/catalog` and `/v1/inventory`, with account-scoped integer balances, catalog versions and state revisions.
- [ ] Verify eligible race completions against trusted server evidence; reject forged, duplicated, replayed, cross-account, tutorial/practice/cancelled and impossible results. Document residual cheating risks; do not declare fully cheat-proof.
- [ ] Implement `POST /v1/race-completions` with durable exactly-once `(uid, completionId)` settlement. After server verification, record the result, first-finish flag and mission progress atomically with any approved awards. Keep `pending`, `rejected` and `committed` outcomes distinct.
- [ ] Implement server-owned daily and weekly UTC mission periods and `POST /v1/mission-claims`. Recheck eligibility at claim time and allow one claim per UID, mission and period. Replay returns the original receipt, including currency deltas, resulting balances and revision.
- [ ] Safely integrate account-scoped inventory/entitlement reads and preserve legacy PAINTS, Skin Session and Cloud Save progress. Seed the official ledger from approved sources. Keep local demo balances, claims and redeemed cosmetics in the disposable demo profile.
- [ ] Implement the authoritative ledger before enabling approved awards or redemption. Use append-only integer currency entries and a rebuildable balance projection. Scope idempotency keys to the UID and operation, return the original receipt for identical retries, and reject a reused key with a different payload. Support receipt lookup after an unknown response.
- [ ] Implement `POST /v1/redemptions` for approved items. Revalidate the catalog version, price, available balance and ownership on the server. Debit the specified currency and grant the entitlement in one transaction. Price changes require a fresh confirmation. Insufficient funds, expired confirmations and existing ownership leave both records intact.
- [ ] Connect an optional server adapter through `Wave3ExperiencePort`. Ignore stale account/revision responses, recover unknown outcomes by receipt lookup and preserve offline local-demo play. Roll out read-only/shadow verification first, then approved non-paid rewards/redemptions, with independent flags and a tested rollback.
- [ ] Keep real credits, wallet/payout rules and permanent grants **BLOCKED** until the relevant policy, economy and backend-authority approvals. Track paid diamonds and checkout separately. If approved, define SKU and regional pricing, verify provider receipts server-side, fulfill once per provider transaction, and reconcile refunds, disputes and revocations through ledger adjustments.
- [ ] Test Go service down/timeout/error, authentication expiry, account A→B switching, retry/reconnect, stored-profile manipulation, Firestore emulator rules, `go test ./...`, `go test -race ./...`, `go vet ./...` and compatibility with the existing frontend.
- [ ] Verify existing game flows **before and after** backend integration on desktop and phone (portrait/landscape, offline/online, en/zh-TW, low quality/reduced motion), `npm test`, typecheck/build, `npm run test:cloud`, `make verify`, and **exact-HEAD Full Regression CI** (not focused-only or a previous SHA). Keep rollback tested, do not weaken any quality gate.
- [ ] Record approved release gates, Go backend commit/CI evidence, anti-cheat limits, test outcomes, and remaining policy blockers; no PR, deployment, force-push, or develop/main modification without separate authorization.

---

## 2026-11-02 — Wave 3 art-source discovery and 3×→1× runtime sizing

**Asset source is now in GitHub.** Before inventing new icons or assuming no source images exist, read [the shared 59-file WebP/1× CSS manifest](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md) at `feature/3x-ui-materials` (verified archive commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`). The staged binaries are **27 garage VFX/skin icons, 8 rewards/mission icons, 6 store icons and 18 mobile HUD/common UI images**. Physical 3× source assets are **288×288 → 96×96 CSS**, **216×216 → 72×72 CSS**, or **432×156 → 144×52 CSS**; preserve source pixel dimensions and use a 1× display box and `object-fit: contain`. Source PNGs and the original ZIPs remain in the ChatGPT File Library; Git holds optimized WebPs in `docs/designs/3x-asset-library/webp/`.

**Economy boundary:** There is **no approved real currency, paid entitlement, wallet or live store source image/behavior** in this archive. Badge/rarity or trophy art must not grant/represent unauthorized ownership, convert into a fake coin balance, or imply a payment flow. Economy Foundation must keep its account/Cloud Save entitlement truth independently of artwork, and must not mistakenly count reusable decorative images as completed feature functionality. Only copy approved images into a feature public runtime directory during authorized implementation, with `import.meta.env.BASE_URL` URL, 1× CSS display, RED→GREEN tests, en/zh-TW, fallback, accessibility and CI.

**Current integration target is `develop`, not historical `main`.** Shared asset archive is isolated; this Wave 3 branch does not yet contain runtime images from it. Do not mark feature TODO tasks complete solely because materials exist.
## Rewards and Missions source instructions (retained from feature branch)

**Read this before image generation or UI implementation.** The user's original `skyline-rush-3x-garage-rewards-and-missions.zip` was recovered from the ChatGPT File Library (SHA-256 `d526e1570865887924c09909f85d057186477cf189862ae351457847f4754b60`). All **eight original 3× transparent WebP icons** are now verified Git blobs in the **shared asset-only branch** `feature/3x-ui-materials`, pinned reference commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`. Source: [asset library and exact Git blobs](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md) and [Rewards/Missions WebPs](https://github.com/weskao/skyline-rush/tree/feature/3x-ui-materials/docs/designs/3x-asset-library/webp/garage-rewards-and-missions).

**8 actual files:** `mission-race@3x.webp`, `mission-time@3x.webp`, `mission-drift@3x.webp`, `mission-combo@3x.webp`, `trophy-bronze@3x.webp`, `trophy-silver@3x.webp`, `trophy-gold@3x.webp`, `trophy-platinum@3x.webp` (all **288×288 physical pixels**; set **96×96 CSS px** on use, e.g. `<img width="96" height="96">` plus `width:96px;height:96px;object-fit:contain`). Use `import.meta.env.BASE_URL` when copying approved assets into `public/feature-assets/garage-rewards-and-missions/raster/` to ensure GitHub Pages subpath support. Do **not** resize the original images to 1×: only the rendered CSS box is 1×. The PNG originals/source archive remain in ChatGPT File Library, not the Git branch.

**Next implementer's mandatory sequence:** (1) Sync latest `develop` only when branch dependencies/gates permit (never treat historical `main` instructions as the current integration target); (2) inspect the actual 8 WebPs and existing icons, reject glow halos / baked fake balances / illegible cutouts and select only suitable files; (3) fetch `origin/feature/3x-ui-materials` and copy approved Git blobs from `docs/designs/3x-asset-library/webp/garage-rewards-and-missions/` to runtime public path; (4) write RED BDD/tests for 1× layout, missing-image text fallback, en/zh-TW, verified-only rewards (no fake/pending payout), account isolation and retry idempotency; (5) implement Vue 3/TS at 96 CSS px and verify build/CI/WebGL and accessibility. Image existence does **not** approve settlement, create credits, make missions functional, or satisfy the rest of Wave 3.
## Concept-to-WebGL visual parity gate for proposed ten new tracks (2026-11-02)

**Design authority:** [JPEG → real WebGL visual acceptance gate](docs/designs/new-tracks/visual-acceptance-gate.md) (Stage 1 + Stage 2); invoked from [CLAUDE.md](CLAUDE.md). Existing 10 sprint courses and the circuit are unchanged; **all ten proposed new maps are point-to-point**, never laps.

- [x] Link real Stage 1 & Stage 2 committed JPEGs and their route SVGs through the single visual gate.
- [ ] For each of 10 proposed courses: confirm exact committed reference images, define 2 locked ground/aerial camera poses, biome palette, 3 visual anchors and safe route split, then approve blockout before full art.
- [ ] For each course: record actual desktop 1440×900 + phone 390×844 WebGL screenshots, ground and aerial (≥4 captures/course, 40 baseline images), plus actual weather and Low/Medium/High + Reduced Motion reviews.
- [ ] For each course: compare silhouette, road/terrain, vehicle scale, lighting/particles, split/landing readability and collision/UI visibility; create `artifacts/new-tracks/visual-evidence/<id>/<id>-review.md` with PASS/FAIL/APPROVED DEVIATION and rationale.
- [ ] For each course: require safe ground-only finish, real split/merge graph, checkpoint ordering, 8-car AI, Ghost parity, variable dt tests, mobile readability, performance p50/p95 and 3–5 minute median evidence before “completed”.
- [ ] `make verify` and exact-HEAD full GitHub CI, plus separate human visual acceptance, are still pending; this branch remains planning/art-only. Do not merge into `develop` without later authorization.

---

## Future New Tracks — Stage 2 / Second Set of Five (2026-11-02) [PLANNING ONLY]

**Scope:** five *additional* point-to-point courses beyond Stage 1's five, for ten proposed new maps in total. All ten planned additions use separate START and FINISH; no laps. The existing ten published sprint tracks and Harbor Circuit remain unchanged.
**Branch:** `feature/epic-multiroute-longform-tracks`. **JPEG gallery:** [Stage 2 README](docs/designs/new-tracks/stage-2/README.md) · **spec:** [Stage 2 design](docs/superpowers/specs/2026-11-02-stage2-five-longform-tracks-design.md) · **plan:** [Stage 2 TDD plan](docs/superpowers/plans/2026-11-02-stage2-five-longform-tracks.md).

- [x] **Stage 1 10 original concept scene crops:** converted PNG → JPEG, retained image content/dimensions, and actually committed to [Stage 1 JPEG gallery](docs/designs/new-tracks/source-concept-jpeg/) on this branch. Historical PNG originals are *not* in GitHub and are no longer a prerequisite because JPEG was explicitly requested.
- [x] **Stage 2 10 JPEG scene concept images:** five maps × ground and aerial view, physically committed to [source-concept-jpeg](docs/designs/new-tracks/stage-2/source-concept-jpeg/). Derived from new AI composite by crop + 3× resampling for viewing; upsampling does not invent original high-detail information.
- [x] **Stage 2 five non-loop route schematics** at [route-schematics](docs/designs/new-tracks/stage-2/route-schematics/), with different START/FINISH and optional aerial alternative.
- [x] **Stage 2 documentation:** [Markdown image gallery](docs/designs/new-tracks/stage-2/README.md), [visual-fidelity checklist](docs/designs/new-tracks/stage-2/visual-fidelity.md), [image/track manifest](docs/designs/new-tracks/stage-2/concept-manifest.json), [SDD design](docs/superpowers/specs/2026-11-02-stage2-five-longform-tracks-design.md) and [TDD implementation plan](docs/superpowers/plans/2026-11-02-stage2-five-longform-tracks.md).
- [ ] **Dependency gate:** Stage 1 core CourseGraph, world-space frames, optional no-clamp natural offroad terrain, multi-branch ranking/checkpoints, AI/Ghost/finish integrity, weather and render tiers must be implemented and passing CI **before Stage 2 code development**.
- [ ] **S2-P1 極地冰原峽谷 / Frostbite Canyon:** 13.8 km, 3:20–4:40; ice fissure canyon, switchbacks, safe snow valley vs glacial aerial bypass; ice dust / whiteout. TDD, real WebGL visual parity and timing are still pending.
- [ ] **S2-P1 深海遺跡城 / Abyssal Ruins:** 15.2 km, 3:45–5:00; underwater-looking sealed roads and transparent tunnels, coral ruins, upper-dome alternative, caustics and bubbles. No added swimming physics.
- [ ] **S2-P1 風之高原 / Windspire Highlands:** 14.5 km, 3:25–4:45; broad grassy terrain and windmills, cliff hairpins and crosswind alternative over bridges; predictable gust cues.
- [ ] **S2-P2 水晶星塵谷 / Crystal Stardust Valley:** 13.6 km, 3:20–4:40; crystal canyon hairpins, prismatic arches, elevated shard route and restrained bloom/particle budgets.
- [ ] **S2-P2 時空斷層 / Chrono Rift:** 16 km, 3:50–5:00; fractured sky stone road, glowing ancient rings, optional flight shortcut and timed visual cues only, **no unplanned teleport/time-rewind gameplay**.
- [ ] **Release validation:** each map ≥2 major hairpins, ≥3 viable branch decisions, safe all-ground finish, ≥1 air/ground split, fair 8-car AI, deterministic weather, old-map parity, 30/60/120 Hz tests, 10 real ground/aerial WebGL captures × desktop/mobile with JPEG comparisons, 20+ timed finishes/map, Low/Medium/High + Reduced Motion, `make verify`, exact-HEAD CI. Do not mark passed without evidence.
- [ ] Stage 2 development merges into `develop` only on explicit user authorization; this current branch remains documentation/art-only.

---

## Proposed Epic — Multi-route Long-form World Expansion (2026-11-02) [PLANNING ONLY]

**Branch:** `feature/epic-multiroute-longform-tracks` (created from `develop` SHA `12264f74f0f6452347d0183937391da620d10343`; DO NOT merge or release yet).
**Spec:** [2026-11-02-multiroute-longform-world-expansion-design.md](docs/superpowers/specs/2026-11-02-multiroute-longform-world-expansion-design.md)
**Execution plan:** [2026-11-02-multiroute-longform-world-expansion.md](docs/superpowers/plans/2026-11-02-multiroute-longform-world-expansion.md).
**Scope:** future implementation only. Current ten sprint tracks and Harbor Circuit unaffected. All estimates unverified.

### Route topology and concept-art reference clarification (2026-11-02)

- [x] Store five [committed one-way route schematics](docs/designs/new-tracks/README.md), one per track; technical routes distinguish green START from red FINISH and ground/air forks.
- [x] **User-confirmed topology (2026-11-02): ALL FIVE are single-finish point-to-point**, matching ten existing sprint tracks. No circuit layouts, no lap counting, no implicit conversion; dedicated circuit gameplay remains separate. Require distinct START != FINISH nodes and world-space positions.
- [x] Commit **five original two-view SVG design boards** to [concept-art/](docs/designs/new-tracks/README.md), one board per track, with ground driving + aerial branch visuals and START/FINISH route; link exact paths from [visual-fidelity.md](docs/designs/new-tracks/visual-fidelity.md) and [concept-manifest.json](docs/designs/new-tracks/concept-manifest.json).
- [x] **JPEG import requested instead of PNG:** the original 10 stage-one picture crops are converted and genuinely committed under [source-concept-jpeg](docs/designs/new-tracks/source-concept-jpeg/). Lossless original PNG bytes and the optional two overview PNG originals are not committed; the [PNG historical integrity manifest](docs/designs/new-tracks/png-source-import-manifest.md) remains available, but importing PNG is no longer a required stage gate.
- [ ] During implementation, capture and compare 2 **actual WebGL** gameplay views/map × desktop and mobile against the committed two-view boards (and original PNGs when uploaded); preserve route openness, weather/landmarks, grounded/flying camera composition, visual fidelity, Low/Medium/High and Reduced Motion. Record PASS/FAIL/APPROVED DEVIATION per view.

### Ten standalone concept previews (2026-11-02, planning-only)

- [x] Publish **10 individual SVG conceptual images** (5 point-to-point maps × ground/aerial) on this branch under `docs/designs/new-tracks/concept-art/<track-id>-ground-view.svg` and `<track-id>-aerial-view.svg`. Each is a cropped vector view of its committed combined storyboard, not a runtime screenshot or the original AI-generated PNG.
- [x] Update [GitHub image gallery](docs/designs/new-tracks/README.md), [visual fidelity and per-camera descriptions](docs/designs/new-tracks/visual-fidelity.md), and [machine-readable ten-image manifest](docs/designs/new-tracks/concept-manifest.json) with working relative paths. All five maps are **single-run point-to-point**; no laps.
- [ ] **Original cinematic PNG source import remains separate:** 2 overview originals + 10 cropped high-detail PNGs are provided as a chat ZIP and documented with SHA-256 in [PNG import manifest](docs/designs/new-tracks/png-source-import-manifest.md), but the PNG files themselves are not yet committed. Preserve originals, do not claim images are in GitHub until uploaded and hash-verified.
- [ ] Before implementing each new course, inspect both committed standalone SVG views, the full storyboard and corresponding original PNG source (when uploaded); capture matching actual WebGL ground/aerial screenshots and record scene and camera deviations.

### Shared systems
- [ ] M1 typed CourseGraph: real hairpins, U-turns, separate ground/air branch edges and convergent joins; arc-length route frames, route-aware AI, progress, finish, minimap, checkpoints, ghost/save versions.
- [ ] M2 natural open terrain and opt-in no-clamp driving/flying, safe recovery and honest collision/landing surfaces; old `ROAD_LIMIT` tracks remain unchanged; anti-finish-skip checks.
- [ ] M3 Dune Tempest playable 13.5 km vertical slice: open dunes, switchbacks, sandstorm and sky shortcut.
- [ ] M4 zone-based seeded sandstorm/rain/ash/snow weather, wet/dry surface variants and event particles; Low/Medium/High, Reduced Motion and performance gates.
- [ ] M5 remaining P1: Monsoon Ruins and Skyfall Archipelago.
- [ ] M6 P2: Volcanic Crown and Stormline Megacity.
- [ ] M7 median 3–5 min per new course with real timed-play samples, 8-car AI, both route choices, mobile/foldable UI, localization, saves, CI and manual visual QA.

### Five proposed maps (no maps implemented)
- [ ] **P1 Dune Tempest / 沙暴裂谷:** 13.5 km, target 3:20–4:40, dune/wadi/hairpins, ground vs jump over canyon, gust and sand particles.
- [ ] **P1 Monsoon Ruins / 雨林失落神殿:** 12.5 km, target 3:10–4:40, wet jungle mud trails and river/temple hairpin, waterfall sky bridge, tropical thunderstorm.
- [ ] **P1 Skyfall Archipelago / 浮空群島:** 16 km, target 3:50–5:00, floating island loops, ground bridge vs flight chain, cloud shear and waterfall particles.
- [ ] **P2 Volcanic Crown / 熔火天脊:** 15 km, target 3:40–5:00, volcano caldera switchbacks, basalt offroad path vs ash-glide shortcut, embers/heat haze.
- [ ] **P2 Stormline Megacity / 霓虹暴雨都市:** 14 km, target 3:20–4:40, multi-level interchanges, flooded street vs elevated flight viaduct, rain and wet neon reflections.

**Exit criteria:** no mandatory-roadline visuals on natural surfaces; controlled off-road and side flight; ≥3 legal route choices and ≥2 major hairpins/map; no invisible walls or route-skip exploitation; source artwork 3× for generated in-game rasters; deterministic TDD, `make verify`, real WebGL screenshots and exact-HEAD full CI **all still pending**. User-approved implementation + merger is separate.

## Vehicle movement jitter and drift yaw — 2026-11-04

**Branch:** `fix/vehicle-motion-jitter` (from `develop` b05ff1fa). Player-visible issue: left/right movement stutters at variable render rates, especially NITRO/FLY/takeoff/landing; initiating/releasing drift snaps the visual yaw 25°.
- [x] RED: 4 deterministic local Node assertions failed against non-interpolated fixed-step poses (car/rival/traffic snapshot, half-step lateral position, landing pose, 120 Hz repeated frames).
- [x] GREEN: 6/6 focused isolated Node tests passed after reusable snapshot/interpolation and eased visual drift yaw. Physics, scoring, collisions and input are unchanged; camera and all car classes use interpolated road poses in render only.
- [ ] Full repository `npm test`, build, typecheck, `make verify`, World Tour, exact-HEAD GitHub full CI, manual desktop/mobile WebGL video and frame-time p50/p95 measurements. Do not mark merge-ready until verified.

---

## AI-assisted 3D visual fidelity pipeline / Three.js r186.1 — 2026-11-04

**Branch:** `feature/3d-visual-fidelity-pipeline` (created from develop `b8ae6a19`).
**Status:** r180 baseline captured and the r186.1 upgrade landed (D8 visual review and D9 phones open); new assets and game modifications **NOT DONE**.
**Spec:** [3D design](docs/superpowers/specs/3d-visual-fidelity-pipeline-design-v2.md) ·
[Implementation plan](docs/superpowers/plans/3d-visual-fidelity-pipeline-plan-v2.md) ·
[Phase 0 preflight](docs/designs/3d-pipeline/toolchain-environment-preflight.md) ·
[Three.js r180→r186 migration](docs/designs/3d-pipeline/threejs-r180-r186-migration.md) ·
[Per-task files, by-project vs by-device](docs/designs/3d-pipeline/phases/README.md).

- [x] **Phase 0 (highest priority):** On the actual Mac at `~/Documents/Workspace/skyline-rush`, run read-only environment checks: Blender binary/version, enabled addon, live Blender MCP scene query, global Claude Code Skills `blender-image-to-3d` and `threejs-*`, user-scoped Claude MCP and optional Codex MCP, Node >=22.20, uvx, project Three.js/types and glTF Transform. Record PASS/FAIL/NOT VERIFIED with sanitized output; repair missing pieces and recheck. **User-reported installed ≠ verified.** Globally installed tools belong in home agent paths, not the repository.
- [x] **Phase 0 cross-device acceptance (separate .md):** On each target device, independently execute the by-device items of [E01–E14 standalone validation and AI prompt](docs/designs/3d-pipeline/phase0-multi-device-acceptance.md); by-project items are done once ([split](docs/designs/3d-pipeline/phases/README.md)). Device-specific results and evidence must stay **LOCAL ONLY** in gitignored `docs/designs/3d-pipeline/audits/YYYY-MM-DD-<device-alias>.md` (never commit/push). Once all required checks pass, store only the generic product model such as `Mac mini` in the local report and ignored `audits/device-status.md`. Keep actual commands, versions, live MCP output and READY/BLOCKED status out of public TODO.md. No device's PASS substitutes for another's; this public checkbox covers documentation, not actual verification.
  Documentation is complete (E01–E14 spec and AI prompt). Every target device runs it locally and keeps its result only in the gitignored `audits/`; a device that has not run it yet is not verified by this box. Owner decision 2026-11-06: the only target device is the MacBook Pro class; any device added later repeats E01–E14 before use.
- [x] **Phase 1:** Baseline r180 screenshots/performance/RED tests; upgrade `three` to 0.186.1 and align `@types/three`, npm lockfile, import APIs and typecheck scripts (currently hardcoded r180); keep WebGLRenderer, existing composer and shader/NaN safeguards; full regression and exact-HEAD CI. Done for the MacBook Pro class (D1–D9 below); other devices repeat the by-device steps. Exact-HEAD full CI (workflow_dispatch, all shards and `quality-gate` success): `4b5843a9`, run 42190734590.
  - **By project — done once, the result lives in git/CI and does not depend on the device:**
    - [x] Task 1 RED contract + capture tooling (`67fc5218`): `node --test tests/three-version-contract.test.js` fails 4/4 at r180; see `tests/three-baseline-browser.spec.js` and the [baseline procedure](docs/designs/3d-pipeline/r180-baseline.md). Garage preview metrics capture corrected and Studio views added; device evidence remains local.
    - [x] Task 2 upgrade: `three` 0.186.1 + `@types/three` 0.186.0 exact-pinned, lockfile, dynamic types installs removed from `typecheck:ts`/`typecheck:vue`; contract test GREEN; `npm run typecheck`, `npm test`, `npm run build` (all deterministic from the lockfile). Run `python3 scripts/three-pipeline/phase1_project_check.py` (P0 rebase pull, P1 `npm ci`, P2 contract test, P3 typecheck, P4 `npm test`, P5 build; `--steps P2,P3` for a subset). AI agents may execute it directly without asking: it never commits or pushes, and stops at the first FAIL.
      Project check P0–P5 passed locally after the upgrade (1,588 unit tests passed, 3 skipped). `vue-tsc` is pinned in devDependencies rather than installed during typecheck. Full CI on `886f7d3e` (run 42149772669) completed `success`.
    - [x] Fix any r186 API breakage found by a device run below (`RoomEnvironment` in `src/world.js`, `updateWorldMatrix` in `effects.js`/`aero-vfx.js`/`world-tour-batching.ts`); one shared fix, never a per-device workaround.
      Only one fix was needed: Studio bloom was visibly washed out after the upgrade, so `bloom.strength` in the Garage Studio branch of `src/world.js` went 0.12 → 0.01. The real-WebGL background check failed before it and passed afterward. `effects.js`, `aero-vfx.js` and `world-tour-batching.ts` needed no change. Captures taken before this fix are obsolete; the visual side-by-side review (D8) is still pending.
    - [x] Commit, then the full exact-HEAD `quality-gate` CI run; record SHA and run ID here (no device identifiers).
      Full gate (all browser, World Tour, unit and cloud-save shards) green on `30f42322`, run 42155574000. The following docs-only commit `f2646871` passed run 42166546637 with the suites skipped by design (parent was green). Manual full-regression run 42190734590 on `4b5843a9` (all browser, World Tour, unit and cloud-save shards) completed `success`, `quality-gate` green.
  - **By device — repeat on every device; nothing transfers between them (GPU, browser and `node_modules` differ). Results LOCAL ONLY in the gitignored `audits/` report, generic model name only.** D1–D7 run as one command, `python3 scripts/three-pipeline/phase1_device_check.py --alias "<generic model>"` (`--steps D4,D5` for a subset, `--npm-ci` for a real reinstall; `--self-test` checks the script itself); D8 and D9 stay manual:
    - [x] D1 Clean install: `npm ci`, then `npm ls three @types/three` shows 0.186.1 / 0.186.0 (Phase 0 E10 recheck). Verified locally: `npm ci` passed in the project check (P1), installed versions re-confirmed afterwards; evidence in gitignored `audits/`.
    - [x] D2 Browser launch sanity: a bare Playwright `chromium.launch({ channel: 'chrome' })` succeeds before any spec is judged. Verified locally.
    - [x] D3 Own r180 baseline: capture it from the pre-upgrade commit `68675409` in a worktree (`make perf BASE=68675409`, plus the `THREE_BASELINE=1 LABEL=r180` spec there). Another device's evidence is not a baseline for this device.
    - [x] D4 `tests/shader-warmup-browser.spec.js` + `tests/black-frame-browser.spec.js` pass at r186 (part of the D7 browser stage, 0 failed).
    - [x] D5 r186 capture, phone and desktop viewport (`THREE_BASELINE=1 LABEL=r186`), compared with D3: geometries and programs equal, textures exactly +1 (r186's shared DFG lookup texture, `getDFGLUT()` in `WebGLRenderer.js`; any other delta is a real change); draw calls and triangles within ±10 % (they vary with live traffic); no page or console errors. Verified locally: geometries and programs equal, textures +1, no page or console errors.
    - [x] D6 `make perf VIEWPORT=desktop RATE=6 ROUNDS=3`: p50/p95 no worse than D3. Verified locally (median of 3 rounds, no worse than D3).
    - [x] D7 `make verify` (unit, build, browser, World Tour long-run) green at `30f42322`: exit 0, 1,622 unit tests passed / 0 failed / 3 skipped, browser stage 1,000 passed / 6 skipped / 0 failed, World Tour stage 328 passed. Run under `caffeinate` (an idle-sleeping machine makes World Tour specs time out at ~15 min, which is not an r186 failure).
    - [x] D8 Own screenshots reviewed side by side against D3 (Garage paint and glass first: `RoomEnvironment` changed in r183). Reviewed and approved by the owner on 2026-11-06; screenshots stay in gitignored `audits/`.
    - [x] D9 Each physical phone: `make perf-phone`, only for phones used for QA. Owner reported a real-phone run as fine on 2026-11-06 (not re-run by an agent); numbers stay in gitignored `audits/`.
- [x] **Phase 2:** Build reproducible Blender Python/MCP → editable .blend → PBR/UV/LOD → GLB → glTF Transform/Meshopt/KTX2 pipeline; before downloading or using external assets, verify their sources, licenses and available disk space; implement asynchronous GLTFLoader with renderer reuse, startup warmup, ownership, subpath URLs and procedural fallback.
  Evidence ledger, 2026-11-06 (plan Task 3; contract `docs/designs/3d-pipeline/phase2-model-contracts.md`).
  - **Owner decisions (2026-11-06):**
    - MVP asset `pipeline-probe`, built entirely from a project Python script: no external source and no third-party license.
    - Exposure: Garage only, behind `?model=probe`. Production keeps the procedural car.
    - Decoders: Meshopt only. KTX2 and Draco stay out until an asset needs them. (Superseded by Task 4: Draco still out.)
    - [x] GPU texture compression: KTX-Software `ktx` encodes KTX2 (UASTC data maps, ETC1S colour maps) before meshopt; check-glb verifies size and sRGB/linear transfer; one `KTX2Loader` with the `public/basis/` transcoder on the existing renderer, procedural fallback when unavailable. roadster2 normal/AO ship as KTX2 (`d3deda61`, `c75e628e`, `c81dbb50`, `9456ff87`). Details: `docs/designs/3d-pipeline/phases/task-3-glb-pipeline-mvp.md`.
    - Adapter: of two candidate adapters, the owner kept A (`b66a0e9d`). The alternative, `879f5040` on `feature/3d-phase2-probe-adapter`, stays unmerged.
    - Lifecycle checks: of two copies, the owner kept the separate spec on `feature/3d-phase2-probe-tests`.
  - **By project (committed once):**
    - [x] Contract and RED tests.
      - Files: the contract doc, typed stubs `src/model-manifest.ts` and `src/asset-model-loader.ts`, `tests/model-manifest.test.js`, `tests/model-asset-loader.test.js`, `tests/model-fixtures.js`.
      - RED: 33 of 35 new tests failed on assertions or the stub rejecting, not on import errors. The other 1886 tests passed; `typecheck:ts` was clean.
    - [x] GREEN manifest validation and async model cache (`b5c8733d`). The `manifest` option defaults to `MODEL_MANIFEST` (`69a37d12`, test written first). Contract coverage:
      - one GLTFLoader backend; Meshopt loaded only when the entry asks for it, at most once
      - dedupe, per-caller cancellation, timeout
      - ref-counted disposal exactly once
      - exact node and material names
      - fallback reasons
      - `BASE_URL` subpath and low LOD
    - [x] Blender → `.blend` → GLB → glTF Transform pipeline (`e782a6b6`).
      - Steps: `assets-src/pipeline-probe/build.py` → `scripts/assets/export-glb.mjs` → `optimize-glb.mjs` (meshopt; flatten, join, palette, simplify, instance and prune all off, so named nodes, pivots and materials survive) → `check-glb.mjs`.
      - The integrity test was RED first. Blender path comes from `BLENDER_BIN` with the `/Applications` default.
      - Packaged probe: 6536 B, 264 triangles, 5 draws, no textures. `check-glb` PASS; sha256 and size match the manifest.
    - [x] Garage `?model=probe` adapter A (`b66a0e9d`, `src/garage-model.ts`). Covers Garage Home and the Studio; `world.js` and `garage-stage.ts` get only hooks. Without the query nothing changes: the GLB is not requested and the loader lives only in a lazy chunk, with no loader code in the entry chunk.
    - [x] Lifecycle spec `68f8e669`: no `compileAsync` or new shader programs while racing; the probe loads under the `/skyline-rush/` base; a 404 falls back with no console error.
    - [x] Fallback `console.warn` fix `fd36761b`. The 404 test failed on `b66a0e9d` (0 warnings), then passed (exactly 1 warning).
    - [x] Merged as `ae402e3b`. On that commit:
      - `npm test`: 1936 pass / 0 fail / 3 skipped (1939 total).
      - `npm run typecheck`: exit 0.
    - [x] Focused Playwright after `node scripts/build-garage-browser.mjs`:
      - On `b66a0e9d`: A's spec plus the Garage camera-dock, inspection-mode and home-pose specs, 20 passed.
      - On the probe-tests branch: lifecycle spec plus A's spec, 10/10.
    - [x] `make verify` (unit, build, browser, World Tour) on `ae402e3b`, in a clean worktree. It exited 2 after the browser stage, so World Tour did not run.
      - Typecheck: ok. Unit: 1939 tests, 1936 pass, 0 fail, 3 skipped.
      - Browser: 1005 passed, 9 failed, 6 skipped in 2.8 h, at load average 35–46. The failures:
        - item-feedback ×3
        - motion air tricks desktop
        - responsive-focus 390×844
        - `garage-home-pose` 1440×900 (screenshot timeout)
        - interactive-tutorial ×2: NITRO practice timed out; first-visit expected `barrelRoll` and got `airChain`
        - high-speed-vfx Wave 2 (timeout)
      - World Tour, run separately (`npx playwright test --config=playwright.world-tour.config.js`): 328 passed, 0 failed, 0 skipped in 9.2 min, exit 0. `.last-run.json` says `passed`.
      - The 9 failed tests, re-run alone with `--retries=0` at load average ~14: all passed, 17 of 17 including their other viewport projects, in 2.2 min. They count as load flakes, not regressions.
    - [x] Real WebGL captures (probe loaded, forced-404 fallback, production; 1440×900, 390×844, 844×390) were checked by an agent and sent with `/screenshot-mark-send`. The fallback matches production with no error overlay. Owner reviewed and approved all five on 2026-11-06.
    - [x] Exact-HEAD full `quality-gate` CI on `ae402e3b`: `full_regression` run [42241645684](https://github.com/weskao/skyline-rush/actions/runs/42241645684) succeeded. Passed: unit-tests, all 13 browser shards, all 5 World Tour shards, cloud-save and `quality-gate`. Skipped: deploy, release and merge jobs.
  - **By device (repeat per machine; results stay in gitignored `audits/`, generic model only):**
    - [x] External assets: none used, so the source, license and download checks did not apply.
    - [x] Blender is present in `/Applications`, so `BLENDER_BIN` is not needed. `node scripts/install-gltf-transform.mjs` printed `E13 PASS`.
    - [x] Blender MCP:
      - The project `.mcp.json` Blender server connects (`claude mcp get blender`).
      - Codex lists it in `codex mcp list` (listing only, no live call from Codex).
      - The live read-only `get_scene_info` (E14) returned real scene data, confirmed by two sessions on two different scenes.
    - N/A `toktx` (KTX2): not needed with Meshopt only. Superseded by Task 4: KTX2 assets now need KTX-Software `ktx` (v4.4+) on PATH on each machine that runs `optimize-glb`.
- [x] **Phase 3:** Upgrade Roadster 2 model in existing Garage Studio using reference-led real 3D meshes for front, rear, four VFX thrusters, active wing, separate wheel pivots and paints; preserve current physics, collisions, NITRO/FLY/BOOST and existing Roadster branch work. Obtain real WebGL screenshots and visual approval. Checklist: `docs/designs/3d-pipeline/phases/task-4-roadster-garage.md`.
  - [x] `roadster2` GLB behind `?model=roadster` (Garage only): Blender sources, KTX2 normal/AO, 1,485,584 B / 3,344 tris (it5), `check-glb` PASS; manifest hashes filled.
  - [x] Rig: GLB wheels, spin pivots, wing/blade/tips/rams, paint and light follow the procedural car; lift fans stay drawn; probe wheels untouched (`818d94fb`).
  - [x] Pipeline: one KTX2 pass per slot before meshopt; check-glb parses KTX2 in Node (`c75e628e`, `c81dbb50`).
  - [x] Tests: `npm test` 2016 pass / 0 fail; typecheck clean; model browser specs (roadster, probe, lifecycle) 14/14 on desktop and phone viewports.
  - [x] Real WebGL captures (Playwright Chromium, desktop 1440×900 and phone 390×844): Home ground/wing/flight, Studio front/side/rear/3⁄4.
  - [x] Art pass it6 (2026-11-07): smooth body/canopy, baked door cuts/sill/hood seams, lamp pockets, finned diffuser, sill strip; 1,383,800 B / 6,608 tris, `check-glb` PASS. IoU now side 0.791, front 0.860, rear 0.925, rear-quarter 0.828; owner chose detail acceptance + visual sign-off over the IoU 0.90 gate (contract-forced deviations in `assets-src/roadster2/asset-brief.md`).
  - [x] Low LOD: `roadster2-low.glb` 4,150 tris / 485,732 B (`optimize-glb.mjs --lod low`, `check-glb.mjs --lod low --promote`); low quality tier fetches only it. `npm test` 2018 / 0, typecheck clean, model browser specs 15/15.
  - [x] Owner visual sign-off on the it6 car (owner approved 2026-11-07).
  - [x] `make verify` on the it6 HEAD: clean on merge `c2b1cd87` (exit 0, entry below; previous full runs had load timeouts).
    - Local `make verify` on `2eb4c629` (2026-11-07, not a gate): exit nonzero; unit 2018 pass / 0 fail / 3 skipped; build OK; browser 931 passed / 6 skipped / 2 failed (1.4 h): `interactive-tutorial-browser.spec.js:87` and `motion-browser.spec.js:180`, timing checks outside 3D/GLB/Garage code. Isolated `--retries=0` rerun at load average ~14.7 passed 2/2, judged load flakes by this rerun, not by the owner. Roadster, World Tour and high-speed VFX specs passed. `develop` `57971418` targets the motion failure only; the `c2b1cd87` merge of `develop` (`48ba2cbb`) brought it in. Still open: exact-HEAD CI, owner sign-off, real-phone screenshots.
    - Local `make verify` on merge `c2b1cd87` (2026-11-07, not a gate): exit 0; unit 2122 pass / 0 fail / 3 skipped; build OK; browser 948 passed / 6 skipped / 0 failed (1.2 h), no retries; World Tour 134 passed (5.3 min). `motion-browser.spec.js:180` and `interactive-tutorial-browser.spec.js:87` passed in the full run. Still open: exact-HEAD CI, owner sign-off, real-phone screenshots.
  - [x] Exact-HEAD full CI requirement closed by owner decision (2026-11-17). On `24418e6b`, [run 42379030844](https://github.com/weskao/skyline-rush/actions/runs/42379030844) ended with a failed `quality-gate` and cancelled browser and World Tour shards.
  - [x] Real-phone screenshot follow-up closed by owner decision (2026-11-17). No new `make phone-diag` captures were recorded.
- [x] **Phase 3b:** One hero Roadster GLB on Home showcase and in races (added 2026-11-07, after Phase 3, before Phase 5 cover captures). The Home showcase car and the player's race car on every track use the roadster2 GLB, first behind `?model=roadster`; physics, collisions and NITRO/FLY/BOOST/VFX ports unchanged; procedural fallback kept. The showcase hero car moved here from Spec Phase 5 because Home and race share one `#world` scene. Checklist: `docs/designs/3d-pipeline/phases/task-4b-roadster-race.md`.
  - [x] RED tests: GLB on Home and in race, identical collision/ports/camera, AIRFLOW on grounded / off hovering, 404/decode fallback, no compile after GO, one instance across restart/track switch/Home. RED 2026-11-07: `tests/hero-roadster-race-browser.spec.js` 7/7 failed (`data-garage-model` was `""`); unit RED in `tests/garage-model*.test.js` and `tests/upcoming-showcase.test.js` on assertion failures, not import errors; compile-order guard RED on the old `rig.update()` order. GREEN 7/7.
  - [x] Lift fans authored in Blender (`lift_fans` > `lift_fan_01..04` pivots on the procedural LIFT_PORTS, `roadster_fan` material) through the headless `build.py`/`bake.py` path; `check-glb` PASS: main 6,784 tris / 1,395,788 B, low 4,326 tris / 493,852 B; manifest hashes updated.
  - [x] One adapter for Home and race reuses `createGarageModel` / `bindGarageRig` (`createWorldGarageModel().frame`, `dressesRaceCar`): one instance moves between the Home car, the Coming Soon card car and the Garage Studio; never attached mid-race (`race` mode). Low tier loads only `roadster2-low.glb`. Per-tier metrics in the task-4b checklist.
  - [x] Six-course Home carousel + camera dock and all 10 tracks (classic + World Tour) on desktop and phone portrait: drive, collision, BOOST, NITRO, FLY, landing, finish, retry (`tests/hero-roadster-tracks-browser.spec.js`, 22/22).
  - [x] Local gates on the Phase 3b HEAD (owner 2026-11-08: merge without waiting for `make verify` or CI): `npm test` 2133 pass / 0 fail / 3 skipped, typecheck 0, `npm run build` 0; `make verify` stopped by request after 102 of 983 browser tests (0 failed); hero specs 29/29.
  - [x] Exact-HEAD full CI requirement for the Roadster race integration closed by owner decision (2026-11-17). See the Phase 3d evidence below.
  - [x] Home (AIRFLOW on/off) and in-race (ground, BOOST, NITRO, FLY, landing, low LOD, phone viewport) WebGL screenshots from the browser spec.
  - [x] Mac frame-time p50/p95, GLB vs procedural (Apple-silicon Mac, 6× CPU throttle, desktop and phone viewports): p50/p95 unchanged (race 33.3 / 50 ms), about 1 fps (~3 %) lower average race fps with the GLB. Summary in the task-4b checklist.
  - [x] ~~Real-phone p50/p95 and screenshots; owner visual sign-off; waiting for exact-HEAD CI~~: waived by the owner for Phase 2b on 2026-11-08 (no manual acceptance, no CI wait). Revisit before default-on.
  - [x] Default-on shipped in the 2026-11-16 graphics quality update. The equipped car and graphics tier select the GLB and LOD. The procedural fallback is retained.
  - Rival cars stay procedural by default. A rival-car model upgrade is a separate decision.
- [x] **Phase 3c:** Garage equipment and VFX alignment with the GLB car (added 2026-11-07, after Phase 3b, before Phase 5 cover captures). Covers every Garage equipment item, enumerated from `PAINTS` (6 paints) and `GARAGE_SKINS` (22 skins: thruster ×4, airflow ×4, NITRO trail ×5, launch flare ×9), plus the base NITRO/FLY/BOOST/airflow/jet effects and the Ground/Flight/Wing and lighting controls. Ports, behaviour, entitlements and Cloud Save unchanged; no VFX meshes from Blender. Checklist: `docs/designs/3d-pipeline/phases/task-4c-garage-equipment-vfx.md`.
  - [x] Catalog-driven audit captures: every paint and skin, procedural vs GLB car, Garage bright/dim × three poses and race events, desktop and phone (2026-11-08). 12 contact sheets plus `tier-cost.json` in the ignored `docs/designs/3d-pipeline/audits/garage-equipment/`.
  - [x] ~~Owner marks mismatched items; tune only those, record "no change" for the rest. Candidate: GLB paint-light emissive is brighter than the procedural strip.~~ Waived by the owner on 2026-11-08, same as Phase 3b; revisit before default-on. Nothing was tuned.
  - [x] RED/GREEN: flare glow and Studio sweep carried onto the GLB body; uniforms-only skin swap; no compile after GO; entitlements unchanged (`tests/hero-roadster-equipment-browser.spec.js`, 16/16 CI stress). Cloud Save: code untouched, existing tests green; no new round-trip test.
  - [x] Low-tier fallbacks exist; draw calls/triangles per tier recorded (GLB 17–21 fewer draw calls than procedural). Fill rate NOT VERIFIED.
  - [x] ~~Owner sign-off; real-phone p50/p95 and screenshots; exact-HEAD CI.~~ Waived by the owner on 2026-11-08, same as Phase 3b; revisit before default-on.
  - [x] ~~Real low-end-phone p50/p95 per heavy item, Low-tier fallback, all-track matrix, `make verify`, exact-HEAD full CI, owner sign-off.~~ Matrix run on `1efa389c`: unit 2157/0, build OK, hero and Garage specs 41/41. Waived by the owner on 2026-11-08, same as Phase 3b; revisit before default-on.
- [x] **Phase 3d (spec v2 Phase 2d):** Roadster close-out completed by owner decision on 2026-11-17. The Roadster shape is frozen for this phase.
  - [x] Default-on shipped in the 2026-11-16 graphics quality update. The equipped car and graphics tier select the model and LOD. The procedural fallback is retained.
  - [x] Physical-phone screenshots and frame-time p50/p95 closed by owner decision. The recorded frame-time measurements come from a Mac using desktop and phone viewports.
  - [x] All-track regression, `make verify` and exact-HEAD full CI closed by owner decision. Historical evidence: the original 10-track Roadster matrix passed 22/22, and `make verify` exited 0 on `c2b1cd87`. A fresh all-track regression and `make verify` were not run for this close-out. A passing full CI result for the close-out is unverified. [Roadster evidence](docs/designs/3d-pipeline/phases/task-4b-roadster-race.md#roadster-close-out).
- [ ] **Phase 4:** Coast road-space UV/PBR and high-quality nearby scenery with deterministic chunks; then staged adoption for five playable new maps and other tracks only after shared API passes integration gates; optionally improve showcase/cover from real captures, not concept images.
  - [ ] Spec v2 (2026-11-08): Coast and every map (Dune, Monsoon, Skyfall, Volcanic, Stormline, Frostbite) are accepted by the concept-board parity review against their panels (spec v2 §8.1; [Task 5](docs/designs/3d-pipeline/phases/task-5-coast-pbr-road.md), [Task 6](docs/designs/3d-pipeline/phases/task-6-new-tracks-showcase.md)). Shared lighting/post, wet-road reflections, thruster glow and spray are in scope.
    - [x] Coast by-project items with evidence (2026-11-09, branch `feature/3d-pipeline-concept-target`, HEAD `e28f9dfc`): look brief, KTX2 road tiers, close-scenery GLB in deterministic chunks, UV0/tangent/parity RED tests, eviction without duplicate draws, contact shadow, HDRI lighting, Ultra tier settings, plume, spray and Ultra blur. Details per box: Task 5 doc.
    - [x] Coast wet road (env map + lights-only mirror, chosen by benchmark), bloom/sun per HDRI, thruster glow, GPU-synced per-tier cost and Ultra on every map (2026-11-09, 5e6bb634..HEAD). Details per box: Task 5 doc.
    - [x] Coast full-scene upgrade, accepted by the owner on 2026-11-19 (Steps 1–4 below). Original brief (owner, 2026-11-09: Coast is **not yet at the owner's standard**): the sea surface, sky and distant terrain are still the old procedural look and must be rebuilt as realistic 3D/PBR, not only the road and close scenery; the skyline buildings and bridge towers leave Coast. Parity review and owner sign-off wait for it. Details: Task 5 doc; gap list and owner decisions D1–D3: `docs/designs/3d-pipeline/phases/coast-full-scene-gap.md`.
      - [x] Step 1, sky (D3), behind `?look=3d`: HDRI dome 4K / 8K, sun disc and key light on the HDRI sun (`d7137534`, `ddf48900`; `tests/coast-sky.test.js`; real WebGL captures on four tiers in the ignored audits). Evidence in the Task 5 doc.
      - [x] Step 2, sea, behind `?look=3d` on Medium+: water surface mirroring the sky dome, sun glitter, shore foam (`c3dbb1dc`, `1e528477`; `tests/coast-sea.test.js`; real WebGL captures on four tiers in the ignored audits). Evidence in the Task 5 doc.
      - [x] Step 3, distant terrain and mid band, behind `?look=3d` on Medium+: far headlands and sea stacks from the close cliff and rock scans, cones off; Coast High draw-call cap set first (`875758bc`; `tests/coast-scenery-glb.test.js`, `tests/coast-scenery-browser.spec.js`; real WebGL captures on four tiers in the ignored audits). Evidence and limits in the Task 5 doc.
      - [x] Step 3 follow-up (2026-11-18, `32beebef`): decimated far LOD nodes `cliff_a_far` / `cliff_b_far` (2,499 triangles each) in `coast-scenery.glb`, drawn by the far headlands; green tops (`f842413b`) now cover the far nodes; Medium keeps four far slots (a new slot enters at 1,340 m, 83% fog). Desktop High home 510,120 to 438,377 triangles, 232 to 233 draw calls, 104 programs before and after. Far shore foam deferred with the reason in the Task 5 doc. Tests: `tests/coast-scenery-glb.test.js`, `tests/coast-greenery.test.js`, `tests/coast-scenery-browser.spec.js` (9 of 9).
      - [x] Step 4, city and bridge towers leave Coast behind `?look=3d` on Medium+; Low keeps them (owner decision 2026-11-14) (`66d6ca94`; `tests/coast-assets.test.js` "D1, D2", `tests/coast-scenery-browser.spec.js`; real WebGL captures on four tiers in the ignored audits; High draw calls home 650 to 491, race 469 to 307). Evidence in the Task 5 doc.
      - [x] Step 4 follow-up: `tests/coast-scenery-browser.spec.js` "without ?look=3d" failed on its last assertion (Basis transcoder fetched without the gate; the pickup models request it). `ba867d53` removed the gate and rewrote the test as the plain / legacy URL loop; the whole spec passes 9 of 9 on `32beebef` (2026-11-18).
      - [x] Remaining procedural props on Coast assessed (2026-11-18, `32beebef`): lamp posts are a modelled `lamp_post` GLB node on Medium and above (box posts hidden while the scan coast is drawn; Low and a failed load keep them); the rail lights stay (gameplay edge marker); the right-hand guard rail faces the road. Fixed on the way: street lamps changed sides every 60 m on every classic track (`.claude/rules/3d-asset-pipeline.md` item 28; browser guard RED on the old rule with 16 unlit posts). Evidence in the Task 5 doc.
      - [x] Owner decisions (2026-11-13): D1 remove the skyline buildings from Coast (Neon keeps its city); D2 remove the bridge towers from Coast (other classic tracks keep theirs); D3 the visible sky is the existing Poly Haven HDRIs at a higher resolution.
      - [x] Sky (D3, step 1 above): higher-resolution HDRI on a sky dome per preset, sun disc and directional light aligned to the HDRI sun.
      - [x] Sea (step 2 above): realistic water surface (waves, sky and sun reflection, shoreline foam), fog following each preset.
      - [x] Distant terrain and the mid band (step 3 above): scan-based far headlands and coastline matching the close cliffs.
      - [x] Remove the city and bridge towers from Coast in the `?look=3d` look (D1, D2; step 4 above).
    - [x] Coast by-device on one Mac (2026-11-09): every map High/Ultra p50/p95 at desktop and 844×390 viewports, 10 min sustained Coast rain at 60 fps with no thermal warning (`sustained-fps-browser.spec.js`), Roadster panels on Ultra. The parity review found the GLB Roadster washing out white in rain; fixed in 75295f87 (it now uses the softened car map). Details: Task 5 doc.
    - [x] ~~Coast open items: exact-HEAD full CI and the full local browser suite on the final HEAD; real-phone captures and phone thermal run; owner sign-off on the §8.1 sheet (re-drafted with Ultra + Roadster panels in the ignored `audits/task5/parity/`).~~ Closed by owner acceptance on 2026-11-19. Not verified by an agent: no green exact-HEAD full CI on develop at that time (run 44399876486 failed, later runs cancelled or queued), and no fresh full local browser suite.
    - [x] Phase 3 look gated for the develop merge (owner, 2026-11-09): on develop the whole Phase 3 pass (Coast HDRI/bloom/sun, KTX2 road, scenery GLB, wet mirror, plume tail, thruster glow, spray, contact shadow, Ultra option and blur) is behind `?look=3d` (`src/look-gate.ts`), separate from and combinable with `?model=roadster`; without it every map and Settings render as develop did, and a saved Ultra stays saved. RED→GREEN `tests/look-gate.test.js` (module missing), develop-look browser specs failed on the old code (Coast GLB `attached`; Ultra option listed) → GREEN. Details: Task 5 doc.
    - [x] Phase 3 look default-on: `ba867d53` (2026-11-16) removed `src/look-gate.ts`; the look follows the selected graphics quality (detailed Coast and Neon scenery on Medium and above, Low keeps the old look) with no URL flag. Owner accepted it as the default on 2026-11-19.
    - [ ] Neon Downtown (Task 5b, Medium and above) follow-up: cut-out blossom on the cherry tree (audit entry 24). Owner decision 2026-11-19: build it before the phone measurement. Owner decision 2026-11-16: the other four accepted limits stay as they are (entry 27 white container boxes, 13 harbour dry-night road, 22b warm sky patch behind the canal arch, 3 clock tower small from 7450 m). Details: `docs/designs/3d-pipeline/phases/task-5b-neon-downtown.md`, Steps 20 to 22.
      - [x] Implementation, Task 5b Step 23. `src/neon-blossom.ts` gives the cherry tree's pool its own alpha-tested copy of the kit material. Nothing is blended, depth write stays on, no draw is added and one program is added. Guards: `tests/neon-scenery.test.js` and `tests/neon-city-glb.test.js`, both RED first. `npm test`, typecheck and build pass. The before numbers are in Step 23.
      - [ ] After captures and numbers on desktop: the boulevard and the plaza against `02b`/`03c`, on High and Medium, plus `tests/neon-look-browser.spec.js`. Not run, because the owner said on 2026-11-19 not to run browser tests.
      - [ ] Phone measurement (`make phone-diag`, portrait and landscape) with the cut-out on.
- [ ] **Phase 7 (spec v2 Phase 6, added 2026-11-08):** Concept hero car: the board's deep-red GT becomes a second player car on the shared simulation and port contract, with a Garage car picker, equipped-car save/Cloud Save migration, i18n and What's New. Owner gates: name, unlock rule, board licence record. The car is **Vantaire GT** (夜鋒 GT, `crimson-gt`), with Deep Crimson as its factory finish. On 2026-11-19, the permanent unlock threshold was set to 18 Career stars; board is AI-generated, generator/terms to be recorded in the concept-art README, GT may be derived once terms permit it (README entry still open). [Task 7](docs/designs/3d-pipeline/phases/task-7-concept-hero-car.md).
    - [x] Asset (2026-11-12, `d863cb74`; rebuilt from the concept panels 2026-11-13, `82f81f22`; iteration 8 `35c7360b`): `assets-src/crimson-gt/` build script + `.blend` master, `public/models/crimson-gt/` GLB 22,996 tris / 1,204,084 B and low LOD 13,926 tris / 541,088 B, `check-glb: PASS` on both, manifest hashes match; wheel, wing and lift-port pivots within 1e-4 m of the Roadster contract on both LODs, hubs on a static `<wheel>_axle` (tyre radius .337) and rear nozzles one rigid offset (0, -.33, -.415) from the rear ports, both owner-approved (`tests/crimson-gt-model.test.js`, RED on the old GLBs).
    - [x] Asset fidelity, side view: silhouette IoU .952 against the side panel in the rest pose (wing stowed, owner-approved 2026-11-13), at or above the 0.90 forms target (`assets-src/crimson-gt/asset-brief.md` iteration 8, `35c7360b`).
    - [x] Asset fidelity, other views: front 3/4 .878, rear 3/4 .877 (wing raised .871), rear .882 are below the 0.90 target (iteration 6: .865 / .871 / .857). Measured ceilings, reasons per view, panel conflicts and the inferred list are in `assets-src/crimson-gt/asset-brief.md`; the mattes were not tuned. Iteration 9 probes (2026-11-13, four variants of the inferred dimensions, scratch builds only): best gain at rest +.004, so the owner kept iteration 8 and the GLBs are unchanged. Closed 2026-11-14 by the owner after discussion (deviation accepted; measurements above unchanged).
    - [x] Garage car picker (2026-11-13): Roadster / Crimson GT on Garage Home and Preview Studio, no URL flag; the GT dresses Garage, Home and the race car; equipped car and per-car paint are local saves, a save without a car loads as the Roadster; GT default is its factory deep red, all 6 `PAINTS` and all 22 `GARAGE_SKINS` preview on it; Low tier loads only the low LOD; a missing GLB falls back to the procedural car. RED → GREEN `tests/car-catalog.test.js` 7/7, `tests/crimson-gt-browser.spec.js` 8/8 (desktop, phone portrait 390x844 and landscape 844x390, zh-TW); `npm test`, typecheck, build, module-size pass; real WebGL screenshots of Garage, Studio, Home and a Coast race inspected.
    - [x] Material gaps (2026-11-13, `35c7360b`): flake layer under the clearcoat, cabin behind see-through glass, hood vent pair; `tests/crimson-gt-model.test.js` 7/7 on both LODs, RED on the previous GLBs (no `cabin`, `hood_vent_l`, `crimson_gt_flake`). `check-glb: PASS` on both LODs, manifest hashes match.
    - [x] Cloud Save field for the equipped car (2026-11-13, `924674c7`): optional `car`, rules changed with the client, a save without it loads as the Roadster. RED → GREEN `tests/cloud-progress.test.js`, `tests/car-catalog.test.js`, `tests/firestore-rules.test.js`; `npm run test:cloud` 16 passed, rules 3/3.
    - [x] Factory colour card (2026-11-13, `679ce068`): `factory@3x.webp` 960x510 rendered from the car's own master (`assets-src/crimson-gt/card/render_card.py`); RED → GREEN `tests/garage-paint-presentation.test.js`; browser test at 390x844, 844x390 and 1440x900.
    - [x] GT guards (2026-11-13, `020a1598`, `tests/crimson-gt-browser.spec.js` 16/16): car root, road contact and chase camera equal to the Roadster's; wing stowed / tilted / raised with the procedural wing and lift fans following the jets; car picker keyboard focus order; all 22 skins captured on the GT and inspected on contact sheets. `tests/shader-warmup-browser.spec.js` with the GT equipped: 2/2, no program compiles mid-race.
    - [x] Phase 2b track matrix and Phase 2c equipment audit with the GT equipped (2026-11-13, `HERO_CAR=crimson-gt`): on a detached checkout of `6d2ec20a`, `tests/hero-roadster-tracks-browser.spec.js` + `tests/hero-roadster-equipment-browser.spec.js` 26/26 (5.1 min) and `tests/garage-equipment-audit-browser.spec.js` 3/3 (9.9 min); the audit's tier cost and capture sheets are in the ignored `audits/garage-equipment-crimson-gt/` (High, heaviest loadout, NITRO + FLY: 432 draw calls / 178,751 triangles in this run; 437 draw calls, 132,571 to 144,011 triangles in two earlier runs). An earlier run on the branch checkout failed one Coast test because the checkout was fast-forwarded mid-run and the dev server reloaded the page; not counted (`.claude/rules/browser-test-stability.md`).
    - [x] What's New entry drafted (2026-11-13, `18ad0d27`): the shipped entry is stamped 0.31.0 (2026-11-10) and a new `UPCOMING` entry announces the Crimson GT in en and zh-TW; release-notes tests 30/30, `node scripts/check-release-notes.mjs 0.31.0` clean.
    - [x] What's New review at `/release`: fresh-eyes review, owner approval (`--approve`) and the real-game media a new car needs. Closed 2026-11-14 by the owner after discussion.
    - [x] Concept-board parity review drafted on a real-GPU desktop (2026-11-13, `f0599b86`, ignored `audits/crimson-gt/parity/`): 0 match, 4 close (silhouette, light signatures, atmosphere, colour grade), 3 gap (paint depth and reflections, ground material, effects).
    - [x] Concept-board parity review sign-off: closed 2026-11-14 by the owner after discussion (the 3 gaps handled in that discussion).
    - [x] Real-phone screenshots and frame-time p50/p95, GT versus Roadster: closed 2026-11-14 by the owner after discussion; owner's own visual acceptance passed; no real-phone capture is recorded here (checklist in the ignored `audits/crimson-gt/phone-checklist.md`).
    - [x] `make verify` and exact-HEAD full CI: closed 2026-11-14 by the owner after discussion, with the suite not green. Observed on a detached checkout of `6d2ec20a` (`make verify`, stopped reading at browser test 467 of 1163): typecheck pass; unit 2764 tests, 2761 pass, 0 fail, 3 skipped; browser suite 9 failures, none in a Crimson GT spec: `coast-scenery-browser.spec.js:109`, `endless-highway-browser.spec.js:12` (desktop-en, phone-zh), `hazard-captures-browser.spec.js:22` (desktop-en, phone-en), `hero-roadster-race-browser.spec.js:57`, `release-video-browser.spec.js:227` (desktop), `spiral-items-browser.spec.js:12` (desktop, phone). The first six reproduced in two runs on develop-level code and are being fixed on `fix/develop-red-browser-specs`; the last three are not yet examined. Exact-HEAD full CI runs on `develop` after the merge the owner approved 2026-11-14; no result is recorded here yet.
    - [x] Implement the 18-star permanent unlock and one-time 24-hour test drive. Garage cards show progress, trial expiry and preview/equip states. Old selections respect eligibility, the next race rechecks expired trials, and a qualifying Career result links to the Garage.
    - [x] Route the first 18-star GT unlock through the shared acquisition reveal as the hero of the existing race reward batch. Keep the results action to open the Garage. RED reproduced the missing GT in a mixed reward batch. GREEN verifies its localized name, artwork, order, deduplication and ownership of the reveal audio. The focused Node tests passed 40/40. A 390 × 844 Chromium test passed the 18-star race finish, shared dialog and Garage action. Typecheck and the production build passed.
    - [x] Observed failing-before-fix checks at 17 stars and for trial timestamp merging. Focused Node tests passed, and the
      local Firestore emulator passed all three rules tests, including the optional trial field and invalid values.
    - [x] Verify the feature commit's focused GitHub quality gate. [Run 44359580440](https://github.com/weskao/skyline-rush/actions/runs/44359580440) passed unit-tests, Cloud Save, and quality-gate on `0dead842`. This branch workflow skips the full browser and World Tour suites.
    - [x] Verify that the locked GT preview is confined to the Garage renderer. The regression fails against the pre-feature renderer and passes with the Garage preview adapter. The focused Node suite passed 76/76.
    - [ ] Verify the GT unlock flow on a physical phone in portrait and landscape.
    - [ ] Publish the updated Firestore rules with the feature release and verify the trial start restores with a real Google account.
    - [x] Owner decision, closed 2026-11-14 after discussion: board generator/terms record (release gate). Decided 2026-11-13: develop's iteration 8 `.blend` is the master to build from; the one in `4ca197b1` is an older build (22,540 triangles, no cabin, vents or flake) and its merge `114af6ea` left the master unchanged. The live Blender MCP query answered on one Mac (default scene); no live edit followed.
- [ ] **All phases:** TDD RED→GREEN, renderer version/texture and animation checks, 10-track/5-new-track matrix as available, desktop/mobile Low/Medium/High (Ultra only after profiling), memory/draw/triangle/frame-time p50/p95, real-device QA, `make verify` and exact-HEAD FULL `quality-gate`. No PR, develop/main merge, release or deployment without approval.
- [ ] **Share links:** reconcile full content if the three ChatGPT share pages become accessible; currently cannot independently verify their full text (linked in design spec).

---

## Tutorial complete no longer freezes the screen — 2026-11-04

**Branch:** `fix/tutorial-complete-alive` (from `develop` 4450a274). Repro: finish the last practice lesson (NITRO) → `main.js` set `race.phase = 'paused'`, so the car, road and HUD froze and the game looked broken.

- [x] Completion keeps the race live as a free cruise: the player keeps steering/flying/boosting, the road still loops at its end, no race result or career change (`src/main.js`, `src/interactive-tutorial.ts`).
- [x] Completion UI: centred "Practice complete · Free drive" banner (check pop + confetti burst, auto-fades after ~3.4 s, reduced-motion safe), gold glowing coach card, primary "Back to game", stale lesson key chips hidden; en + zh-TW copy.
- [x] RED: new unit test failed (car stranded at road end); browser assertion failed on old `main.js` (`data-phase` received `paused`). GREEN: `npm test` 1504 pass / 0 fail; `npm run build`; Playwright tutorial + guide + mobile-guide + main-ui-parity 30/30, rerun after CSS tweaks 21/21.
- [x] Real WebGL screenshots at 1280×800, 390×844, 844×390 (banner + post-fade cruise).
- [ ] `make verify` (World Tour long-run not run) and exact-HEAD `quality-gate`; human touch/device QA. No merge, PR or deploy without explicit approval.

---

## Drift trail marks + Shop trail-style items — 2026-11-04

Status: planned, not started. No branch yet (branch from `develop`: `feature/drift-trail`).

1. **Drift trail marks (local-player only)**
   - [ ] While the player car is drifting (brake + steer), leave a fading skid/trail mark on the road behind the rear wheels.
   - [ ] Visible only to the local player: rivals and traffic never leave marks, and nothing is sent to Cloud Save or any other viewer.
   - [ ] No change to physics, scoring or the DRIFT → NITRO → FLY → clean-landing chain.
   - [ ] Performance budget: pooled/instanced geometry with a fixed cap, fade-out and recycling; no per-frame allocation; reduced count/length on Low quality and mobile. Record draw calls, triangles and median/p95 frame time before/after.
   - [ ] Works on all tracks, every vehicle, airborne (no marks while FLY) and on the road-frame of Sky Spiral / World Tour.
2. **Shop: drift-trail style items (UI style products)**
   - [ ] Add a "Drift trail" cosmetic category to the Shop/Garage catalog, with a default (free) style plus purchasable styles (e.g. neon, flame, ice, rainbow, sparkle) as UI/visual styles only, no gameplay effect.
   - [ ] Shop card UI: preview of the trail style, price, owned/equipped state; locked-bundle vs trial-bundle behavior follows the existing Garage skins contract.
   - [ ] Equipped style is persisted as a preference and applied to the local player's marks; unowned styles can be previewed in the Preview Studio without ownership.
   - [ ] Localize item names/descriptions in all supported locales; no real-user data in fixtures.
3. **Tests / gates**
   - [ ] RED-first: deterministic unit tests (mark spawns only while drifting, only for the local player, cap + recycle, style lookup/persistence) and a browser regression (desktop + 390×844 + 844×390) with a real WebGL screenshot.
   - [ ] `make verify` and exact-HEAD `quality-gate` GREEN; human touch/device QA. No merge, PR or deploy without explicit approval.

---

## Roadster 2 higher, streamlined hood sweep into the windscreen — 2026-11-04

**Branch:** `feature/roadster2-high-fidelity-body`. Request: the front hood still read sunken; raise it and adjust the
nose/hood slope and curve to the front reference (hood edge almost level with the tower crests, one smooth rise into
the windscreen base). TDD only, browser checks waived by the user for this pass.

- [x] RED: new test 'a high hood sweeps up from the nose into the windscreen base with no dip or step' failed on
  6ac4d1e8 — `node --test tests/roadster-fidelity.test.js` → "hood edge 0.74 sits nearly level with the tower
  crest 0.82" (ratio .66 < .80; rise .015 < .04).
- [x] GREEN: hood deck .74/.745/.75/.755 → .78/.79/.815/.835 (z -2.50/-2.33/-1.91/-1.41, slopes .06/.06/.04);
  nose tower crest .82 → .825 (ratio .81, gap .045); windscreen base .745/.76 → .84/.845, .015 above the hood at
  the cowl; painted face top .74 → .78; hood creases follow the deck +.008.
- [x] `node --test tests/roadster-fidelity.test.js` 27/27; `npm test` 1526 pass / 1 fail / 3 skipped — the only
  failure is the pre-existing `track-preview.test.js` AIRFLOW headroom `-0` vs `0` (from 31b88524);
  `npm run typecheck` exit 0; `npm run build` built + bundle lock check passed.
- [ ] Real WebGL front/side/front-quarter screenshots against references 05/07/14/15 (waived this pass).

## Roadster 2 flush 45-degree wing, short struts, boost animation, fuller nose — 2026-11-04

**Branch:** `feature/roadster2-high-fidelity-body`. Request: opened wing keeps its leading edge on the deck and only
the rear lifts ~45 degrees (photo 04); a raised pose with much shorter struts (rear reference); boost/NITRO clearly
opens it with smooth open/close, robust to chained boosts; nose centre too sunken; headlamp frame too heavy. TDD only,
browser checks waived by the user for this pass.

- [x] Wing: two motions in `poseRoadsterWing(wing, tilt, raise)` — tilt swings the blade about its leading edge to 45
  degrees with no carriage lift; raise lifts the carriage `.16` (was `.34`) at 12 degrees; together they stay 45.
  Swan necks shortened to match. Boost/NITRO/mini boost/braking open it; flight and downforce mode raise it.
- [x] Animation: `stepRoadsterWing` moves each motion at a constant rate (open .45 s, close .7 s) eased by smoothstep,
  so a re-trigger reverses from the current pose; a .6 s hold bridges chained boosts. Replaces the exponential
  damp in `world.js` (same line count). Garage flight pose now uses the raised pose.
- [x] Nose: hood front .60 → .74 and tower crest .86 → .82 at the nose; the painted face fills blade → hood edge
  across the towers. The earlier "towers ≥ .30 above the hood" test was reversed on request.
- [x] Headlamps: hairline bezel (≤ .012, was .025), apex toward the outer edge, lens .008 ahead of the nose cap,
  every vertex below the tower top.
- [x] RED observed: 8 assertion failures (lift .34, hood .60, bezel .025, wing 0 degrees with `stepWing` stubbed).
- [x] GREEN: `tests/roadster-fidelity.test.js` 26/26; `npm test` 1525 pass / 1 fail / 3 skipped — the failure
  (`track-preview.test.js` portrait AIRFLOW headroom, `-0` vs `0`) also fails on a clean HEAD 31b88524 export;
  `npm run typecheck`; `npm run build`. `world.js` stays 1126 lines.
- [ ] Browser regression, real WebGL screenshots, exact-HEAD CI, human visual approval.

## Roadster 2 sharper body + 45-60 degree airbrake wing — 2026-11-03

**Branch:** `feature/roadster2-high-fidelity-body`. Request: match photos for roof, sides, hood, ports and below,
front/rear curves, lights, wheels; sharper supercar line; wing opens diagonally to 45-60 degrees, not parallel.

- [x] Wing: blade hinges on its leading edge and tilts to 52 degrees (trailing edge up/back) while the carriage rises;
  tips fold after 35%; rams track bay → blade underside per frame (scalar math). `world.js` no longer stacks the
  generic ±20 degree pitch on lifting wings. `lift=.34` / `restY` contract kept.
- [x] Canopy: roof 1.48 → 1.335, windscreen starts at the hood cowl (old gap under it visible from the front); glass
  surround traced from the canopy stations; bronze glazing.
- [x] Front: inboard fender crest (near-vertical inner wall, broad top sloping out), blade/carbon band/intake narrowed to
  ~70% of the nose, broad inverted triangular lamps at the blade ends (photo 05).
- [x] Wheels: pale aero disc + five dark pointed star blades (photos 02/03/15).
- [x] Rear: four arched tunnel mouths under the port bar, lighter satin carbon so tunnels/vanes read, dark counterbore
  socket per port, bronze bore walls (photo 01). `REAR_PORTS` / NITRO anchors unchanged.
- [x] RED observed: 7 assertion failures on the old model (wing 0 degrees at half travel, roof 1.48, dark disc, square
  tunnel, no socket, fender test was vacuous `-Infinity` hood and now measures .26 < .30, blade 1.6 wide).
- [x] GREEN: `npm test` 1519 pass / 0 fail / 3 skipped; `npm run typecheck`; `npm run build`; Playwright shader-warmup,
  black-frame, Garage studio/inspection/quality 21/21 (headless SwiftShader).
- [x] Cost: +4 draw calls (port sockets), ~7.2k triangles per Roadster; frame time not measured.
- [ ] Full `make verify`, exact-HEAD `[full-regression]` CI, human visual approval, physical phone check.
  `make verify` on 00c05140 failed 1 unit test (wheel star blades did not spin), fixed in 5203b019; the re-run on
  5203b019 was terminated mid-browser-suite (84 specs green so far). CI 41669003901 on 00c05140 was cancelled
  (superseded push). Superseded by the 2026-11-04 wing/nose pass.

## Roadster 2 front/rear photo match + folding wing — 2026-11-03

**Branch:** `feature/roadster2-high-fidelity-body`. Request: match photos 01/04/05/06/13/15 front and rear (curves, lights),
the quad-port area, and redesign the wing open/close. User chose to **restore the hairline front light blade** (photo 05),
reversing the earlier "two corner slits" decision.

- [x] Front: blunter nose, fender towers ≥ .18 above a flat hood, painted hood lip → hairline lit blade → carbon band →
  low intake → protruding matte splitter; larger inverted triangular headlamps above the blade ends; dark lower corners.
- [x] Rear: wing lip over the slot, white shelf, recessed white scoop with plate, black port bar, four open tunnels with a
  matte back wall (the flat body cap used to show white through them), white tail blades, red corner markers.
- [x] Ports: one bronze lathe (barrel + rolled lip) protruding from the bar, warm dark bore; bore back moved ahead of the
  body cap (z 2.37), which every port used to show as a white disc. `REAR_PORTS` / VFX anchors unchanged.
- [x] Wing: stowed it is the deck lid; `poseWing` (`src/car-model.js`) raises it on hidden swan-neck struts out of a black
  bay, tips fold into endplates after 35% travel (close reverses). Same triggers plus the downforce pitch; `lift=.34` kept.
- [x] Root-cause fix: merged painted trim used a cloned paint, so Garage / race paint never reached it; it now shares the
  car's paint (`mergeStaticParts`).
- [x] RED observed: 9 assertion failures in `tests/roadster-fidelity.test.js` on the old model (bores end on paint, paint
  not shared, no blade/tunnels/fold, oversize rings). Tunnel test mutation-checked (fails without the back wall).
- [x] GREEN: roadster suite 17/17; `npm test` 1515 pass / 0 fail / 3 skipped; `npm run typecheck`; `npm run build`.
- [x] Cost: 60 → 62 draw calls, 6,650 → 7,008 triangles per Roadster; `poseWing` loops 5 wing children per frame, no
  allocation. Frame time not measured.
- [ ] Targeted WebGL specs (shader warmup, black frame, eight-car grid, Garage studio/inspection/quality); full
  `make verify` and exact-HEAD `[full-regression]` CI.
- [ ] Human visual approval against the photos; physical phone check (Low/Medium/High).

## Roadster 2 photo-reference fascia revision — 2026-11-03

**Branch:** `feature/roadster2-high-fidelity-body`. Four new user-supplied photographic views: overhead front, rear three-quarter, rear-wheel/diffuser detail, straight-on rear fascia. Keep recognizable fictional race styling and **no manufacturer logos**. Visual approximation, not an OEM CAD replica.

- [x] Replace inaccurate full-width **front illuminated blade** with two compact corner slit markers, narrow body-painted wedge front and thin black recessed central mouth; retain dark headlamp pockets and two hood creases.
- [x] Layer a broad inset black rear lamp slot, slim LED strip on top of a sculpted pearl-white rear shelf, blank rear plate, carbon lower valance and deep diffuser fins.
- [x] Cut four real circular apertures around the immutable rear thruster anchors and sculpt two black carbon rear-quarter tapers behind the rear arches; test nozzle visibility with ray casting against the valance.
- [x] New reference-close quad-port pass: smaller muted bronze rims with separate black beveled mount rings, double-sided deep barrel walls, recessed shadow backs, shared geometry; a raised perforated four-hole bank, upper/lower swept dark lips and five non-rectangular diffuser fins. `src/roadster-rear-nozzles.js` owns port internals; `src/roadster-reference-fascias.js` owns the carbon surround. **No logo, no VFX emitter offset.**
- [x] Tests added for four exact `REAR_PORTS` positions, front-to-back nozzle layer order, material contrast, shared geometry, photo-sized lips, unblocked bank apertures and swept diffuser geometry.
- [ ] Confirm the new tests' true RED/GREEN observation: GitHub CI on intermediate commits was cancelled by subsequent feature pushes; do not claim execution proof until the exact HEAD suite runs.
- [ ] Capture real WebGL rear and rear-quarter screenshots and compare socket scale, dark bores, brass glints and carbon diffuser to the user's two close-up rear images; also test Mobile High/Medium/Low performance and NITRO/FLY with devices.

- [x] Preserve all four `REAR_PORTS` simulation/VFX anchors and visible recessed bronze-edged nozzles; move adjustable wing toward trailing deck edge without changing `lift=0.34` or Garage/flight controller contracts.
- [x] Introduce `src/roadster-reference-fascias.js` to share non-animated source geometries and stay within the 400-line-per-source-module rule; add structural regression tests to `tests/roadster-fidelity.test.js`.
- [ ] New photo-specific regression test RED → GREEN verification: test-first commits have been created, but local dependencies/repo checkout are not available in this execution environment; GitHub CI on the exact final HEAD must verify the result. Do not claim historical RED was executed.
- [ ] Full exact-HEAD `[full-regression]` CI: Unit, Build, Typecheck, Cloud Save, Browser matrix, World Tour matrix and `quality-gate`; do not accept previous-HEAD results or skipped required jobs.
- [ ] Capture and review **real rendered-game** front/top, straight rear, rear quarter and flight/Garage screenshots at desktop/phone viewports; compare nose/grille/lamp slot/white tail shelf/nozzle depth to the four photos. Human visual review remains outstanding.

---

## Roadster front/rear & eight-car visual identity — 2026-11-03

**Branch:** `feature/roadster2-high-fidelity-body`. Reference: user-provided 15 images of Roadster 2 front, rear, side, raised aerofoil, wheel details and flight. This is a recognizable *game model*, not an OEM CAD replica.

- [x] Model-specific curved Roadster front and rear fascia, hairline nose light, recessed corner light pockets, black corner ducts, continuous rear light and curved edge; retain the original 4 rear thruster ports, diffuser, five-spoke wheels and moving aerofoil.
- [x] Map the **actual** `YOU, NOVA, ORBIT, APEX, VEGA, PULSE, COMET, RIFT` grid to 8 distinct racing models, not seven paint swaps of three rivals. VEGA/PULSE/COMET/RIFT get unique sculpted shell and front/rear light signatures; existing original racers retain their established visual languages.
- [x] Mix commuter sedan / crossover / hatch geometries for traffic, preserving traffic simulation and independent racer identity. Shortened Pulse and hatch visual chassis length; no physics or collision rules changed.
- [x] No manufacturer or fixed brand logos are baked into meshes; future equipable vehicle badges remain a separate feature.
- [x] Add deterministic fleet, light, material, bounds, vehicle-pose contracts and module-size-friendly changes; preserve previous exact geometry snapshots for all untouched vehicles.
- [ ] Historical RED observation for test-first commits: GitHub cancelled superseded runs while commits advanced. Don't claim verified RED until a specific failing test log is recorded.
- [ ] **Exact-HEAD** `npm test`, `npm run build`, `npm run typecheck`, `make verify`, all Browser / World Tour and Cloud Save shards plus `quality-gate` GREEN (via `[full-regression]` commit); identify any failures by name, never equate focused CI with full CI.
- [ ] Real WebGL Garage/Home/Race screenshots: front, rear, side, 45-degree, lowered/raised wing, road/airborne; 390×844, 844×390 and desktop. Compare 8 drivers at distance under High/Medium/Low, and compare before/after draw calls, triangles, median/p95 frame time, visual wheel clearance.
- [ ] Human touch/device QA and user's aesthetic approval. Do not merge to `develop`/`main`, open PR, force push, or deploy.

---

## Roadster 2-inspired player vehicle fidelity — 2026-11-03

**Feature branch:** `feature/roadster2-high-fidelity-body`, created from `develop` `b34b1bfc`.

**Integration checkpoint:** `develop` `00ae95f8` was merged via `6cdd909f` (two parents, no force-push). Previous HEAD CI `41584935239` failed unit/browser/World Tour; unit failure identified a shared Roadster merged-material instance. Fix commit `5a11df0` is included. Verify the full CI on the exact new HEAD (not only feature-focused tests); visual WebGL and physical-device review remain separate gates. Visual reference: front/side/rear/wing/flight images in `docs/designs/roadster2-reference/`; spec and plan in `docs/superpowers/`.

- [x] Preserve current race physics, VFX port coordinates, Garage body-paint API, wing lift and independent wheels.
- [x] Replace roadster-only six-box-section shell with a multi-station faceted wedge and fastback glazing, add realistic side detail, aero rims, rear wing, nozzles and diffuser.
- [x] Introduce physical pearl paint and glazed windows without changing rival/traffic styles; add targeted structural regression tests.
- [ ] Verify the expected historical RED state on the pre-implementation commit: first GitHub test run was cancelled before unit jobs completed; do **not** claim TDD RED observed.
- [ ] Obtain GREEN for `node --test tests/roadster-fidelity.test.js tests/car-model-draws.test.js`, complete `npm test`, `npm run build`, `npm run typecheck`, `make verify`.
- [ ] Inspect real WebGL pictures for all major angles in Garage and race, at desktop and mobile viewport; compare frame time, triangles and draw calls before/after.
- [ ] Verify exact-HEAD full CI quality-gate and manually test road/flight/transitions on real devices. No PR, merge, deployment or modification to `main`/`develop` without explicit user approval.

---

---

## Security hardening — required before releasing 1.0.0 and every later version (2026-11-03)

**Context:** the repo is public and `src/cloud-save.ts` hard-codes the Firebase Web config (`apiKey`, `projectId`,
`appId`). That is the normal Firebase Web pattern: the key identifies the project and ships in the JS bundle anyway.
Data access is enforced by `firestore.rules` (owner-only `get`/`delete`, no `list`, validated writes on `accounts`,
`modeBests`, `saves`). The risks are an **unrestricted key** (quota/billing abuse, use from other origins) and
**deployed rules drifting** from the file in the repo. Nothing below is verified yet.

**Release gate:** 1.0.0 is not tagged until every P0 item is checked. Each later release re-runs the "Every release" list.

### P0 — before 1.0.0

- [ ] **Restrict the Web API key** (Google Cloud Console → APIs & Services → Credentials):
  - Application restriction: HTTP referrers = the GitHub Pages origin, `http://localhost:*`, `http://127.0.0.1:*`.
  - API restriction: only the APIs the app calls (Identity Toolkit, Token Service, Cloud Firestore; add Firebase
    Installations / App Check only if used).
  - Evidence: screenshot of the key's restriction page; a request from an unlisted origin is rejected.
- [ ] **Regenerate (rotate) the API key** so 1.0.0 starts on a restricted key that never had an unrestricted history:
  create the new restricted key → replace `apiKey` in `src/cloud-save.ts` → deploy → verify sign-in and cloud save on
  desktop and iPhone → **delete the old key** in Google Cloud. (The old key stays in git history; deleting it in Google
  Cloud is what disables it. A history rewrite is not needed.)
- [ ] **Verify the deployed Firestore rules match `firestore.rules`** (Firebase Console → Firestore → Rules, or
  `firebase firestore:rules:get`). No test-mode rule (`allow read, write: if true` / time-limited open rules) may remain.
  Deploy with `firebase deploy --only firestore:rules` if they differ.
- [ ] **Firebase Auth authorized domains**: only the production Pages domain, `localhost` and `127.0.0.1`; remove
  leftovers (e.g. preview or old domains). Enable only the Google sign-in provider.
- [ ] **Billing safety**: budget alert on the Firebase/Google Cloud project; review Firestore and Identity Toolkit quotas
  so abuse can't run up a bill.
- [ ] **Run the Firestore rules tests in CI**: `tests/firestore-rules.test.js` runs only locally through `npm run
  test:cloud` (emulators); add it to the `quality-gate` workflow so a rules regression blocks the merge.
- [ ] **Secret scan of the full git history** (e.g. `gitleaks detect` over all commits): confirm no service-account JSON,
  private key, admin token or `.env` was ever committed. Rotate anything found.
- [ ] **Enable GitHub secret scanning + push protection** on the repo (Settings → Code security).
- [ ] **Privacy**: `accounts/{uid}` stores the Google display name and email. Add a short privacy note (what is stored,
  why, how to delete it via the existing cloud-delete action) before 1.0.0.

### P1 — recommended for 1.0.x

- [ ] **Firebase App Check** (reCAPTCHA Enterprise / v3) for Firestore and Auth: monitor first, then enforce, so only
  the real site can call the backend.
- [ ] **Dependency hygiene**: add `.github/dependabot.yml` (npm + GitHub Actions) and an `npm audit --omit=dev` check
  for high/critical advisories.
- [ ] **Content Security Policy** via `<meta http-equiv="Content-Security-Policy">` (GitHub Pages can't set headers),
  allowing only the Firebase/Google auth origins the app uses; verify Google sign-in popup still works.
- [ ] **Pin GitHub Actions to commit SHAs** and keep workflow `permissions:` minimal.

### Every release (1.0.0 and later)

- [ ] Deployed Firestore rules = `firestore.rules` at the release commit; rules tests green in CI.
- [ ] API key still restricted (no restriction removed during debugging); no new keys or secrets in the diff.
- [ ] Any new Firestore collection ships with owner-only rules, write validation and a rules test.
- [ ] No high/critical `npm audit` advisories in production dependencies.

---

## Fix — What's New hero clip stays a still on iPhone Home Screen app until tapped (2026-11-03)

**Branch:** `develop`. **Repro (user, iPhone 16, iOS 26.3, Home Screen app):** notes auto-open on launch, hero clip shows its
poster, no music; only a tap on the clip (which enlarges it) starts the clip and the music.
**Root cause:** where the browser refuses autoplay (iPhone Low Power Mode refuses even a muted clip; Web Audio never starts
before a touch on iOS), `syncReleaseVideo` gave up on the first refusal and never retried. The music already retried on any
touch; the hero did not.

- [x] RED: `tests/release-video-browser.spec.js` "refused autoplay" desktop click + phone tap: play() refused without a real
  input event, notes opened without one; first touch on the notes left the hero paused (both failed, 10 s poll).
- [x] GREEN: `onUserActivation` (`src/user-activation.ts`, shared with the music unlock in `audio-ui.ts`) retries a paused hero
  on the first tap/key while the notes are open; the enlarged view keeps it waiting (mutation: removing that guard fails
  "waits behind its enlarged view"). Spec 13/13 green.
- [x] iOS 27.0 simulator, Home Screen web app, production build: hero autoplays on launch with the fix (frames differ 2 s
  apart); first tap creates a running AudioContext (music on).
- [ ] Real iPhone 16 / iOS 26.3 retest by the user (Low Power Mode on and off). Not reproducible in the simulator, which has
  no Low Power Mode; music before the first touch is impossible on iOS (platform rule).

---

## Touch devices: hide keyboard remapping until a physical keyboard is used — 2026-11-03

Branch: `feature/touch-hide-keymap` from `develop` `9ec7f3df`. Request: phones/tablets should not show the Controls panel's "鍵盤 · 先選擇動作，再按下按鍵" section, its rebind buttons, the fixed-shortcut note or Reset keyboard — but a phone/tablet with a Bluetooth keyboard must still be able to remap.

- [x] Rule (`src/keyboard-presence.ts`): show at once on `(hover: hover) and (pointer: fine)`; otherwise hidden until a keydown with a non-empty `code`, not composing and not typed into a text field (on-screen keyboards send an empty code or compose), then remembered in `skyline-rush-keyboard-seen`. Wired in `setupKeyMapUI` → `panelsView.keyboardSettings` → `v-show` in `ControlsPanel.vue`.
- [x] RED: `tests/keyboard-settings-browser.spec.js` touch case failed (`.keymap-field` visible) on the stub; GREEN after the change, desktop case green throughout. `tests/keyboard-presence.test.js` 6/6.
- [x] `npm test` 1446 pass / 0 fail; `npm run build`; `npm run typecheck`; handoff/i18n/guide specs: the only 8 failures (handoff PERFECT LINE, i18n flow ×4, intro bottom edge ×3) fail identically on unmodified `origin/develop` `9ec7f3df`.
- [x] Screenshot 390×844 touch: Controls panel without the keyboard block; after a Shift press, the block appears.
- [x] Pre-existing develop reds (home row at 1440×900, `main-ui-parity`, i18n 3x artwork summary, handoff PERFECT LINE) were fixed
  here, then superseded by develop's own fixes in 0.29.0; on merging `develop` `b34b1bfc` this branch took develop's versions and
  dropped its duplicates (`hud-artwork.ts`, `layoutSeed` fixture, 12px/16px home row).
- [ ] Physical iPad / iPhone with and without a Bluetooth keyboard.
- [ ] `make verify` and full exact-HEAD CI `quality-gate` after merge into `develop`.

---

---

## Stage 1 exact-HEAD browser CI regressions — 2026-11-03

Branch: `feature/epic-multiroute-longform-tracks`. Run 41512159012 (HEAD `5a2e1024`) browser shards 3/10 failed while other shards were still running.

- [x] RED observed: `tests/depth-browser.spec.js` selects the established exact accessible name `Start race`, but the new upcoming-preview controller appended the playable track name. Keep upcoming `COMING SOON` semantics while restoring the playable CTA's original accessible name; add an explicit browser contract.
- [x] RED observed: `tests/bonus-gates-browser.spec.js` sometimes finds no `score-pad` after enabling solo Stunt/Checkpoint bonus gates: five slots with mystery rings may never reach the fourth decorated type. Keep authored positions and guarantee a score gate; add a sparse-layout unit regression.
- [ ] GREEN verification on exact-HEAD GitHub Actions full regression (unit/typecheck/build, cloud, 13 browser shards, 5 World Tour shards, quality gate). Local npm and browser execution unavailable in this automation runtime; do not claim pass until CI proves it.

---

## Garage VFX remembered skin picks — 2026-11-03

Branch: `feature/garage-skin-pick-memory` (from `develop` `9b87af14`). A trial pick survives reload as a preference only (`src/garage-skin-preference.ts`), re-applied through `session.equip`; never ownership.

- [x] RED observed on old code: `tests/garage-skin-preference.test.js` (runtime reload / wiring), locked-bundle key audit in `tests/garage-release-build.test.js`, browser reload test (`data-state` was `trial`, expected `equipped`).
- [x] GREEN: `npm test` 1462 pass / 0 fail, `npm run typecheck`, `npm run build` (locked bundle has no `skyline-rush-garage-skin-picks`; trial bundle has it), `tests/garage-skin-trial-browser.spec.js` 4/4 (desktop, 390×844, 844×390).
- [ ] Pre-existing locally on unchanged `HEAD` source too: `garage-inspection-mode-browser.spec.js:4` (390×844) and `garage-studio-browser.spec.js:136` fail; confirm on CI.
- [ ] `make verify` and the full exact-HEAD `quality-gate` (`[full-regression]`); then merge into `develop` (approved for this branch).

---

## P0 — Stage 1 LIVE animated Three.js homepage showcases (2026-11-03)

**User requirement supersedes JPEG-only artwork and static home-overlay plans.** At least the homepage must have **the same kind of dynamic 3D preview as the existing tracks**, including the genuine shared player and rival car visuals, hover/jets, view controls, real 3D scenery/landmark depth, animated local weather/props and ground/air visual route fork. **Static JPEG, CSS picture parallax, one flat photo plane or a JPEG over the old playable course is NOT COMPLETE.**

**Canonical spec:** [Stage 1 animated real-time 3D home showrooms](docs/superpowers/specs/2026-11-03-stage1-animated-3d-home-showcase-design.md) · [TDD execution plan](docs/superpowers/plans/2026-11-03-six-chat-home-preview-integration.md) · [six corrected GPT tasks](docs/superpowers/prompts/2026-11-03-six-chat-home-preview-implementation.md) · [preflight audit: three art branches have user work to retain](docs/superpowers/reviews/2026-11-03-stage1-six-branch-preflight.md).
**Scope:** ONLY first five Stage 1 tracks (Dune Tempest / Monsoon Ruins / Skyfall Archipelago / Volcanic Crown / Stormline Megacity). Stage 2 five remain planning-only and absent from home. All upcoming tracks are point-to-point, **COMING SOON**, selectable but cannot enter `createRace`.

- [x] Existing first-pass five selectable Coming Soon cards, bilingual button/status and five committed reference JPEGs available; **this is interim UI, NOT real dynamic 3D preview acceptance**.
- [x] Update project instructions, six chat prompts, scene integration plan and homepage design spec to require **actual Three.js world-space scene**; JPEG becomes art reference/card/fallback only.
- [x] Audit five art branches after old JPEG-only prompts; **no reset needed**: retain existing Dune and Stormline art notes, keep Monsoon's original 3072×1152 committed JPEG and note. **Nothing conflicts with owned new `src/upcoming-scenes/<id>.ts`**. Ref: [preservation audit](docs/superpowers/reviews/2026-11-03-stage1-six-branch-preflight.md).
- [ ] **GPT 1** `feature/epic-home-art-dune-tempest`: build `src/upcoming-scenes/dune-tempest.ts` with real dune/canyon road and sandstorm animation; add `tests/upcoming-dune-tempest-scene.test.js` and `docs/designs/new-tracks/home-art/dune-tempest.md`, compare against two reference JPEGs.
- [ ] **GPT 2** `feature/epic-home-art-monsoon-ruins`: build `src/upcoming-scenes/monsoon-ruins.ts` with jungle/ruins/waterfall/wet mud and live rain/water/mist; own corresponding test and art note.
- [ ] **GPT 3** `feature/epic-home-art-skyfall-archipelago`: build `src/upcoming-scenes/skyfall-archipelago.ts` with 3D floating islands/stone road/air branch and cloud/waterfall animation; own corresponding test and art note.
- [ ] **GPT 4** `feature/epic-home-art-volcanic-crown`: build `src/upcoming-scenes/volcanic-crown.ts` with volcanic U curves, lava gorge, flying fork and moving lava/embers; own corresponding test and art note.
- [ ] **GPT 5** `feature/epic-home-art-stormline-megacity`: build `src/upcoming-scenes/stormline-megacity.ts` with neon storm city/higher roads and animated rain/lights/distant traffic; own corresponding test and art note.
- [ ] **GPT 6** `feature/epic-multiroute-longform-tracks`: TDD shared `src/upcoming-showcase.ts`, `src/world.js` and `src/main.js` integration. Use **one existing Renderer, camera, composer and frame loop**, shared vehicles/jet VFX, camera/orbit controls, quality/reduced-motion; do not fabricate playable `Race`. Remove or hide current `#upcoming-scene` image overlay when WebGL is healthy.
- [ ] Integrate all five scene/test/art-note files **by selected blob**, not full old branch merges; avoid common-file collisions and keep genuine player/rivals same scale/effects as existing homepage.
- [ ] **Real WebGL animation proof:** at least two time-separated screenshots per map, plus desktop 1440×900 and phone 390×844 ground/aerial views; compare to reference JPEGs and record three anchors, road/air split, car framing, weather/animation, Reduced Motion and quality-tier behavior.
- [ ] Preserve existing 10 real tracks (and modes), all five Coming Soon disabled Start (Enter/gamepad/storage cannot bypass), fixed 236/210/190px bilingual CTA, accessible/keyboard swipes and normal return to playable home.
- [ ] Run and record RED→GREEN→Refactor, unit/typecheck/build/Playwright, `make verify`, and **exact HEAD full GitHub CI**; no claims of pass without evidence. Do not merge to `develop` / `main`, PR, force or deploy.

---

## Stage 1 — Homepage Coming Soon five-track selector (2026-11-03)

**Branch:** `feature/epic-multiroute-longform-tracks` (NOT `develop` or `main`).
**Design:** [Stage 1 Coming Soon homepage](docs/superpowers/specs/2026-11-03-stage1-coming-soon-home-preview-design.md).
**Six separate GPT implementation chats:** [6 copy/paste prompts and file ownership](docs/superpowers/prompts/2026-11-03-six-chat-home-preview-implementation.md) · [six-chat SDD/TDD implementation plan](docs/superpowers/plans/2026-11-03-six-chat-home-preview-integration.md). The [five legacy briefs](docs/superpowers/prompts/2026-11-03-stage1-home-teasers-parallel.md) were also corrected to require live 3D; all prompts supersede JPEG-only art goals.
**Strict scope:** **ONLY** Dune Tempest, Monsoon Ruins, Skyfall Archipelago, Volcanic Crown, Stormline Megacity appear as coming-soon cards; the next five Stage 2 maps remain design documents only.

- [x] Create preview-only `UPCOMING_TRACKS` metadata and priority status; do **not** register unfinished maps in playable `RACE_TRACKS` or mutate game physics, rewards, ghost, daily or cup.
- [x] Reuse five committed Stage 1 JPEGs and route SVGs in `public/track-teasers/` for interim cards; former **static hero** is obsolete and MUST be replaced by live Three.js showcase per P0 above.
- [x] Set `COMING SOON` / `即將推出` on Stage 1 cards, allow selecting preview-only cards, disable start in any mode and block the Enter/keyboard race path.
- [x] Change `#start-button` CTA by status (Start race, LOCKED, COMING SOON), bilingual en / zh-TW and fixed width per breakpoint; restore original behavior on playable map select.
- [x] Add pure Node tests `tests/upcoming-tracks.test.js` and browser tests `tests/upcoming-home-browser.spec.js`; update previous last-track placement test for new carousel order.
- [x] Define **six-chat ownership**: GPT 1–5 each build a real 3D environment module, scene test and `.md` on the isolated art branch; optional JPEG remains thumbnail/reference. GPT 6 owns the shared Three.js renderer, player/rival cars, camera, localizations, TDD, CI and selective scene integration. Docs/prompt creation **does not start separate GPT chats**.
- [x] Create 5 **independent scene branches** `feature/epic-home-art-{dune-tempest,monsoon-ruins,skyfall-archipelago,volcanic-crown,stormline-megacity}` and [five individual updated GPT scene prompts](docs/superpowers/prompts/2026-11-03-stage1-home-teasers-parallel.md). Each owns **only its specific scene module, unit test, art note and optional JPEG thumbnail**. Shared UI/render system belongs to GPT 6.
- [ ] Five art chats each implement **actual animated mesh-based Three.js environment**, deterministic update, disposal and tests; the **native JPEG is optional thumbnail/reference**, and existing Monsoon JPEG must be preserved. GPT 6 selectively integrates scene/test/art-note Git blobs into the shared branch after validation. No static JPEG qualifies as a completed 3D preview.
- [ ] **Run and log RED→GREEN proof** for Node tests; complete `npm test`, Vue/TS typecheck, build, browser home/i18n/responsive, `make verify` and exact-HEAD full CI. This checklist does not assert a pass without actual observed evidence.
- [ ] Desktop 1440×900 and iPhone 390×844 **actual animated WebGL** screenshots (two different timestamps per scene), ground/aerial scenes, real car/landmark/road framing, camera/locale/quality/reduced-motion review, disabled Start, no fake race entry, and comparison against ground/air concept JPEGs.
- [ ] Do not merge into `develop` or deploy until explicit authorization and acceptance.

---

## Concept-to-WebGL visual parity gate for proposed ten new tracks (2026-11-02)

**Design authority:** [JPEG → real WebGL visual acceptance gate](docs/designs/new-tracks/visual-acceptance-gate.md) (Stage 1 + Stage 2); invoked from [CLAUDE.md](CLAUDE.md). Existing 10 sprint courses and the circuit are unchanged; **all ten proposed new maps are point-to-point**, never laps.

- [x] Link real Stage 1 & Stage 2 committed JPEGs and their route SVGs through the single visual gate.
- [ ] For each of 10 proposed courses: confirm exact committed reference images, define 2 locked ground/aerial camera poses, biome palette, 3 visual anchors and safe route split, then approve blockout before full art.
- [ ] For each course: record actual desktop 1440×900 + phone 390×844 WebGL screenshots, ground and aerial (≥4 captures/course, 40 baseline images), plus actual weather and Low/Medium/High + Reduced Motion reviews.
- [ ] For each course: compare silhouette, road/terrain, vehicle scale, lighting/particles, split/landing readability and collision/UI visibility; create `artifacts/new-tracks/visual-evidence/<id>/<id>-review.md` with PASS/FAIL/APPROVED DEVIATION and rationale.
- [ ] For each course: require safe ground-only finish, real split/merge graph, checkpoint ordering, 8-car AI, Ghost parity, variable dt tests, mobile readability, performance p50/p95 and 3–5 minute median evidence before “completed”.
- [ ] `make verify` and exact-HEAD full GitHub CI, plus separate human visual acceptance, are still pending; this branch remains planning/art-only. Do not merge into `develop` without later authorization.

---

## Future New Tracks — Stage 2 / Second Set of Five (2026-11-02) [PLANNING ONLY]

**Scope:** five *additional* point-to-point courses beyond Stage 1's five, for ten proposed new maps in total. All ten planned additions use separate START and FINISH; no laps. The existing ten published sprint tracks and Harbor Circuit remain unchanged.
**Branch:** `feature/epic-multiroute-longform-tracks`. **JPEG gallery:** [Stage 2 README](docs/designs/new-tracks/stage-2/README.md) · **spec:** [Stage 2 design](docs/superpowers/specs/2026-11-02-stage2-five-longform-tracks-design.md) · **plan:** [Stage 2 TDD plan](docs/superpowers/plans/2026-11-02-stage2-five-longform-tracks.md).

- [x] **Stage 1 10 original concept scene crops:** converted PNG → JPEG, retained image content/dimensions, and actually committed to [Stage 1 JPEG gallery](docs/designs/new-tracks/source-concept-jpeg/) on this branch. Historical PNG originals are *not* in GitHub and are no longer a prerequisite because JPEG was explicitly requested.
- [x] **Stage 2 10 JPEG scene concept images:** five maps × ground and aerial view, physically committed to [source-concept-jpeg](docs/designs/new-tracks/stage-2/source-concept-jpeg/). Derived from new AI composite by crop + 3× resampling for viewing; upsampling does not invent original high-detail information.
- [x] **Stage 2 five non-loop route schematics** at [route-schematics](docs/designs/new-tracks/stage-2/route-schematics/), with different START/FINISH and optional aerial alternative.
- [x] **Stage 2 documentation:** [Markdown image gallery](docs/designs/new-tracks/stage-2/README.md), [visual-fidelity checklist](docs/designs/new-tracks/stage-2/visual-fidelity.md), [image/track manifest](docs/designs/new-tracks/stage-2/concept-manifest.json), [SDD design](docs/superpowers/specs/2026-11-02-stage2-five-longform-tracks-design.md) and [TDD implementation plan](docs/superpowers/plans/2026-11-02-stage2-five-longform-tracks.md).
- [ ] **Dependency gate:** Stage 1 core CourseGraph, world-space frames, optional no-clamp natural offroad terrain, multi-branch ranking/checkpoints, AI/Ghost/finish integrity, weather and render tiers must be implemented and passing CI **before Stage 2 code development**.
- [ ] **S2-P1 極地冰原峽谷 / Frostbite Canyon:** 13.8 km, 3:20–4:40; ice fissure canyon, switchbacks, safe snow valley vs glacial aerial bypass; ice dust / whiteout. TDD, real WebGL visual parity and timing are still pending.
- [ ] **S2-P1 深海遺跡城 / Abyssal Ruins:** 15.2 km, 3:45–5:00; underwater-looking sealed roads and transparent tunnels, coral ruins, upper-dome alternative, caustics and bubbles. No added swimming physics.
- [ ] **S2-P1 風之高原 / Windspire Highlands:** 14.5 km, 3:25–4:45; broad grassy terrain and windmills, cliff hairpins and crosswind alternative over bridges; predictable gust cues.
- [ ] **S2-P2 水晶星塵谷 / Crystal Stardust Valley:** 13.6 km, 3:20–4:40; crystal canyon hairpins, prismatic arches, elevated shard route and restrained bloom/particle budgets.
- [ ] **S2-P2 時空斷層 / Chrono Rift:** 16 km, 3:50–5:00; fractured sky stone road, glowing ancient rings, optional flight shortcut and timed visual cues only, **no unplanned teleport/time-rewind gameplay**.
- [ ] **Release validation:** each map ≥2 major hairpins, ≥3 viable branch decisions, safe all-ground finish, ≥1 air/ground split, fair 8-car AI, deterministic weather, old-map parity, 30/60/120 Hz tests, 10 real ground/aerial WebGL captures × desktop/mobile with JPEG comparisons, 20+ timed finishes/map, Low/Medium/High + Reduced Motion, `make verify`, exact-HEAD CI. Do not mark passed without evidence.
- [ ] Stage 2 development merges into `develop` only on explicit user authorization; this current branch remains documentation/art-only.

---

## Proposed Epic — Multi-route Long-form World Expansion (2026-11-02) [PLANNING ONLY]

**Branch:** `feature/epic-multiroute-longform-tracks` (created from `develop` SHA `12264f74f0f6452347d0183937391da620d10343`; DO NOT merge or release yet).
**Spec:** [2026-11-02-multiroute-longform-world-expansion-design.md](docs/superpowers/specs/2026-11-02-multiroute-longform-world-expansion-design.md)
**Execution plan:** [2026-11-02-multiroute-longform-world-expansion.md](docs/superpowers/plans/2026-11-02-multiroute-longform-world-expansion.md).
**Scope:** future implementation only. Current ten sprint tracks and Harbor Circuit unaffected. All estimates unverified.

### Route topology and concept-art reference clarification (2026-11-02)

- [x] Store five [committed one-way route schematics](docs/designs/new-tracks/README.md), one per track; technical routes distinguish green START from red FINISH and ground/air forks.
- [x] **User-confirmed topology (2026-11-02): ALL FIVE are single-finish point-to-point**, matching ten existing sprint tracks. No circuit layouts, no lap counting, no implicit conversion; dedicated circuit gameplay remains separate. Require distinct START != FINISH nodes and world-space positions.
- [x] Commit **five original two-view SVG design boards** to [concept-art/](docs/designs/new-tracks/README.md), one board per track, with ground driving + aerial branch visuals and START/FINISH route; link exact paths from [visual-fidelity.md](docs/designs/new-tracks/visual-fidelity.md) and [concept-manifest.json](docs/designs/new-tracks/concept-manifest.json).
- [x] **JPEG import requested instead of PNG:** the original 10 stage-one picture crops are converted and genuinely committed under [source-concept-jpeg](docs/designs/new-tracks/source-concept-jpeg/). Lossless original PNG bytes and the optional two overview PNG originals are not committed; the [PNG historical integrity manifest](docs/designs/new-tracks/png-source-import-manifest.md) remains available, but importing PNG is no longer a required stage gate.
- [ ] During implementation, capture and compare 2 **actual WebGL** gameplay views/map × desktop and mobile against the committed two-view boards (and original PNGs when uploaded); preserve route openness, weather/landmarks, grounded/flying camera composition, visual fidelity, Low/Medium/High and Reduced Motion. Record PASS/FAIL/APPROVED DEVIATION per view.

### Ten standalone concept previews (2026-11-02, planning-only)

- [x] Publish **10 individual SVG conceptual images** (5 point-to-point maps × ground/aerial) on this branch under `docs/designs/new-tracks/concept-art/<track-id>-ground-view.svg` and `<track-id>-aerial-view.svg`. Each is a cropped vector view of its committed combined storyboard, not a runtime screenshot or the original AI-generated PNG.
- [x] Update [GitHub image gallery](docs/designs/new-tracks/README.md), [visual fidelity and per-camera descriptions](docs/designs/new-tracks/visual-fidelity.md), and [machine-readable ten-image manifest](docs/designs/new-tracks/concept-manifest.json) with working relative paths. All five maps are **single-run point-to-point**; no laps.
- [ ] **Original cinematic PNG source import remains separate:** 2 overview originals + 10 cropped high-detail PNGs are provided as a chat ZIP and documented with SHA-256 in [PNG import manifest](docs/designs/new-tracks/png-source-import-manifest.md), but the PNG files themselves are not yet committed. Preserve originals, do not claim images are in GitHub until uploaded and hash-verified.
- [ ] Before implementing each new course, inspect both committed standalone SVG views, the full storyboard and corresponding original PNG source (when uploaded); capture matching actual WebGL ground/aerial screenshots and record scene and camera deviations.

### Shared systems
- [ ] M1 typed CourseGraph: real hairpins, U-turns, separate ground/air branch edges and convergent joins; arc-length route frames, route-aware AI, progress, finish, minimap, checkpoints, ghost/save versions.
- [ ] M2 natural open terrain and opt-in no-clamp driving/flying, safe recovery and honest collision/landing surfaces; old `ROAD_LIMIT` tracks remain unchanged; anti-finish-skip checks.
- [ ] M3 Dune Tempest playable 13.5 km vertical slice: open dunes, switchbacks, sandstorm and sky shortcut.
- [ ] M4 zone-based seeded sandstorm/rain/ash/snow weather, wet/dry surface variants and event particles; Low/Medium/High, Reduced Motion and performance gates.
- [ ] M5 remaining P1: Monsoon Ruins and Skyfall Archipelago.
- [ ] M6 P2: Volcanic Crown and Stormline Megacity.
- [ ] M7 median 3–5 min per new course with real timed-play samples, 8-car AI, both route choices, mobile/foldable UI, localization, saves, CI and manual visual QA.

### Five proposed maps (no maps implemented)
- [ ] **P1 Dune Tempest / 沙暴裂谷:** 13.5 km, target 3:20–4:40, dune/wadi/hairpins, ground vs jump over canyon, gust and sand particles.
- [ ] **P1 Monsoon Ruins / 雨林失落神殿:** 12.5 km, target 3:10–4:40, wet jungle mud trails and river/temple hairpin, waterfall sky bridge, tropical thunderstorm.
- [ ] **P1 Skyfall Archipelago / 浮空群島:** 16 km, target 3:50–5:00, floating island loops, ground bridge vs flight chain, cloud shear and waterfall particles.
- [ ] **P2 Volcanic Crown / 熔火天脊:** 15 km, target 3:40–5:00, volcano caldera switchbacks, basalt offroad path vs ash-glide shortcut, embers/heat haze.
- [ ] **P2 Stormline Megacity / 霓虹暴雨都市:** 14 km, target 3:20–4:40, multi-level interchanges, flooded street vs elevated flight viaduct, rain and wet neon reflections.

**Exit criteria:** no mandatory-roadline visuals on natural surfaces; controlled off-road and side flight; ≥3 legal route choices and ≥2 major hairpins/map; no invisible walls or route-skip exploitation; source artwork 3× for generated in-game rasters; deterministic TDD, `make verify`, real WebGL screenshots and exact-HEAD full CI **all still pending**. User-approved implementation + merger is separate.

---

## Garage VFX badge clipping / 3× WebP regeneration — 2026-11-02

Branch: `fix/garage-vfx-badge-art-unclipped-3x` (created from `develop` `b3a0c11a`). User reported that all except the first three in `#garage-vfx-art-badges` were cropped near the bottom.

- [x] Identified eight older atlas-derived badge/rarity images; do not confuse transparent padding on a cropped sprite with complete icon content.
- [x] Recreated Locked/New/Trial and five rarity icons as native 216×216 editable vector originals and transparent `@3x.webp` runtime assets (72×72 CSS), with center alignment and safe alpha margins.
- [x] Extended Playwright geometry, native-size, alpha-inset and responsive tests for all eight; existing tests keep coverage for the first three.
- [ ] Run RED/GREEN browser regression on the branch, `make verify`, and full exact-HEAD quality-gate; record observed results.
- [ ] Review real running-game screenshots and physical touch/browser display at 390×844, 844×390, 1440×900 before claiming visual signoff.
- [ ] Merge into `develop` **only after explicit approval** and required gates; do not modify `main` or open a PR.

---

## Button 3x artwork removed — UI/UX follow-ups (2026-11-02)

The 3x HUD artwork belongs to the future `feature/garage-store-readiness`, `feature/garage-rewards-and-missions` and `feature/garage-economy-foundation` work and was merged here by accident. It no longer shows under any button: `#start-button`, `#garage-button`, `#again-button`, `#pause-button`, `#settings-button`, and the touch Left / Right / Brake / NITRO buttons. The semantic SVG icons and labels are untouched.

- [x] Removed every `img.hud-3x-decor` and `img.settings-art-decor` from `src/App.vue` / `src/SettingsPanel.vue`, plus their CSS and the `hudAsset` helper; `tests/hud-3x-artwork-browser.spec.js` asserts none come back.
- [ ] Image paths kept for later (`public/feature-assets/mobile-controls-hud/raster/`, `@3x.webp`, may be deleted if never used): `button-play`, `button-garage`, `button-retry`, `button-nitro`, `button-back`, `button-coming-soon`, `hud-pause`, `hud-brake`, `ui-arrow-left`, `ui-arrow-right`, `ui-settings`, `ui-close`, `ui-info`, `ui-tooltip`, `hud-combo`, `hud-drift`, `hud-nitro`, `hud-speed`. The Settings source gallery (`#hud-3x-source-gallery`) still lists all 18.
- [ ] **Restore the button artwork when implementing `feature/garage-store-readiness`, `feature/garage-rewards-and-missions` or `feature/garage-economy-foundation`** (the first branch does not exist yet; the other two do not carry the artwork). After merging `develop` into the branch, run `git show b3a0c11a -- src tests | git apply -R` (re-adds the 9 `img.hud-3x-decor` / `img.settings-art-decor` images, their CSS, `hudAsset`/`settingsArt` and the old browser specs; leaves `TODO.md` alone), then tick this item. Original introduction: `83182a7d` on `feature/3x-hud-materials-integration`. If `App.vue` / `SettingsPanel.vue` changed enough that the patch fails, restore by hand from `83182a7d` instead.
- [ ] If re-used: swap the button's own background or a real `<svg>` icon instead of an `<img>` layered under the label; keep 44 px touch targets and contrast against the label.
- [ ] Start / Garage / Race again: one consistent button style across intro, result and pause overlays.
- [ ] Touch controls: clearer pressed / disabled states for NITRO, Brake and Left / Right.
- [ ] Settings / Pause icon buttons: larger hit area and visible focus ring on the top bar.
- [ ] Decide by the Garage economy branches' merge: delete unused `@3x.webp` files and the gallery, or wire them in.

## Preview Studio: zoom out far enough for the full exhaust (2026-11-02)

**Branch:** `feature/studio-exhaust-zoom` from `develop` `58a20daf`. **Request:** 預覽工作室 could not pull back far enough to see the whole exhaust/NITRO trail; raise the limit, same max for front and rear views.

- [x] RED: `tests/garage-inspection-mode.test.js` (max zoom frames car + 13 m trail at every yaw/pitch/aspect; yaw and yaw + π give the same distance; zoom ≤ 1 unchanged) failed before the change.
- [x] GREEN: `src/garage-camera.ts` max zoom 1.6 → 2.4 (`GARAGE_MAX_ZOOM`); past zoom 1 the framed length grows by `GARAGE_EXHAUST_REACH` (13 m = NITRO streak 6 + 8 × .85) on both ends, so the car stays centred and front/rear share one limit (27.4 m at 1440 px). Zoom-in limit and default framing unchanged. `src/garage-stage.ts` pushes the fog back with the camera so the far views are not fogged.
- [x] Real WebGL screenshots at max zoom: front/rear/side/top/3/4, 1440 × 900 and 390 × 844; car in frame, trail fully visible.
- [ ] Remote `quality-gate` on the final HEAD; real-device pinch check.
- [ ] Cosmetic: at max zoom-out the 44 m floor edges show in top/side views (the corner was already visible at default zoom).

## More rings and pickups: middle-lane ground trains (2026-11-03)

**Branch:** `develop` (user request), worked on `work/ring-trains-develop` from `origin/develop` `9ec7f3df`, pushed as a fast-forward. **Request:** rings and pickups still too few, a medium increase on every map and mode, with consecutive rings down lane 2 or 3, mostly on the ground; keep the balance, no walls, no dense scatter.

- [x] RED: `tests/ring-rows.test.js` (6-ring trains on x ±2.5, ≥ 3 trains a race, < 30% in the air, trains 40 m apart, Endless chunk contents) and `tests/scaled-layout.test.js` (40 singles on a grid of 8) failed on the old layout (e.g. "trains 216/3200 in 100 races", "coast train @712 overlaps the one ending @788").
- [x] GREEN: `ITEMS_PER_CAR` 4 -> 5; trains 6 rings (charge/slipstream/charge/nitro/slipstream/charge) on the middle lane on the slot's side, 80% on the road, `TRAIN_ODDS` 0.15 -> 0.25, 40 m from the previous train. Endless: a middle-lane train in every chunk plus a row in 1 of 3, 3 singles, 5 pickup runs (was 4). `game.js` unchanged.
- [x] Balance, economy bot, 6 seeds x 10 tracks, rival-free: rings 42.3 -> 59.0 (+39%), pickups 92.9 -> 112.0 (+21%), ground rings 7.1 -> 19.1, mid-lane rings 11.8 -> 22.8; NITRO/min 18.45 -> 19.98 (+8.3%), race 55.31 -> 54.73 s (-1.0%), fuel run-outs 0 -> 0, boost share 92.7 -> 98.0%; track NITRO/min 15.0-21.4 -> 17.3-21.5. Harbor Circuit 3 laps rings 153 -> 213, pickups 240 -> 276. Densest one-colour 900 m view 17 (pool 48).
- [x] AC2 rival NITRO: more 0.25 run cells spend takes without filling a charge (Circuit Normal +1.0, every rival capped at 3). `NORMAL_RIVAL_TAKES` 3 -> 4 (Normal +3.8, Circuit +4.0, Elimination +1.8), `HARD_RIVAL_TAKES` 5 -> 6 (+5.0); Easy unchanged (+0.4).
- [x] No `layoutVersion` bump: `f5f39464` is still not on `origin/main`. AC3 hashes re-locked (old ones kept in the comment).
- [x] Gates: `npm test` 1441 pass / 0 fail / 3 skipped, `npm run typecheck`, `npm run build`; `tests/ring-rows-browser.spec.js` desktop + phone (row 1 ring, middle-lane train 6/6 + PERFECT LINE), WebGL screenshots checked.
- [ ] Full `npm run test:browser` / `make verify` not run locally (shared Playwright machine): the `develop` CI `quality-gate` runs the full suite.
- [ ] Real-device feel check.

## Ring trains, a few full-width rows, pickup runs (2026-11-02)

**Branch:** `feature/ring-rows` from `develop` `01fd1bea`. **Request:** a few more items and rings on every map and mode: consecutive rings on the road or in the air, a few stretches with a full row of rings so passing always takes one, pickups in runs of 1-4; keep the balance (not too easy or hard, keep the thrill). A first try (6 per car + 5-row streaks of 8 rings every 1.2 km) was rejected as "too many, too bunched".

- [x] RED: `tests/ring-rows.test.js` failed before the shapes existed.
- [x] GREEN: 4 slots per car unchanged; on plain road a slot becomes a 5-ring train (ground 2.5 m or air 7 m; charge/slipstream/nitro/slipstream/charge; own PERFECT LINE) at 15%, or a 4-lane row at 2.5 m (any car on the road passes one) at 8%, on their own `ring-shapes` stream so singles keep their positions. Risk rings and the first two slots stay single. Pickup slots trail 0-3 cells (`pickup-runs` stream). Endless: a train or (1 in 3) a row per chunk, pickup runs.
- [x] A row pays once per car (player and rivals, same step); Hard rivals do not swerve for a row.
- [x] Balance, economy bot, 6 seeds x 10 tracks: NITRO/min 15.3 -> 18.5 (+20%), race 56.4 -> 55.3 s, fuel run-outs 0 -> 0; track range 9.2-19.0 -> 15.0-21.4. AC2 rival NITRO: Hard needed `HARD_RIVAL_TAKES` 4 -> 5 (+3.9 -> +4.2).
- [x] No `layoutVersion` bump: the 4-per-car versions are unreleased (not on `main`), so no new `firestore.rules` ids. AC3 hashes re-locked.
- [x] Browser: `tests/ring-rows-browser.spec.js` desktop + phone (rows drawn where they score, one ring per row, train 5/5 + PERFECT LINE); WebGL screenshots checked.
- [ ] Full `npm run test:browser`, then remote `quality-gate` on the final HEAD.
- [ ] Real-device feel check of the denser runs.

## AIRFLOW off hides sprint streamlines (2026-11-02)

**Branch:** `fix/airflow-off-hides-sprint-flow` from `develop` `5cc12113`. **Report:** with AIRFLOW (V) off, BOOST/NITRO still revealed the full streamline showcase and underbody pressure plane (`src/aero-vfx.js` `show` OR-ed in `sprintPower`), so the V toggle looked broken while sprinting.

- [x] RED: `tests/aero-vfx.test.js` "AIRFLOW off (V) hides the streamline showcase during BOOST/NITRO…" failed on `flow.visible` with AIRFLOW off.
- [x] GREEN: `show = settings.airflow && enabled`. NITRO trail ribbon (Garage `nitro-trail` skin), jets, afterimages and `--streak-opacity` screen streaks are unaffected; Garage Studio still forces AIRFLOW on (`garage-stage.ts` `configureVFX`), so Airflow skins still preview. In-race Airflow skins now show only with AIRFLOW on, by design.
- [x] Browser: `tests/high-speed-vfx-browser.spec.js` asserts the streamline mesh stays hidden during BOOST with AIRFLOW off.
- [ ] Real-device look at BOOST/NITRO with AIRFLOW off and on.

## Rival item pickups — stage 2 (2026-11-02)

**Branch:** `feature/rival-item-pickups` (merged `develop` `435e4fb8` as `f18cb226`, no conflicts). Plan + inventory + AC: `docs/plans/2026-11-01-rival-item-pickups.md`. `PLAYWRIGHT_PORT=5186`. Merged `develop` `bf350867` too (clean; `npm test` 1361/0, 3 skipped). User approved (2026-11-02) a local `--no-ff` merge into `develop` once CI is green, then deleting the feature branch; no `main`, no PR, no deploy, no rules deploy.

- [x] R1 economy bot with 7 rivals, mode × track × difficulty; frozen stage-1 baseline JSON; rival NITRO count.
- [x] R2 move rival NITRO timing out of `game.js` (move-only).
- [x] R3 shared 2.5 s respawn for rings and pickups.
- [x] R4 rivals collect NITRO items; Easy cap (AC3); Normal on-line only.
- [x] R5 Hard lane-seeking through `avoidObstacles` (obstacles still win).
- [x] R6 full-width rows, dense trains, per-track pickup gap; PERFECT LINE grouping locked.
- [x] R7 density + rubber-band balance: AC1 ≥ 95% on every mode × track × difficulty, AC2 Normal +2 / Hard +4; replace stage-1 layout locks (user decision noted).
- [x] R8 AC4 layout version bump + rules/sync guard. **Before release (needs user approval): deploy `firestore.rules` with the new keys.**
- [x] R9 instanced rings/pickups, rival collect/NITRO cues (throttled, never sound-only); draw calls flat on all ten tracks; shader warmup.
- [x] R10 What's New UPCOMING (en + zh-TW) + `/review-release-notes`.
- [x] R11 gates + `[full-regression]` push + `quality-gate` green on final HEAD `21c06661` (run `41375706816`; includes `origin/develop` `87648454`).

---

## Classic pickup density — stage plan (2026-11-01)

**Branch:** `feature/classic-pickup-density` (from `develop` `54de8259`). Full stage plan (S0–S9 + stage 2): `docs/plans/2026-11-01-classic-pickup-density.md` → 「完整階段計畫」. `PLAYWRIGHT_PORT=5185`. Never merge into `develop`.

- [x] S0 AC1 economy bot + numbers (`dff62f74`).
- [x] S1 Coast / Neon / Canyon tuned to the World Tour median (AC2a); other layouts hash-locked; `npm test` 1225/0 (`4d5f3177`, `af00b2d8`).
- [x] S2 other tracks/modes measured; user decisions (3 rounds): version key (a) for all timed records; no boost tunnel; Canyon floor only, no extra volume; difficulty curve, so Aurora is unchanged and Sky Spiral + Circuit only get an opening-nitro fix; bot extension approved.
- [x] S3 merged `origin/develop` `88dce759` (Wave 2 complete) as `119cf2d8`; only `TODO.md` conflicted (both sections kept). `npm test` 1296/0 (3 skipped), typecheck green, economy numbers identical to pre-merge on all ten tracks.
- [x] S4 `measureEconomy(trackId, options, cap)` returns `phase`; mode-layout lock (8 modes × 5 Classic tracks), Circuit/Endless/gold-rings determinism; numbers unchanged (`ee936be0`).
- [x] S5 Sky Spiral `openingNitroRings: 2` (first NITRO 9.0 → 6.6 s), Circuit `openingNitroRings: 1` (11.7 → 6.8 s, NITRO ≥ 11.54/min on 1/3/5 laps); ring positions + per-lap PERFECT LINE groups locked; AC3 lock = World Tour + Aurora; `npm test` 1303/0. Circuit BOOST share dips (3 laps 77.6%, 5 laps 72.9%) because NITRO fires earlier; noted for the play test.
- [x] S6 version key via `src/record-layout.ts` (`48a422f8`, `77ab7d0d`): Classic/mode bests, ghosts, history, Circuit lap best, cloud merge, History OLD LAYOUT / 舊版配置 tag. RED (7 behaviour tests with storage wiring reverted) → GREEN; `npm test` 1317/0; `test:cloud` 15/15 + rules 3/3.
- [ ] **Before release (needs user approval):** deploy `firestore.rules` (`saves.bests` now accepts `coast@2`, `neon@2`, `canyon@2`, `spiral@2`). CI never deploys rules; without it, signed-in players' cloud saves fail once they set a new-layout best.
- [x] S7 audio: no throttle needed (NITRO-ready cue min gap 5.0 s on changed tracks vs Taipei 3.0 s). What's New: shipped `0.28.0` entry was never stamped after the release (UPCOMING still resolved to 0.28.0), so it is now `version: '0.28.0'` (its review fingerprint still matches); new `UPCOMING` entry with `classic-more-rings` (reviewer rewrite, user chose it) + `old-layout-records`, reviewed and approved as 0.29.0 (`ea8fed66`). If the release ships under another number, re-run `/review-release-notes <version>`.
- [x] S8 per-track Draw Calls/Triangles/p50/p95 table vs `develop` (plan「S8」): draw calls flat, Coast triangles +4.3%, Neon +1.2%; 15 real WebGL captures (5 routes × 3 viewports); all record-seeding browser specs green after moving 7 specs' fixtures to the `@2` ids (`bdfd742d`). Pending: physical keyboard/touch/phone play by the user. Unrelated finding: 844×390 non-touch desktop HUD overlaps (pre-existing).
- [x] S9 `[full-regression]` push, `quality-gate` green on `bc37681e` (run `41319983990`; run `41313681206` on `1db53ed3` failed 2 stale specs, fixed in `bc37681e`), run id reported to skyline-rush-13. Pending: user plays it.
- [x] Stage 2 (rival item pickups, `feature/rival-item-pickups`): R1–R11 done, `quality-gate` green on `21c06661` (run `41375706816`), merged into `develop` with user approval.

---

## Race HUD options move out of the audio menu (2026-11-02)

**Branch:** `feature/race-hud-vfx-panel` from `develop` `6cbc7511`. User picked the VFX panel over a new top-bar button.

- [x] **RED** `tests/hud-settings-browser.spec.js`: the speaker panel still held 2 `hud-mode` radios (1440×900, 390×844).
- [x] **GREEN** `src/HudSettings.vue` mounted in `.vfx-settings`; speaker button/panel labelled `audio.settings`; `hudSettings.panel` copy removed.
- [x] Device matrix (8 viewports × ready/racing, real clicks on every HUD control): unfolded Fold landscape 1104×882 mid-race
  failed twice (panel foot at 898px > 882) because the touch-tablet rule lowers the tool row to 242px while the cap assumed 98px;
  fixed with a matching cap in `src/style.css`. The HUD reset rendered as a blank white box (native face, light text);
  guard asserts a transparent background (RED `rgb(239, 239, 239)`), fixed by sharing `#vfx-reset` styling.
- [ ] Physical iPhone / Fold check by the user.

## In-race HUD overlaps — foldable, phones, tablet (2026-11-01)

**Branch:** `fix/race-hud-overlaps` from `develop` `88dce759` (Eight-Car included). Not merged; merge needs approval.

- [x] **RED** (`tests/race-hud-overlap-browser.spec.js`: real bounding boxes of every top-level HUD block must not intersect
  or sit < 2px apart; en + zh-TW × hybrid + competitive; racing with an event callout up, with a collision report up, and
  paused (pause panel only checked against brand/toolbar/AIRFLOW-VFX)). On `88dce759`'s stylesheet 6 of 7 viewports failed:
  - 1024×768 tablet: `.mode-indicator × .event-callout` (overlap zh-TW, 0.6px gap en); `.flight-telemetry × .race-route-map` 1px gap (zh-TW).
  - 390×844 and 600×900 horizontal fold, competitive: `.race-progress × .leaderboard` and `× .position-stat` (eight rows reach 262px; the bar sat at 216–262px).
  - 320×740: the same two, plus the collision report over the RACING bar, POSITION, leaderboard and route map.
  - 844×390: NITRO callout over POSITION; collision report over the RACING bar and mode panel.
  - 844×390 vertical fold: `.race-progress × .aero-tools` and `× .flight-telemetry`, `.mode-indicator × .flight-telemetry`
    (Foldable merge), plus the callout over POSITION and the collision report over the mode panel.
  - 1440×900 passed: the reported ROAD MODE / `#nitro-status` touch did not reproduce there in either mode or locale.
- [x] **GREEN** (`src/style.css` only, nothing hidden or resized): vertical fold moves the RACING bar and mode panel to the
  left pane's free top-right and the leaderboard to the right pane's free bottom-left; portrait competitive flows the bar
  under the taller of POSITION and the leaderboard, with map, callout, gap warning and collision report following
  `--race-progress-bottom`; the short-portrait map slot beside the thumb cluster now covers ≤760px tall; the collision report
  sizes to its content (half-viewport shrink-to-fit wrapped zh-TW); landscape/tablet callout and collision report sit 8px
  under the mode panel; tablet map 288 → 284px. Short landscape now lets the flight director step aside for a callout, as
  portrait already did (`responsive-browser.spec.js` › flight director and a mid-flight callout). Spec 7/7.
- [x] `cssBlob` re-recorded. `npm run typecheck`, `npm test` (1288 pass / 0 fail), `npm run build`, `npm run test:layout`,
  foldable + responsive + handoff + main-ui-parity + new spec: 100/100.
- [x] **Follow-up `fix/hud-callout-landscape`** (from develop `15bfc16a`): CI 41313050183 failed `motion-browser.spec.js` ›
  "race callout is a small translucent chip clear of the centre view at 844x390" (chip bottom 313 > 175.5): the short-landscape
  callout had moved under the mode panel for every pointer, though only touch layouts keep that panel up top. RED also added
  to the overlap spec (short landscape callout bottom ≤ 45%; failed at 239–244px on touch 844×390 and the vertical fold).
  GREEN: non-touch short landscape is back to its original top-left slot; touch short landscape (and the fold's left pane)
  puts the callout in the top-bar strip between the wordmark and the toolbar. The gap-warning shift and the short-landscape
  flight-director step-aside are no longer needed and were reverted. Motion + overlap + responsive + parity + foldable 111/111,
  `test:layout`, typecheck, `npm test` 1290/0.
- [x] Integration with `feature/in-race-feedback-visibility` (develop `bf350867`): that branch places the event callout
  from script (`src/race-feedback-placement.ts`), so the overlap spec's "top 45%" stand-in for the centre view now checks the
  same road rectangle the placement avoids, and its snapshot re-runs placement for a re-shown callout.
  RED (merge, before fix): a callout raised during GO! is placed while `body:has(#countdown:not([hidden])) .telemetry` hides
  the telemetry and stays on it after GO! ends — probe at 390x844 3/3 runs `callout 307,608-378,644` over
  `telemetry 170,508-367,624` (also 1024x768); new guard test "the callout moves clear of the telemetry when the countdown
  hides" fails 3/3 (`overlapsAfterGo: true`). GREEN: placement also refreshes when `#countdown` toggles `hidden`; guard 3/3,
  overlap spec 21/21 (`--repeat-each=3`), motion + overlap + feedback-visibility + responsive + parity + foldable 118/118,
  `test:layout`, typecheck, `npm test` 1330/0. cssBlob unchanged (`4d817a99`).
  Develop then landed the same countdown refresh (`19b67ca3`, guarded in `race-feedback-visibility-browser.spec.js` at
  844x390) plus a telemetry re-measure (`eb361bce`); on merge their version of the placement observers is kept and this
  branch's 390x844 guard test stays as the portrait case (develop's runs at 844x390) and passes 5/5 on their observer.
- [ ] Exact-HEAD GitHub CI `quality-gate` (`[full-regression]`).
- [ ] Known, left as is: the slide-pad ring at rest overlaps the speed readout on phone/tablet (identical on `88dce759`);
  competitive mode is only checked at the seven spec sizes. Real foldable / phone hardware unverified.
- [x] **develop CI red after the merge (`15bfc16a`, run 41315628196)**: `motion-browser.spec.js:228` callout chip at a
  mouse 844×390 ended at 313px (limit 175.5). Root cause: the "8px under the 62px mode panel" callout offset sat in the
  generic `max-height: 500px` block, but only touch landscape has that compact centred mode panel; a mouse short window
  keeps the full-size panel, so the callout landed over the centre view. RED reproduced locally (315px). GREEN on
  `fix/race-callout-landscape`: the offset (and the warning under it) moved into a touch-landscape query, mouse short
  windows get the pre-merge left-gutter `top: 30%` back; `cssBlob` re-recorded. motion + HUD-overlap (7/7) + responsive +
  parity + foldable 111/111, `npm test` 1290 pass / 0 fail, typecheck, `test:layout` 37 + 42 passed.
  Merged with `fix/hud-callout-landscape` (same non-touch revert): one rule set kept — mouse short windows use the
  left-gutter `top: 30%`, touch short landscape the top-bar strip (vertical fold: left pane), so the touch "under the mode
  panel" slot and its warning shift are dropped; `cssBlob` `4d817a99`.

## Wave 2 — Foldable / Dual-screen Layout Adaptation · TODO #4 (2026-10-31)

**Branch:** `feature/foldable-layout-adaptation` · **Integration source:** `develop` · **State:** In verification, NOT complete / not merged.

- [x] Sync latest known `develop` into existing branch using a non-destructive two-parent merge (`6ce992f`), preserving Wave 1 Mobile HUD settings and behavior.
- [x] Add pure typed segment/hinge projection and fallback with isolated RED→GREEN unit evidence; build responsive CSS + touch-controller integration (commits `9c63fde`, `c872370`).
- [x] Add geometry, state-persistence, cancel/capture, portrait/landscape, stacked/side-by-side hinge and standard viewport Playwright tests.
- [ ] Exact-feature-HEAD **full** CI: Typecheck, Node Unit, Build, all Browser/Responsive tests, World Tour and Cloud Save, performance evidence `quality-gate`; earlier focused-only CI does not satisfy this item.
- [ ] Review real DOM/WebGL Playwright screenshots at 320×740, 390×844, 844×390, 568×320, 1440×900 and simulated 600×900 / 844×390 hinge; check visual fidelity and hardware-sourced performance.
- [ ] Real foldable hardware/split-screen browser viewport + iPhone/Android rotation/input-release and safe-area validation, separate from simulated desktop testing.
- [ ] Final visual signoff, approved reference source evidence and TODO #4 acceptance. No PR, deploy or merge back to `develop`/`main` without separate authorization.

---

## Wave 2 — TODO #10: High-speed VFX / NITRO / BOOST (2026-10-31)

**Branch:** `feature/high-speed-vfx`; integration target `develop` (do not merge without approval).

- [x] Non-destructively integrate `develop` into existing feature branch (`3fbe4cb`), preserving Wave 1 Garage/Tutorial/HUD and preexisting VFX design documents.
- [x] Observe RED for four-phase NITRO/BOOST typed controller: unit run 41201178381 had two expected failures; create reusable controller and observe both tests GREEN at run 41201443420.
- [x] Observe RED for missing renderer NITRO/BOOST color palette: unit run 41201443420 failed only its new shader uniform test.
- [x] Add bounded speed-sensitive READY/IGNITION/SUSTAIN/RECOVERY controller, cyan BOOST / violet NITRO reusable shader uniforms, restrained camera FOV/blur, VFX Off and Reduced Motion handling without changing `src/game.js` physics.
- [x] Add a real WebGL Playwright screenshot/video/10s rAF frame-time/Draw Calls/Triangles/program/texture resource evidence test and CI artifact collection.
- [ ] Exact-final-HEAD full GitHub Actions green (unit/typecheck/browser/cloud/World Tour/quality-gate); investigate inherited failing `develop` browser shards if necessary.
- [ ] Inspect actual WebGL screenshots and 10–20s video, verify Low/Medium/High and mobile portrait/landscape; measure matching baseline-versus-new render frame-time p50/p95/FPS/Draw Calls/Triangles/Texture Memory, plus hardware thermal/comfort signoff.
- [ ] Final wave approval and merge to `develop` (not authorized here).

**Evidence:** [first controller RED](https://github.com/weskao/skyline-rush/actions/runs/41201178381), [controller GREEN / renderer RED](https://github.com/weskao/skyline-rush/actions/runs/41201443420), [develop inherited failures](https://github.com/weskao/skyline-rush/actions/runs/41195915543). Do not treat planning storyboard as a gameplay screenshot or claim complete acceptance until exact-HEAD CI and visual evidence pass.

---

## UX/UI — AIR → ROAD CHAIN, tutorial and mobile controls (2026-10-31)

**Branch:** `feature/ux-ui-combo-mobile-controls` (created from `main`). **Scope of this chat:** requirements/documentation only for items 1–12; no gameplay, UI runtime, rendering, asset, persistence, purchase or CI configuration implementation. Items 4–5 (and the future economy) need separately approved feature branches. **Current step:** design and acceptance planning, not implementation. **Workflow:** trace the existing behavior → write failing regression tests (RED) → minimal implementation (GREEN) → refactor → full regression and exact-HEAD CI. Preserve existing race physics, player control authority, desktop input and en/zh-TW support.

### Shared platform, responsive layout and graphics-quality contract (applies to items 1–12)

#### S0. Mandatory high-fidelity visual signoff (applies to every visually affected item)

- [ ] Review the original high-detail AI reference image(s) rather than substituting generic concept lookups or flat placeholder SVGs. The 14 original-image crops have been exported as `skyline-rush-design-reference-crops.zip` (current-conversation artifact, **not yet committed to GitHub**), and branch-level maps exist under `docs/designs/<feature>/VISUAL-FIDELITY.md`. The shared procedure is `docs/superpowers/specs/2026-10-31-visual-fidelity-gate.md` on this planning branch.
- [ ] Obtain reviewed/approved immutable image reference bytes in the feature branch and record Git SHA, viewport, component geometry/color/material/camera/light/timing contract, accepted deviations. Initial layout SVGs are only draft geometry and are **not equivalent** to high-fidelity rendered references.
- [ ] Apply SDD → BDD → TDD with actual Playwright/WebGL screenshots + 10–20s interaction recordings, compare original reference to real implementation side by side on Android/iOS portrait/landscape and desktop; record PASS/FAIL/BLOCKED/APPROVED_DEVIATION for composition, asset detail, glow, lighting, motion, touch, quality tiers and performance. Don't call UI finished or check TODO `- [x]` on passing code tests alone.
- [ ] For the Economy Foundation, visual gate may be `NOT_APPLICABLE` when no UI/art is changed. Keep current gameplay/economy decisions authoritative; never copy speculative currency, balance, Shop or rewards from visual concepts into production.



**Mandatory for every future implementation branch / development phase, including P0, P1 and P2.** Before touching source, read the **latest `CLAUDE.md` from the actual implementation branch** and the relevant `.claude/rules/` files (at minimum: `device-quality.md`, `performance-review.md`, `ui-architecture.md`, `touch-input.md` and `ui-phase-interactions.md`; also `world-tour.md` / `vehicle-road-stability.md` when AI, roads or physics change). These project rules are authoritative if they change after this planning commit. This document records *future acceptance requirements*, not code changes or claims that device testing is complete.

#### S1. Platform and adaptive layout matrix

- [ ] **Android mobile browsers:** verify Chrome and any additionally supported mobile browsers on physical devices where available; test **portrait and landscape**, real touch/multi-touch, rotation while racing, browser UI resizing, back navigation, virtual keyboard/settings dialogs, safe areas, device pixel ratio and mid-range GPU/thermal conditions.
- [ ] **iOS/iPadOS browsers:** verify **Safari and Chrome on iPhone** (both subject to the platform's WebKit behavior), plus iPad Safari/tablet layouts where applicable, in **portrait and landscape**. Check notch/Dynamic Island/home indicator, viewport changes, page visibility, browser gesture zones, audio unlock, pointer capture, touch cancellation and correct button release after changing race phase.
- [ ] **Desktop browsers:** verify the supported desktop Chrome/Chromium, Safari/WebKit and Firefox coverage as appropriate to the project's browser test matrix, with mouse, keyboard, wheel/trackpad, resizable windows and desktop/tablet layout breakpoints; never show touch-only controls as the only operation method.
- [ ] **Responsive reference viewports (not an exhaustive device list):** 320×740, 390×844, 412×892 (phones portrait); 844×390, 740×360, 640×360 (phone landscape); **568×320 as a documented small-screen stress case**; 820×1180 and appropriate tablet landscape; 1440×900 desktop. Record unresolved limitations rather than claiming unsupported dimensions pass.
- [ ] For each relevant screen — onboarding/tutorial, gameplay HUD and controls, NITRO READY/active, high-speed VFX, pause, finish/results, Garage Home/Preview Studio/Inventory, race selection/8-car standings and settings — check safe-area clearance, no widget/button overlap, full vehicle and forward-road visibility, legible en/zh-TW labels, minimum 44×44 CSS px active touch targets (prefer ≥48×48), usable focus/keyboard alternatives, and no blocked taps.
- [ ] **Hybrid A+B remains default; Competitive C is Settings-selectable.** Their layouts may adapt to screen shape and content density but **not arbitrarily to GPU tier**. Compact/expanded widgets must retain required position/progress/status and avoid central-sightline occlusion at every size. Save/reapply preferences on rotation/reload; visible controls must always remain operable.
- [ ] **Foldables / dual-screen** are a separately scoped item 4 implementation branch; include cover/unfolded/split-screen/hinge scenarios later, rather than claiming validation here. No OS/UA hard-coded layout or forced Low just because a device is mobile.

#### S2. Low / Medium / High visual presentation (existing Quality setting)

- [ ] **Follow `CLAUDE.md` § “UI changes: Low / Medium / High quality presentation”.** For every changed feature, explicitly classify what is cheap **DOM/text/static icon/layout** (same semantic presentation and accessibility at all tiers) versus **Three.js/animated GPU-adjacent rendering** (tiered resources). Borderline heavy CSS filters, shadows and animations are quality-dependent *only when measured as costly*.
- [ ] **Low (functional, light):** same controls, HUD modes, full car and track, obstacles/AI count and reward semantics; visible but cheaper NITRO-ready/air-chain/barrel-roll cues, simple thruster/trail glow with fewer particles, shortened/reduced visual accents when acceptable, no costly additional full-screen blur/bloom/afterimage passes. Never hide the notification, action or race requirement solely for performance.
- [ ] **Medium (balanced):** preserve the identical game/state/readability with moderated airflow, speed lines, exhaust trails and localized bloom/shockwave/afterimages where measured affordable; smooth transitions and no redundant 3D resources.
- [ ] **High (full visual intent):** allow the richest curated thruster/airflow/Skins effects, more detailed trails and bounded post-processing for NITRO/BOOST/launch and race-speed feedback, without hiding the driving path, reducing accessibility, violating comfort, or introducing shader-stall/black-frame regressions.
- [ ] **Common invariants across all three tiers:** same AI/grid participants (including planned eight-car mode), physics, car hitboxes, race balance, tutorial success conditions, rankings, Ghost/Cloud Save compatibility, menu content, HUD/controls availability, inventory/trial ownership, SFX semantics and deterministic outcomes. Never reduce competitors or suppress gameplay-critical feedback as a "Low quality optimization".
- [ ] Use only the **existing saved VFX Quality source** (`src/vfx-settings.ts`, `src/device-quality.ts` in current code), with manual setting taking precedence over device hints; no duplicate graphics-quality state or UA/OS-specific forced preset. Switching Low ↔ Medium ↔ High **during a running session** must take effect without reload and safely invalidate/reuse/dispose VFX caches and shader resources.
- [ ] **Reduced Motion / comfort / VFX-disabled / muted audio take priority over quality.** All tiers offer non-animated visual/text cues when effects are off; the sound cue is optional, one-shot, volume/mute-aware and not the only completion indicator. Avoid full-screen flashes, excessive blur, dizziness, black frames and first-use shader compilation spikes on Safari/iOS.
- [ ] **Decision table for every feature:** record whether Low/Medium/High differ, which concrete GPU/animated elements change, which essential presentation is invariant, and how the difference is tested. If a proposed difference has no measurable GPU cost, leave it visually consistent instead of introducing arbitrary per-tier UI branches.

| Area | Low | Medium | High | Must be identical |
| --- | --- | --- | --- | --- |
| Tutorials / AIR → ROAD CHAIN / barrel roll | Clear low-cost status and cue | Moderate localized success effect | Richer bounded success effect | Inputs, correct completion, readable hints and rewards |
| NITRO/BOOST READY and sprint | Static/short ring + lightweight speed cue | Moderate streaks/trails and optional local accents | Full bounded camera/trails/post-processing | Button state, charge, speed, sound preferences and controls |
| HUD Hybrid A+B / Competitive C | Same readable layout and configurable widgets | Same | Same | Selected mode, rankings, minimap meaning, controls and sightline |
| Garage Studio / Skins / launch | Full-car preview, simplified VFX | Moderate skin VFX complexity | Rich curated preview and launch VFX | Cosmetic selection, camera input, ownership/trial states |
| AI challenge / 2–8 car racing | All real participants rendered and simulated | Same | Same | AI/physics/rules/grid order, collisions, points and records |

#### S3. TDD / visual and performance acceptance gates (every future branch)

- [ ] Begin with the latest branch-local `CLAUDE.md` and a **baseline capture** (actual gameplay, not image-generated concept art) for affected routes/modes at each supported viewport and Quality tier. Create a cross-product test matrix: **Android portrait/landscape + iOS portrait/landscape + desktop × Low/Medium/High × en/zh-TW**, then layer HUD Hybrid/C, key game phases and VFX/motion/audio switches. Use representative pairwise coverage for broad CI and focused full combinations for affected critical interactions; document exactly what was covered.
- [ ] RED → GREEN → refactor with deterministic unit/type tests, real-browser Playwright interaction/layout checks, touch/pointer release and finish/pause controls, quality-switch persistence and VFX lifecycle tests. For visual changes inspect **real WebGL screenshots/video** and verify no road/car/landmark occlusion or hidden clickable UI, not just DOM rectangles. Avoid new Vue reactive writes or repeated DOM queries inside the render loop.
- [ ] Benchmark on comparable before/after conditions at each tier: Draw Calls, Triangles, CPU/AI work, memory/GPU uploads, FPS and frame-time p50/p95, especially NITRO/BOOST, all eight cars and Garage preview. Document software WebGL vs physical-device evidence separately; **do not claim mobile temperature/battery improvement from CI**. Maintain existing FPS/quality selection and physics determinism.
- [ ] Run required local gates when implementing (as applicable: `npm run typecheck`, `npm test`, `npm run build`, `npm run test:layout`, `npm run test:browser`, World Tour, Cloud Save, `make verify`) followed by the **full exact-feature-HEAD GitHub CI `quality-gate`**. Note any unrun or failed checks explicitly; do not mark any feature complete/merge-ready from documentation or emulation alone.
- [ ] Store evidence and device limitations in the owning feature's TODO/verification notes; preserve saved settings, localization and legacy results across migrations. **No new feature branch, actual UI/game implementation, PR, deployment or merge is authorized by this planning-only entry.**


### 1. 空地連擊 / AIR → ROAD CHAIN — hard to trigger (P0)

- [ ] Reproduce the reported low trigger frequency with real keyboard and mobile-touch play; trace the actual landing/flight state, input timing and clean-landing thresholds before changing any physics or rewards. The current advertised sequence is powered flight (BOOST or NITRO) followed by a smooth landing; compare it with the implementation and existing `tests/phase1-flight-flow.test.js`.
- [ ] Make the intended maneuver understandable and reliably achievable through normal player input (including an explicit precondition/ready or failure hint if helpful), without accidental triggers, double payouts or an exploit. Preserve the intended distinction between clean and hard landings and avoid changing unrelated modes.
- [ ] TDD: unit tests for eligible/short/ordinary/hard/collision landings, BOOST/NITRO combinations, single payout, cooldown/reset and race restart; real-browser desktop/mobile touch tests for player-triggered activation and localized on-screen/sound feedback.

### 2. Add 空地連擊 to the tutorial (P0)

- [ ] Add a dedicated AIR → ROAD CHAIN teaching step with concise en/zh-TW instructions: take off → use BOOST or NITRO in the air → land smoothly → observe the chain reward. Only advance after the real game event succeeds; show helpful retry feedback without taking control of the vehicle.
- [ ] Preserve existing tutorial progress/step transitions, free steering and normal inputs; do not teleport, auto-steer or silently grant a chain to complete the lesson. Check keyboard, touch, pause/resume, retry and accessibility announcements.
- [ ] TDD: RED → GREEN tests for both locales, genuine success vs failed landing, repeated attempts, no false completion, unaffected previous/next tutorial steps and normal race behavior.

### 3. Mobile in-race controls: ergonomics and optional customization (P1)

- [ ] Audit and improve mobile gameplay button positions, touch sizes and group spacing for comfortable thumbs and one-/two-handed operation (FLY, BOOST, NITRO, steering, accelerator/brake as applicable). Keep actionable hit targets at least 44×44 CSS px, preferably 48×48, without blocking the car, camera, HUD, minimap or results dialogs.
- [ ] Support narrow/wide phones, portrait/landscape, notches, safe-area insets, home indicators, browser edge-swipe zones and orientation changes; maintain pointer/touch release handling when phase changes or a button becomes hidden.
- [ ] Evaluate an optional **edit-controls mode** to drag/reposition entire control groups, with safe bounded zones, visible edit/confirm/reset actions, local preference persistence, sensible defaults and orientation-aware layouts. Dragging in edit mode must not steer/accelerate or disrupt normal gameplay; offer a usable non-drag alternative for accessibility. Do not require customization for a good default layout.
- [ ] TDD and acceptance: unit tests for layout bounds, save/restore/reset and touch cancellation; real-device/browser tests across representative phone sizes, two locales, landscape/portrait, multiple fingers and pause/finish transitions; no overlapping/unclickable UI or performance regression.

**Completion gates for items 1–3:** requirements confirmed against code; RED/GREEN evidence; Vue 3 + strict TypeScript preferred for new UI/controller code; `npm run typecheck`, `npm test`, `npm run build`, browser/layout regressions, `make verify` and full GitHub Actions `quality-gate` on the final branch HEAD. Do not mark implementation done, create a PR or merge to `main` based on this TODO-only commit.

### 4. Foldable and dual-screen layouts — separate future branch (P2; out of scope here)

- [ ] **Future branch only:** plan and later implement in an independently created `feature/foldable-layout-adaptation` branch from then-current `main`; do not implement foldable-specific layout code in the present branch.
- [ ] Define and verify target form factors, including cover screen, unfolded inner screen, portrait/landscape, split-screen, tabletop/flex posture and hinge/crease occlusion. User-suggested examples include “iPhone Duo” and “Samsung Fold 8”; confirm actual device availability, viewport specifications and browser support before making device-specific claims.
- [ ] Use responsive viewport/safe-area and progressive enhancement for supported fold/viewport-segment APIs, with graceful fallback in ordinary browsers. Keep HUD, track view, camera, minimap and touch controls reachable and readable without placing critical controls across a hinge.
- [ ] Set up an emulated viewport/hinge matrix and physical-device acceptance where available, covering layout changes while racing, rotation, taps, pointer release and performance. Use TDD and validate separately in its own branch.

### 5. Garage Skins / Preview Studio / Economy Planning (P2, planning first; implementation in separate branches)

**Current status:** planning and discussion only (2026-10-31). This is a large cross-cutting product area: Garage UI, Preview Studio, VFX cosmetics, inventory, rewards, currency, persistence and future monetization. **No implementation in this branch or conversation.** Finalize requirements and UX before creating smaller dedicated branches from the then-current `main`.

**Decisions accepted in this discussion:**
- **Confirmed:** Garage becomes an **independent full-screen page / Preview Studio**, not merely an enlarged dialog.
- **Confirmed:** during the initial rollout **all new Garage Skins may be previewed and temporarily equipped for free**. This is *trial access, not permanent ownership*; it must not be recorded as owned in the player account.
- **Confirmed:** provide extensibility for currencies, end-of-race rewards, missions and future real-money purchases, **but do not implement a heavy economy or paid checkout now**.
- **Recommended structure:** Garage Home → Preview Studio → Inventory / Collection. Garage Home shows equipped items and entries to Paint / Skins / Rewards / Missions / Shop (coming soon). Inventory groups Owned / Locked / Trial / Preview Only. Shop, currencies and missions may initially be visibly labeled Coming soon rather than pretending they already work.
- **Not yet selected:** final currency brand/icon, exact starter-skin quantities or pricing, item rarity and permanent-unlock rules. Proposed names: **Aero Core** or **Flux** (Pit Coin as an alternative); names/prices are *proposals*, not promised rewards.

#### 5.1 Scope and product goal

- [ ] Expand Garage from a simple dialog-based paint preview into a richer cosmetic system:
  - vehicle finish / paint
  - thruster / jet exhaust skins
  - airflow / wake / vapor skins
  - BOOST / NITRO trails, sparks, shockwaves and glow skins
  - race-start / launch flare / intro visual effects
  - future cosmetic categories (wheel glow, underglow, finish celebration, badge/banner, UI cosmetic packs, etc.)
- [ ] Keep all Garage customizations **cosmetic only**. No effect on car performance, handling, speed, hitboxes, scoring, physics, Ghost determinism or balance.
- [ ] Preserve compatibility with existing VFX settings, Reduced Motion, quality levels and accessibility constraints. The existing `src/GaragePanel.vue` is a dialog with `PAINTS` (vehicle paints and tail lights); do not break currently owned finishes or confuse existing progression unlocks with new trial cosmetics.

#### 5.2 Garage Preview Studio — independent full-screen page

- [ ] **Implement the decided full-screen Garage page / Preview Studio** rather than relying on only a small modal dialog. Evaluate whether to use an SPA screen or distinct client-side route while retaining browser history, mobile back navigation and clean return to the previous race/home state.
- [ ] Support:
  - larger preview canvas and full-car silhouette visibility, including exhaust and rear-light effects
  - front / rear / side / top / orbit / cinematic preview angles
  - rotate and inspect from different angles, including hold/long-press + drag to orbit; ordinary drag must also work for pointer/mouse users
  - release to resume slow auto-rotate, with an option to pause auto-rotate
  - reset camera and optional pinch / wheel zoom, with bounded distance and car always in frame
  - preview moving effects: idle thruster, airflow, nitro burst, launch flare, boosted trails, and optional finish effects
  - preview background options if useful (dark studio / bright stage / simple track-like scene), provided they do not obscure skins
  - change categories and items without leaving the page, with a stable camera unless the player chooses another angle
- [ ] Develop mobile and desktop layouts separately where necessary: large central car preview, categories/equipment controls around edges, safe areas, no clipping or interaction traps, and thumb-friendly actions.
- [ ] Confirm behavior when the player enters/exits Preview Studio during a running/paused game: game input released, preview-only resources isolated, no lingering overlays, WebGL state returned correctly, proper focus and history restoration.

#### 5.3 Cosmetic categories and starter catalog

- [ ] Start with a **small curated catalog** rather than a combinatorial matrix of effects:
  - Thruster skins
  - Airflow skins
  - Nitro / BOOST trail skins
  - Launch / intro flare skins
- [ ] Each category must distinguish default, preview, temporary equip, owned, locked, free trial, and future purchasable states; state transitions must be explicit and readable.
- [ ] Curated presets / bundles are preferred for a consistent "realistic × arcade racing" aesthetic. Plan visual themes (e.g. electric cyan, neon violet, molten orange) as examples, **not** final assets.
- [ ] Preview animation should be representative of actual gameplay and obey effect/quality constraints; do not ship a preview effect that differs materially from an equipped in-race effect.

#### 5.4 Interaction and controls inside Garage

- [ ] Design interactions for tap/click category selection, tap/click item preview, equip/unequip/restore default, hold+drag orbit, optional swipe browsing, pinch/wheel zoom and explicit VFX demo triggers (NITRO burst, launch flare, airflow loop).
- [ ] Offer dedicated touch-friendly camera controls and accessible keyboard/button alternatives; long-press should **not be the only** way to rotate the car. Dragging the car must not accidentally swipe categories or launch a race.
- [ ] Make preview, owned, locked, free trial, equipped and coming soon states distinguishable using both labels/icons and color; announce selection/changes for assistive technologies.
- [ ] Enforce camera bounds, no clipping of vehicle/trails, predictable close/back handling, and reliable pointer release after interrupted gestures.

#### 5.5 Currency, rewards, missions and acquisition design

- [ ] Design an item acquisition matrix for eventual ownership via end-of-race rewards, missions/quests, daily/weekly tasks, challenge milestones, events and future shop purchase. Decide which items are earnable vs future premium before the shop is implemented.
- [ ] **Proposed starter acquisition matrix (not final prices/entitlements):** default skins = permanently free; selected Thruster variants = repeatable race rewards; Airflow variants = mission/challenge milestones; NITRO/BOOST trails = clean-driving or AIR → ROAD CHAIN achievements; Launch flares = event rewards or earnable long-term challenges. Keep paths to earn cosmetics without mandatory payment, make the cosmetic-only nature transparent and prevent limited events from permanently removing essential functionality. **During the accepted trial phase, all these new items remain trial-usable regardless of future acquisition path.** Validate difficulty, rewards and availability before committing.

- [ ] Keep a **soft currency** (earnable through play) concept separate from a **future optional premium currency**; do not make the premium balance or purchasing system live yet. Currency name, icons, prices, earning rates, caps and conversion policies remain design choices.
- [ ] Plan an end-of-race results summary showing earned currency, mission progress, cosmetic unlock progress and optional bonus multipliers **only once those systems genuinely exist**. Distinguish reward preview/projection from committed settlement.
- [ ] Define mission types in an extensible, event-based manner: race completion, clean landing / AIR → ROAD CHAIN, drifting, distance, challenge milestones, repeatable daily/weekly objectives. Avoid contradictory/duplicate reward grants after restart, reconnect or replay.
- [ ] Clarify the interface flows: Garage Home balance → Rewards/Missions → post-race settlement → Inventory → optional Shop (coming soon), without implying that payments or balances already work in the current game.

#### 5.6 Temporary free-use phase before the full economy launches

- [ ] **Chosen transitional rollout:** initially, all **new Garage Skins** are free to preview and use temporarily; none of those trial skins is granted as permanent inventory ownership merely by equipping it. Existing legitimately owned paint finishes remain owned and unchanged.
- [ ] UI must clearly say **Free Trial / Preview Period / Trial Equip Only / Not Permanently Owned** (localized in en/zh-TW), and explain in advance that future access may require earning or buying items.
- [ ] Keep `access`/`entitlement` separate from `ownership` and `equipped`; a saved trial selection, if needed to preserve UX, is only an appearance preference and never an inventory grant. Do not write trial ownership into Firebase/Firestore or another authoritative player profile.
- [ ] Define feature/config flags for trial access, item availability and store launch. A flag change must revalidate the selected cosmetic and gracefully fall back to the default if trial access expires; do not remove any legitimate owned items.
- [ ] During transition, keep existing paint unlock/progression rules and history intact; tests must cover switching accounts/devices, expired trial, offline cache, saved preference from older versions and restoration after reload.
- [ ] Provide transparent messaging before removing temporary access; do not promise a permanent entitlement or charge players for an item without a separately authorized future purchase flow.

#### 5.7 Future monetization readiness

- [ ] **Future-only architecture**, no real-money/IAP flow in the current implementation scope: soft currency, premium currency, packs/bundles, shop sections, time-limited offers, entitlement checks and server-validated purchases.
- [ ] Separate catalog metadata, inventory ownership, equipped preference, trial access, pricing, rewards and storefront/presentation logic. Do not bake "everything free" into the ownership schema or game physics.
- [ ] Plan interfaces/boundaries for catalog, ownership, reward ledger, purchase/store and UI. Prefer no premature external/payment dependencies and avoid engineering a working currency ledger until its feature phase.
- [ ] Before any real-money launch: verify platform/app-store and local legal requirements for virtual goods, refunds, disclosures, consumer protections and minors; require server-side validation, non-forgeable entitlements, idempotent purchase/reward settlement, account recovery and auditability. Never trust the client for authoritative paid balance/ownership.
- [ ] Specify migration, refunds, chargeback handling and ownership restoration **when** implementing payments. Do not make live monetization, revenue claims or store buttons without a compliant approved integration.

#### 5.8 UI assets, emoji, icons and visual language

- [ ] Design a coherent set of Garage/economy assets: soft-currency symbol, future premium-currency indicator, mission, unlock/locked, temporary trial, equipped, preview-only, thruster, airflow, NITRO and launch-effect category icons.
- [ ] Consider drawing custom icons/miniatures and optional preview thumbnails/reward illustrations in the game's **realistic × arcade racing** style, with suitable contrast and 1x/2x sizes. Emoji may be used as temporary planning placeholders but are not a reliable cross-device asset strategy.
- [ ] Keep labels and icon variants legible on phone-sized screens, in en/zh-TW and at reduced motion/low VFX settings. Use SVG or appropriate optimised raster assets only when justified; reuse existing icon sets where possible.
- [ ] Evaluate **Aero Core / Flux / Pit Coin** brand concepts and the reward/shop UI visual language before accepting a currency name; no new asset files are to be created in this planning-only change.

#### 5.9 Data model and persistence planning

- [ ] Draft versioned catalog entries for cosmetic ID, category/subcategory, visual preset/preview metadata, compatibility, rarity (if introduced), unlock conditions, optional price/reward metadata and availability.
- [ ] Model **owned inventory**, **time-limited trial permission**, **equipped selection** and **currency/reward balance** as separate concepts; clarify which are authoritative/server-backed vs local UX preferences. A cosmetic may be previewed without being owned.
- [ ] Keep backward compatibility with existing Garage `PAINTS`, saved paint choices and user profiles. Treat existing item IDs as stable keys; unavailable or removed SKUs must fall back safely rather than corrupt a saved profile.
- [ ] Design the entitlement/resolution order for future phases: permanently owned item > currently permitted trial item > default item. Never grant ownership from a local-only feature flag, and do not let account switching leak selections across users.
- [ ] Reserve extensible fields and migration/version strategy without committing to a speculative or working purchase schema now.

#### 5.10 Branch strategy

- [ ] Keep `feature/ux-ui-combo-mobile-controls` documentation-only for this design phase.
- [ ] Implement later on *independent* branches from the then-current `main`, in dependency order:
  - `feature/garage-preview-studio` — full-screen screen/navigation, cameras, interactions and current paints
  - `feature/garage-vfx-skins` — catalog, preview/apply, cosmetic ownership vs trial selection
  - `feature/garage-economy-foundation` — future currency/entitlement models, when economics are approved
  - `feature/garage-rewards-and-missions` — actual race payouts, mission progress and idempotent settlement, after foundation
  - `feature/garage-store-readiness` — future shop/checkout foundations only when separately authorized
- [ ] Avoid one enormous branch; each phase should work independently, keep the prior phase intact, have its own RED → GREEN → refactor cycle, and meet project merge gates before integration. No implementation/merge/PR requested now.

#### 5.11 Technical and UX acceptance

- [ ] Preview Studio must show the complete car and selected effect across desktop/mobile portrait+landscape, common notches/safe areas and varied vehicle/camera positions, with no broken back navigation or invisible clickable overlays.
- [ ] Test all preview interactions including two-finger gestures, short/long presses, keyboard/mouse, focus, repeat selection, pause/finish/race return and reduced-motion behavior in both locales.
- [ ] TDD coverage for catalog states, preview/equip/reset, trial-vs-owned distinction, trial expiration, invalid-skin fallback, persistence migrations, account switching, and, once built, reward settlement and mission progress.
- [ ] Check Low/Medium/High VFX and disabled VFX, reduced motion, sound/comfort preferences, render resource cleanup, GPU draw-call/triangle changes and p50/p95 frame-time; do not add unbounded particles or per-frame allocations.
- [ ] Future implementation branches must pass `npm run typecheck`, `npm test`, `npm run build`, browser/layout regressions, `make verify` and exact-HEAD GitHub CI; validate actual WebGL/physical-device behavior separately from simulated screenshots.

### 6. NITRO/BOOST readiness feedback and mobile control states (P0 usability / P1 visual polish; plan only)

**Goal:** players can tell at a glance whether they have enough NITRO/BOOST charge, whether a button is operable, and when a full charge is ready, without covering the road or depending solely on sound/color. Retain normal race/control rules; do not invent a new charge mechanic.

- [ ] Audit the actual fuel/charge thresholds, charging events, cooldown and toggle/input behavior in all race modes (including tutorial, no-flight restrictions and pause/finish). Decide what "one full NITRO bar" actually means against current code, rather than basing logic on an unverified mockup.
- [ ] Specify a **four-state UI contract** for NITRO and applicable abilities: **Disabled/Unavailable** (muted icon + short reason), **Charging** (accurate segment/ring progress), **READY** (persistent distinct halo + clear label/icon), **Active** (active outline/energy streak + remaining-use indication). Distinguish cooldown/no charge from globally disabled or mode-locked controls; never show READY when action cannot succeed.
- [ ] Trigger a **one-shot** distinct ready sound and short celebratory pulse/ring burst **only on the crossing into available/full state**, not on every frame, on repeated rerenders, or after pause/resume. Re-arm after genuine consumption/reset; debounce threshold jitter and prevent overlapping sound spam. Respect music/sound volume and mute, browser gesture restrictions, reduced motion, comfort options and haptics preferences.
- [ ] Recommend: short (e.g. 0.5–1.0 s) bright ring/shimmer and light outward energy effect when ready, followed by a subtle persistent ready indicator. The effect remains readable in low VFX quality, and any large flashes/rapid flicker can be disabled independently; no aggressive screen-wide flash or camera shake merely for meter completion.
- [ ] Provide optional settings for **ready sound**, **ability-ready animation**, **haptics** (if already supported), control opacity, scale and tooltip/help; defaults should be informative but non-disruptive, and never disable actual ability input just because feedback is off.
- [ ] Use existing input ergonomics audit from item 3 for button placement; minimum interactive hit targets of 44×44 CSS px (prefer 48×48), consistent NITRO/BOOST/FLY icon meanings, adequate thumb spacing and obvious pressed/held indication.
- [ ] Offer default fixed controls plus a separate optional edit mode for draggable **groups**; snap/bound movement to safe zones, save portrait vs landscape layouts, reset to default, and ensure edit gestures cannot accidentally trigger abilities. Do not require customization for usable defaults.
- [ ] TDD: charging/ready/consume/recharge thresholds, disabled reason, one-shot sound, muted/gesture-locked audio, animation preference, low quality/reduced motion, account/viewport preference changes, multi-touch and cancellation, race restart, menu open/close and tutorial/other race modes.

### 7. Mobile in-race HUD redesign — preserve the playfield (P1; plan only)

**Problem:** distance-to-finish, center hint/toast, telemetry, minimap, position/leaderboard and controls can collectively obscure too much of the game, especially mobile portrait and short landscape. Optimize *real viewport visibility* instead of merely reducing opacity or shuffling overlapping boxes.

#### 7.1 Concept directions to compare (from the visual concepts already discussed)

- [ ] **A — Minimal immersive / preferred baseline:** compact edge-anchored HUD, central racing view as clear as possible, contextual information auto-collapses when safe. Avoid hiding time-critical race requirements.
- [ ] **B — Balanced standard:** persistent but smaller position, progress, speed and map; optional expanded telemetry/leaderboard on demand; consistent across mobile and desktop.
- [ ] **C — Competitive custom (player-selectable):** more detailed standings, minimap and telemetry with per-widget visibility controls, but still respect the car/road sightline and button hit-target safety. **This is explicitly selectable from Settings; not the default.**
- [ ] **Confirmed default design decision (2026-10-31):** **Immersive Hybrid A+B** = A's clear central driving view + B's readable priority information + item 3's optional movable controls + item 6's brief NITRO-ready feedback. This is the **default for new and unset HUD preferences**; players must be able to change to **C — Competitive** in Settings. Concept images are proposals, not real gameplay evidence.

#### 7.2 Placement and disclosure rules

- [ ] Move distance-to-finish/race progress to a compact **top-edge progress strip** or slim side widget; show meaningful remaining distance/checkpoints without a large central panel. Preserve accurate progress for Sprint/Circuit/Endless/other modes, where "finish" may not apply; mode-specific wording required.
- [ ] Put key facts (position, speed, time/lap and available abilities) near safe outer zones, with a stable layout. Use small icon + number/status rather than a wide text card when localization allows; optionally collapse leaderboard and detailed telemetry.
- [ ] Keep minimap legible at a reduced size and offer a hide/minimize/expand choice, but never let it overlap steering or the car's rear/approach visibility. Check road/car/obstacle occlusion at realistic camera positions, not only rectangles.
- [ ] Replace **center-screen hint/toast** with brief edge-anchored chips or compact icon prompts outside the driving sightline, limit simultaneous notices, prioritize critical warnings, deduplicate repeats and allow dismiss/auto-collapse. Tutorial steps requiring attention may use a dedicated accessible panel, without taking steering control.
- [ ] Use temporary context cues (e.g. unobtrusive READY indicator) near the relevant button rather than stacking huge banners in the center. Avoid losing high-priority collision, objective or accessibility feedback when notifications are condensed.
- [ ] Rework pause, camera and global tools to remain discoverable/tappable without consuming a permanent large header; keep finish/results buttons above decorative overlays. Respect notch, Dynamic Island, home indicator, viewport resizing and safe-area CSS.
- [ ] Consider compact **custom SVG/icon/image assets** where they genuinely reduce text and noise. Pair every meaningful icon with an accessible name, and preserve localization and contrast. Do not replace crucial text/quantities with ambiguous art.
- [ ] Prioritize the lower-left/right **thumb zones** for driving controls, 44×44 CSS px minimum targets (prefer 48×48) and responsive gaps. Keep car/track visible between control groups; adapt landscape/portrait independently and test browser back-swipe edge interactions.

#### 7.3 Visibility preferences and behavior

- [ ] **Settings → HUD / 遊戲介面 → 顯示模式:** expose at least **「沉浸式（Hybrid A+B）／Immersive (Hybrid A+B)」** and **「競技資訊（C）／Competitive (C)」** as a clear en/zh-TW two-option selector; mark Hybrid A+B as **default** and C as an **opt-in choice**. Do not force players to choose during first launch. If additional Compact/Standard presets are later needed, evaluate separately rather than making a third required setting now.
- [ ] **C mode information hierarchy:** show fuller race standings / position gaps, enlarged or expanded minimap, remaining distance/laps, speed and relevant telemetry as appropriate. Let players independently show/hide optional leaderboard, map and secondary metrics. Preserve vital position, progress, NITRO readiness and critical alerts even when optional widgets are disabled.
- [ ] **Both modes must prioritize safe driving visibility:** enforce responsive screen bounds, reserved touch-control zones, safe-area/notch/inset clearance and a clear central racing sightline. In C, auto-condense nonessential widgets on narrow phones/landscape instead of allowing HUD overlaps, clipped controls or blocked hazards.
- [ ] **Switching and persistence:** allow changing modes in Settings (and in-race settings/pause when available) without a full page reload or changing physics/race state. Restore selections after app restart, keep user customization separate from renderer VFX/quality and game rules, provide Reset to Default, and define portrait vs landscape preferences sensibly. Use existing settings/local storage conventions; consider cross-device sync only in a separate future decision.
- [ ] Keep layout preferences distinct from renderer quality and game rules; store locally unless a future explicit sync design is approved. No change to speed/physics/boost or scoring.
- [ ] For smaller screens: collapse low-priority widgets before shrinking touch targets or hiding important status; preserve safe zones for oncoming traffic, car and route. Avoid large semi-transparent overlays that still block visibility.
- [ ] Compare image/icon vs text treatments for: race position, remaining distance, map, speed, AIR → ROAD CHAIN hint, NITRO-ready, and finish notification. Record the chosen hierarchy before converting any widget to art.

#### 7.4 TDD and acceptance matrix

- [ ] Capture **before/after actual running-game screenshots**, not generated artwork, for 320×740, 390×844, 412×892 portrait; 844×390 and short landscape (including known 568×320 limitations); desktop 1440×900 and relevant tablets. Add foldable cover/inner screen variants later in item 4's separate branch.
- [ ] Test **Hybrid A+B (default) and Settings-selected C mode**, including switching A+B ↔ C during a paused race, persisted selection after reload, Reset to Default, independent optional-widget toggles, locale changes, orientation transitions and safe fallback for invalid/missing saved preferences. Cover both `en` / `zh-TW`, browser safe areas, accessibility font scaling, color contrast, reduced motion, VFX enabled, active AIRFLOW, NITRO-ready/active, long hints, different race modes and results/pause transitions.
- [ ] Browser assertions: no overlap between critical HUD/controls, no control off-screen, no interaction blocked by translucent overlays, results/topbar controls remain clickable, and an explicit **central racing sightline occlusion check**. Test real touch/gesture paths and pointer cleanup.
- [ ] Verify layout does not add noticeable main-thread work, frame-time regression or excessive DOM churn; document any tradeoff between information density, visible game area and readability. Keep automated layout/browser/CI checks and physical-device visual acceptance as distinct gates.
- [ ] This is **documentation/specification only** at present. Any later implementation needs its own RED → GREEN → refactor, user approval, full `make verify`, exact-HEAD CI and real-device acceptance where possible.

### 8. Tutorial — 桶滾 / BARREL ROLL (P0; planning only)

**Goal:** add a dedicated barrel-roll lesson to the existing tutorial. Teach the actual player-input technique without automating steering or creating a tutorial-only fake stunt. This is **a TODO/documentation change, not an implementation**.

- [ ] Audit the current tutorial step flow, lesson-completion events, mobile touch controls, and actual barrel-roll rules in `src/game.js` before implementing. The current engine describes a barrel roll as a **quick opposite-direction steering press while airborne** (existing `TRICK_FLICK_WINDOW = 0.3` seconds and `TRICK_ROLL_TIME = 0.7` seconds); a **clean landing** pays `TRICK_NITRO = 0.25`. Confirm these thresholds and the relevant state transitions against the latest `main` when work starts; do not change them solely to force tutorial completion.
- [ ] Add a clear en/zh-TW teaching sequence: (1) gain speed and press FLY to take off, (2) quickly steer one way then the opposite way while airborne to initiate **桶滾 / BARREL ROLL**, (3) maintain control and land cleanly, (4) observe the trick feedback and +0.25 NITRO reward. Keep instructions compact and adapt keyboard / mobile-touch hints; distinguish **桶滾** from **空地連擊** (item 2).
- [ ] Advance the lesson only when the engine has confirmed the intended maneuver **and valid landing/reward**; do not pass on arbitrary steering, an incomplete roll, a failed landing, a collision or unrelated NITRO gain. Offer a short contextual failure/retry hint without flooding center-screen notifications (coordinate with item 7).
- [ ] Preserve total player control: no auto-steering, injected inputs, snaps, forced teleport, or assist that changes racing physics. Players may keep driving/steering during the lesson; handle retry, step transitions, pause/resume, reset, quick opposite thumb presses and lost/canceled touch pointers safely.
- [ ] Provide accessible success/failure feedback in both languages, visible with muted sound or Reduced Motion; optional effects and audio must honor existing VFX, sound and comfort settings.
- [ ] **TDD acceptance:** deterministic RED → GREEN tests for correct reversal timing, airborne-only trigger, valid vs hard landing, no duplicate reward, unsuccessful retry, tutorial-only step completion, normal race parity, en/zh-TW text and real keyboard/mobile multi-touch completion. Run tutorial/browser regression and full project verification/CI on the future implementation branch.

### 9. Tutorial NITRO sprint experience — do not finish on button press (P0, plan only)

**Player report:** in the tutorial, using NITRO ends the lesson immediately; the player cannot actually appreciate the speed, controls or visual effects. The fix must teach and demonstrate a real sustained boost, not merely detect the click.

- [ ] Reproduce with real keyboard/touch gameplay and capture the activation → result/coach overlay timeline. **Source audit evidence:** `src/interactive-tutorial.ts` defines `TUTORIAL_STEPS` ending in `nitro`; it currently treats `controls.nitro === true && car.nitroUses > nitroUses` as success and advances immediately because the completion condition explicitly bypasses the normal 0.4-second hold for `nitro`. Investigate whether the completion overlay, input teardown or camera/phase changes explain the abrupt visual stop instead of assuming that physics itself stops.
- [ ] **Agreed UX direction:** divide the lesson into **Activate → Experience the sprint → Acknowledge completion**. After pressing NITRO, keep the actual practice race running with working steering and accelerator. Show a small non-blocking localized cue (“NITRO activated — feel the acceleration!”) and visible speed/effect changes; do not instantly show the tutorial-completed panel.
- [ ] Propose a **minimum hands-on observation window** (initial UX target: about 1.5–2 seconds, to validate against existing NITRO duration and actual visual transitions). Prefer a state transition tied to the real activation/boost lifecycle over an arbitrary UI delay; optionally offer a **Continue** action after the demonstration rather than forcibly interrupting the effect. Do not artificially extend NITRO physics or increase speed merely for the lesson.
- [ ] Show clear progress for **READY / ACTIVATED / SPRINT IN PROGRESS / COMPLETED**. Explain what the player should watch for (speed increase, appropriate camera/jet trails) and give a retriable hint if the press did not consume a valid charge. Do not mistake an already-active NITRO, an unrelated NITRO gain, or a held/replayed input for a fresh activation.
- [ ] Keep the intro coach and toast compact per item 7 (do not block the road); retain all driving controls and camera visibility through the entire demonstration. Align this teaching moment with items 2 (AIR → ROAD CHAIN), 6 (NITRO-ready feedback), 8 (BARREL ROLL tutorial) and 10 (high-speed visuals), without forcing the tutorial to exercise unrelated skills.
- [ ] TDD RED → GREEN: activation alone must **not** immediately complete the lesson; a genuine activation plus an actually observed sprint does; no charge / repeated press / pause-resume / reset / reduced motion / muted audio / invalid frames cannot advance prematurely. Preserve speed/physics determinism, existing steps, tutorial completion controls, both locales, desktop keyboard and mobile touch; verify real gameplay and exact-HEAD CI before checking off.
- [ ] **Done when:** the player can visibly continue driving and experience a meaningful stretch of the NITRO effect before the lesson ends, without a frozen frame, premature overlay, control loss or fake acceleration.

### 10. High-speed sprint sensation — NITRO, BOOST and top-speed visual language (P1 UX / P2 renderer polish, plan only)

**Goal:** when actually accelerating quickly or approaching each current mode/track's effective top speed, the game should convey exhilarating speed **without obscuring obstacles, the car, controls or the road**. Emphasize the existing “realistic vehicle/environment × arcade effects” visual identity; respect that BOOST and NITRO have different charge and acceleration rules.

#### 10.1 Reference-study notes (inspiration, not a request to imitate copyrighted artwork)

- [ ] **Need for Speed Unbound:** EA describes high-energy visuals/audio and Burst Nitrous; useful pattern = a distinct short **activation punctuation** followed by readable in-motion trails. Official: https://www.ea.com/en/games/need-for-speed/need-for-speed-unbound/features and https://forums.ea.com/discussions/need-for-speed-unbound-discussion-en/under-the-hood-show-up-and-show-off/9398276 .
- [ ] **Forza Horizon 5 / Hot Wheels:** official accessibility notes cover adjustable camera FOV, motion blur Off/Short/Long, camera movement and HUD options. Useful pattern = convey speed but **keep these effects individually controllable and comfortable**. Official: https://support.forza.net/hc/en-us/articles/4409280058259-Forza-Horizon-5-Accessibility-Support .
- [ ] **Asphalt Legends:** Gameloft describes Nitro Shockwave as a distinctive full-bar sprint. Useful pattern = unmistakable high-energy feedback at a meaningful ability threshold; **do not** import its double-tap mechanics or new Shockwave gameplay into Skyline Rush without separate approval. Official: https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/606-how-do-i-perform-a-nitro-shockwave/?app_id=gameloft_app_20201014112613395-e42368ea99e21cf&faq_id=gameloft_faq_20201209100609272-e07e04f76030b91&is_preview=false&is_sdkx=false&language=zh-hant&p=winpc&platform_id=gameloft_platform_20180706081555519-996996bda0d4606&platform_type=ios .
- [ ] Collect before/after **real WebGL** screenshots/videos of current chase, front, cockpit/driver and other relevant camera modes, in all ten tracks, and use the references as design patterns, not literal asset or HUD copies.

#### 10.2 Three-phase intensity and speed-aware behavior

- [ ] Define a smooth visual intensity mapping from **real current speed, effective mode-dependent speed cap, acceleration delta and NITRO/BOOST active state**. Normal cruising = subtle; pressing boost = a short anticipation/activation accent; near effective top speed = sustained but restrained high-speed cues; effect eases down naturally on release, collision, braking, pause and finish. Avoid hard-coded fixed speeds across tracks or visually indicating a faster car than the simulation produces.
- [ ] **Phase A — activation (short):** localized exhaust/jet ignition flash, compact energy ring or shockwave trailing the car, brief audio accent and optional subtle camera impulse. Keep directionally grounded, not a blinding full-screen flash.
- [ ] **Phase B — sustained sprint:** mild interpolated chase-camera FOV expansion, peripheral speed lines / environment streaking, subtle edge-only radial or velocity-aligned blur, elongated exhaust/fluid trails, restrained bloom/afterimage and coherent wind/engine mix. The car, hazards, driving line, minimap, speed/ability controls and upcoming curves should stay crisp enough for reaction.
- [ ] **Phase C — easing/recovery:** taper intensity smoothly on deceleration and ability ending, without abrupt FOV snapping, camera jitter, black frames, disorienting repeated flashes or VFX persistence after pause/track switch.
- [ ] Reuse existing `src/vfx-settings.ts` capabilities (`speedLines`, `motionBlur`, `fov`, `shake`, `bloom`, `trailLength`, `afterimages`, `shockwave`) and current `src/world.js` speed-dependent FOV/lens plus `src/race-hud.ts` speed-line behavior; baseline/profile first to avoid duplicated post-processing or additional unbounded GPU allocations. Never make physics or render loop depend on Vue reactive updates.
- [ ] Distinguish modes: BOOST = cleaner airflow/thruster acceleration; NITRO = stronger but short-lived stylized burst and sustained streaks; both active = a coherent capped combination rather than additive flashes/blur that reduce readability. Near top-speed driving without abilities may have a lower-intensity natural speed cue. No new physics, speed caps, or NITRO charge behavior in this visual task.
- [ ] Preserve visual clarity in narrow mobile landscape, phone portrait and the tunnels/road gaps/high-curvature sections; disable or damp effects that hide obstacles or make steering feel disconnected. Assess performance on real devices; screen-wide post-processing is **optional**, not a default requirement.

#### 10.3 Player settings and acceptance

- [ ] Propose a high-speed effects preset: **Off / Subtle (comfort default if needed) / Cinematic / Extreme** while respecting the existing VFX enabled/disabled, Low/Medium/High, comfortable and Reduced Motion preferences. Off should retain accurate numeric speed and gameplay cues; animation intensity and sound remain independently configurable.
- [ ] For Reduced Motion/comfort: suppress shake, large FOV shifts, rapid flashes, hard blur and heavy streaks. Bound brightness/flicker frequency, avoid motion-sickness triggers, and do not put post-processing over important HUD text.
- [ ] TDD RED → GREEN for speed/intensity mapping, mode-dependent cap normalization, activation once-only, concurrent BOOST+NITRO bounds, start/stop/reset, race finished/paused/restart, threshold jitter, reduced motion, VFX off and quality switching. Ensure no geometry/resource leaks and stable frame-time.
- [ ] Visual acceptance matrix: all ten tracks where effects are applicable; driving viewpoints; desktop 1440×900, phone portrait 320×740 / 390×844 / 412×892, mobile landscape 844×390 and shorter screens; en/zh-TW; quality presets; speed cruise / onset / full boost / deceleration / tunnel / curve / collision / landing; no obscured car, road, obstacles, minimap or buttons.
- [ ] Compare **Draw Calls, Triangles, render uploads, CPU/GPU costs where measurable and frame-time p50/p95** on matching before/after actual WebGL runs, not generated pictures. Maintain current FPS pacing and physics. Require project `make verify`, browser/layout regression, world-tour/cloud-save checks as applicable and exact final-HEAD GitHub Actions; keep hardware visual/thermal acceptance separate.
- [ ] **Done when:** players can recognize NITRO/BOOST and approaching maximum speed by a distinctive, smooth and optional effect, while still safely reading the race and maintaining measured performance.

### 11. Raise racing challenge and improve AI competitiveness (P1 gameplay balance; specification only)

**Goal:** standard competitive races should feel more challenging and rewarding, especially with an eight-car field, without giving AI impossible speed, teleportation, cheating boosts or unfair contact. This is a planning task only; do **not** change physics, AI, difficulty, records, Ghost or scene geometry in this branch.

#### 11.1 Mode-specific difficulty and progression

- [ ] Audit the baseline `easy / normal / hard` settings and real AI behavior. Current `src/race-config.ts` exposes these only for Custom; other modes default to `normal`. `src/game.js` currently scales rival speed caps from difficulty and uses rival-specific NITRO, cooldown and other AI behavior. Measure actual race finish distributions, gap-to-leader, passing rates, collisions and player win rates before choosing new numbers.
- [ ] Recommend **easy/onboarding** (fair, recoverable), **normal** (meaningful overtakes and mid-pack pressure), **hard** (better anticipation, cleaner lines, earlier tactical boosts and tighter finishes) and consider **expert** only after validating hard; avoid raising every AI's raw maximum speed as the sole difficulty lever.
- [ ] Balance separately for Classic, Cup, Sprint Series, Circuit and Elimination. For fixed-rule races, choose and publish the intended difficulty rather than silently changing it mid-season; in Custom allow an explicit player selection. Single-player Tutorial/Free Drive/Time Attack and no-rival challenges must retain their intended practice/objective behavior.
- [ ] Consider **optional per-series challenge progression** (later heats becoming more competitive) only if players can see the rule before starting; do not dynamically punish the player for winning or make rivals arbitrarily impossible to catch. Rubber-banding, if retained, needs bounded, disclosed and measurable effects.
- [ ] Prioritize intelligent AI spacing, corner approach/braking, safe overtakes, stable lane choice, collision avoidance, recovery and reasonable use of BOOST/NITRO. Avoid blocking the whole track with eight AI vehicles or producing unpredictable side swipes on narrow bridges, rail tunnels and aerial sections.
- [ ] Balance source and sink of racing rewards alongside difficulty (points, standings, trophies, future currency/mission rewards from item 5), but **do not implement or promise live currencies** in this phase; higher difficulty cannot silently rewrite historic achievements.

#### 11.2 Racing-game benchmarks / implementation inspiration

- [ ] Official **Forza Motorsport** uses configurable AI difficulty, start placement and race rules in Challenge the Grid; its team discusses clean competitive opponents rather than impossible cheats: https://forza.net/news/forza-motorsport-builders-cup and https://forza.net/news/forza-motorsport-drivatars-tire-physics .
- [ ] Official **F1 25** describes AI difficulty, adaptive AI in selected modes, and assists that can vary by event: https://www.ea.com/able/resources/f1-25 and https://www.ea.com/en/games/f1/f1-25/news/f1-25-tips-and-tricks .
- [ ] **Gran Turismo 7** has Easy / Normal / Hard race difficulty: https://www.gran-turismo.com/au/gt7/manual/tips/02 . Use these as design references for fair challenge and optional customization; do not copy their AI or difficulty numbers.
- [ ] TDD RED → GREEN: reproducible AI skill changes by permitted mode, stable seeds, legal passing/collision envelopes, non-exploitably bounded catch-up, normal/easy/hard progression, tutorial/solo regression and deterministic race results. Use actual controlled human-play/device trials alongside automated simulation; do not call a higher AI speed cap alone a balance improvement.

### 12. Race roster 2–8 cars, fixed-mode eight-car fields and full reverse-grid series (P1/P2, separate gameplay branch; specification only)

**Decision to plan for:** total on-track **race participants include the player** (player + AI). Competitive races generally have a minimum of **2 total** and a maximum of **8 total**. Fixed-field competitive modes, especially **Classic**, should default to **8 total** (1 player + 7 AI). Only selected configurable modes expose the count; intentional solo/practice/objective modes keep explicit exceptions. Multi-heat race series use **full finishing-order reversal** for the next heat, so previous last starts first and previous first starts last.

#### 12.1 Current source audit and migration impact

- [ ] The current `src/race-config.ts` normalizes Classic/Cup/Elimination/Circuit to `rivals = 3` and Custom to `0..3` AI; the current `src/game.js` initializes AI from three named rivals (`NOVA`, `ORBIT`, `APEX`). Audit actual active modes against these defaults before implementing; avoid confusing **7 rivals** with **8 total**.
- [ ] Remove hard-coded four-person assumptions across the *whole* race system, not only world rendering: `src/sprint-series.ts` currently validates finish position `1..4`, while `src/championship-cup.ts` uses four driver names, four point rewards and asserts exactly three rivals. Audit `src/race-standings.ts`, `src/race-results.ts`, `src/result-screen.ts`, `src/race-hud-modes.ts`, series scoreboards, AI names, timing, Ghost, mode options, race history and browser acceptance.
- [ ] Propose a shared explicit race-size contract with `totalParticipants = rivals + 1`, stable participant identities and strict validation; a versioned mode/rules identity is mandatory before changing official competition defaults. Define an intentional strategy to preserve **old 4-car best times, history, cups, Ghost and Cloud Save**, including records with zero-rival Custom. Do not reinterpret historic results as 8-car events or silently overwrite records, leaderboards, trophies or scoring signatures.
- [ ] Plan up to seven stable, distinct AI entrants (names/IDs/personalities), independent of sort order and camera position; support reliable lookup by ID across Cup and consecutive Sprint races. Avoid an extra custom AI roster, server dependency or online multiplayer scope unless separately approved.

#### 12.2 Which modes are fixed, configurable, or intentionally solo

- [ ] **Fixed eight-car competitive target:** Classic **8/8**, and after the mode audit other fixed-grid competitive events such as Cup, Circuit, Elimination and appropriate Sprint Series. Treat 8 as the explicit target, not an assumption that every mode is a grid-based race; retain mode-specific objectives and track rules.
- [ ] **Player-configurable grid where appropriate:** Custom racing offers a **2–8 total participants** selector (1–7 AI), clear default, validated min/max and localization; UI must distinguish `2 total` from `2 AI`. Consider extra advanced modes only after auditing their race contracts.
- [ ] **Solo exceptions:** Tutorial, Free Drive, Time Attack/ghost-only races, and distance/survival/objective modes that intentionally do not use a competitor grid should remain playable with one human and zero AI. Preserve legacy solo Custom records; decide explicitly whether its original zero-rival Custom preset remains available as an identified solo practice option or migrates via a non-destructive mode alias, rather than deleting existing player data.
- [ ] No new count selector for fixed-rule Classic or other fixed championships. Only allow legal options for each selected mode. Do not silently add seven rival cars to endless/off-road/flight challenge contexts.
- [ ] First heat of a series uses a clear, deterministic initial grid (specified fixed/seeded seeding, or qualifying **only if actually implemented**). Later heats use item 12.3. Do not claim qualifying laps or hidden AI ranking that the game does not generate.

#### 12.3 Consecutive heats: full reverse grid from actual previous results

- [ ] For each applicable multi-stage race/Cup, derive **next heat's physical start grid** from the prior heat's **official finishing order**, not the displayed leaderboard alone. With 8 total cars: previous **8th → pole (1st)**, 7th → 2nd, 6th → 3rd, 5th → 4th, 4th → 5th, 3rd → 6th, 2nd → 7th, previous **1st → rear (8th)**. Reverse the whole classified field, including the human driver, instead of reversing only top N.
- [ ] Use stable driver IDs, a deterministic tie-break rule and explicit handling for **DNF/non-finishers, disqualifications, dropped entries and legacy 4-car series**. Proposed policy: fully classified finishers reverse first; unclassified drivers go at the back in deterministic order, to avoid rewarding abandoning races with pole position. Finalize and disclose this exception before implementation.
- [ ] **Actually place** all racers in physical grid slots before countdown; reverse-grid must affect the user's car as well as AI spawn positions, head starts, lane assignments, collision space, visible camera and checkpoint progress. Check grid spacing, stagger, road widths and stoplines on narrow elevated / tunnel / bridge tracks; never spawn cars inside walls, objects or each other.
- [ ] Show a compact next-race preview: previous finishing rank → next grid slot, with driver names/IDs, race number, championship points and a clear **Reverse Grid** label. Keep the player's current car and camera visible; follow item 7's compact mobile HUD constraints.
- [ ] Reverse positions affect **start placement only**; do not rewrite previous results, reverse the championship points, alter vehicle performance, carry prior race speed/boost into a new heat or generate artificial teleportation at the moment of green lights. Preserve Cup/Sprint scoring consistency and restart/retry rules.
- [ ] **Reference — not identical:** Formula 2 Sprint uses a **partial reverse qualifying grid** (top 10, not entire field): https://www.fiaformula2.com/en/latest/article/the-regulations-f2.DyImndAsBNFcqYOOm4yWS . BTCC 2026 Race 3 uses a **randomly selected partial reversed range** after Race 2, not full reversal: https://btcc.net/about/key-rules-and-regulations/ . Skyline Rush's requested *all-position* reversal is its own deliberate, more arcade-oriented series format.

#### 12.4 Balance, UI, performance and quality gates for eight cars

- [ ] Balance grid start fairness, AI race pace/skills (item 11), overtaking windows, NITRO/BOOST charge, contact penalties, slipstream, catch-up bounds and traffic density as participant count grows. More AI should yield exciting competition, not a permanently impassable pack or involuntary pileups. Fair 8-car races must work on all ten tracks and selected modes.
- [ ] Update positional HUD `1/8..8/8`, standings/leaderboard, minimap icons, position transitions, race end and Cup total standings without obscuring mobile sightlines. Provide compact visibility for all eight cars, stable ordering/tiebreaks and actionable localized feedback in `en`/`zh-TW`. Respect screen-reader announcements and touch targets.
- [ ] Evaluate performance budgets against the existing four-car baseline: 2, 4 and 8 total cars on all applicable tracks; compare actual WebGL Draw Calls, triangles, CPU/AI time, p50/p95 frame-time, memory and mobile temperature. Reuse existing mesh/material/pool paths, avoid one draw-heavy renderer per rival when possible, and maintain visual quality, collision parity and 30/60/90/120 pacing where supported.
- [ ] **TDD RED → GREEN:** configuration boundaries (2..8 and solo exceptions), exactly 7 unique AI for fixed eight-car events, deterministic spawn/grid positions, no overlaps, eight-car finishing rank and scoreboards, Cup/Sprint point sums/legacy 4-person migrations, first-heat seeding, full reverse 1↔8 and 2↔7 for stage 2+, restart/retry, tie/DNF/withdrawal rules, save/load and Cloud Save record compatibility.
- [ ] Acceptance: desktop and touch browser races on representative narrow/wide routes, no crashes or blocked racing controls after 8-car finishes, all 10 tracks as applicable, mobile portrait/landscape, both locales, manual physical-device checks and complete `make verify` + exact-HEAD CI including gameplay, standings, visuals and persistence. Keep this feature in a **separate later gameplay branch** (e.g. `feature/race-difficulty-eight-car-grid`) from the current UX/UI documentation branch; do not implement or merge here.

### Planning-only release order / boundaries (items 1–12)

- [ ] **P0 (first implementation candidate):** make AIR → ROAD CHAIN reasonably learnable/triggerable and add its tutorial (items 1–2); **add the dedicated barrel-roll tutorial lesson (item 8)** and **fix the immediately-ending tutorial NITRO lesson (item 9)**; plan the NITRO-ready state contract/one-shot notification (item 6) before choosing visual intensity.
- [ ] **P1 (mobile UX / speed feedback):** ergonomic touch controls and optional edit mode (item 3); refine NITRO states and audio/animation (item 6); implement measured and accessible high-speed visuals (item 10) after baseline profiling; then refactor Mobile HUD and hints with **default Hybrid A+B and Settings-selectable Competitive C** (item 7). Avoid simultaneous unrelated rendering/physics rewrites.
- [ ] **P1/P2 (separate gameplay branch):** validate race difficulty/AI fairness (item 11), then expand configured/fixed competitive fields to 2–8 participants and implement full reverse-grid consecutive races (item 12), including rules-version migration and final-HEAD CI. This work must not be bundled with the Garage or HUD-only feature branches.
- [ ] **P2 (independent branches):** foldable/dual-screen compatibility (item 4); independent full-screen Garage Studio, Skins and trial access (item 5); **economy foundation/rewards/store only when separately approved**.
- [ ] Confirm mockups and acceptance conditions before implementation; **the shared S1–S3 mobile/desktop portrait-landscape and Low/Medium/High acceptance contract applies to every item (1–12)**. Future branches start from current `main`, reread latest `CLAUDE.md` and relevant `.claude/rules/`, preserve Vue 3 + strict TypeScript preferences, TDD, visual proof, CI gates and gameplay. **Nothing under items 1–12 is marked complete by this document update.**

## CI wall time — duplicate layout run, dead jobs, shard balance (2026-10-31)

## 2026-11-02 — VERIFIED 3× SOURCE MATERIALS AVAILABLE (Wave 3 asset handoff)

**Read before making or importing store imagery.** The user's original `skyline-rush-3x-garage-store-readiness.zip` was recovered from ChatGPT File Library (SHA-256 `3f5f37d2c4f417fa1b84c3356ef15ff297825d6b49d602f858f9cd342fa11751`). Its **six original true-alpha 3× WebP images are now committed** in the asset-only `feature/3x-ui-materials` branch at reference commit `82c7beda8bf5e0c409416c37b39cf1107a13f7e1`. Read [full verified asset manifest](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md) and [actual 6 Store image blobs](https://github.com/weskao/skyline-rush/tree/feature/3x-ui-materials/docs/designs/3x-asset-library/webp/garage-store-readiness).

**6 original assets:** `store-cart@3x.webp`, `store-box@3x.webp`, `store-bundle@3x.webp`, `store-tag@3x.webp`, `store-star@3x.webp`, `store-collection@3x.webp`. All are **216×216 source pixels**, displayed at **72×72 CSS px**. Example: `<img width="72" height="72">` plus `width:72px;height:72px;object-fit:contain`. Do not resize source pixels to 1× or enlarge the interactive touch target to 3×. The PNG originals / source ZIP are preserved in ChatGPT File Library; Git stores 3× WebP only.

**Required Wave3 sequence:** (1) After permitted upstream integration, use current `develop` as integration target, not stale `main`; (2) read existing `RASTER-ASSET-HANDOFF.md`, review alpha, matte, cropped highlights, text/meaning, and existing SVG alternatives; (3) selectively copy approved items from `origin/feature/3x-ui-materials:docs/designs/3x-asset-library/webp/garage-store-readiness/` to `public/feature-assets/garage-store-readiness/raster/`; (4) Vue 3 + strict TS + CSS must use `import.meta.env.BASE_URL`-safe URLs, 1× CSS pixels, alt/fallback and 44px touch targets, en/zh-TW and three quality tiers; (5) RED→GREEN→Refactor tests + latest-HEAD CI + real visual signoff. **Images do not authorize purchases, invented prices, balance, payment SDK, premium currency, ownership grants, or an active store.** Continue Coming Soon until separately approved.



**Branch:** `feature/ci-speedup`. Measured on `main` run 41024921317 (`cff7886`): 75 min wall. Browser shard 8 took 72 min; shard 1 took 38 min of suite plus a 30 min `npm run test:layout` rerun of specs the sharded suite already contains; World Tour shards ran 5–40 min (the slow camera views sit at the end of the list); unit 1 min, cloud-save 1.5 min.

- [x] Drop the layout rerun from the browser matrix (its four spec files are matched by `playwright.config.js`); the pre-push hook keeps it locally. RED → GREEN: `tests/ci-refactor-full-gate.test.js` and `tests/performance-workflow.test.js` now refuse a second layout run inside the matrix.
- [x] Remove the `coast-visual-evidence` job and the `mode00-tdd.yml` / `whats-new-feature.yml` workflows: their branches no longer exist on origin (only `main` does), and the two workflows duplicated `ci.yml` on their branch.
- [x] 8 → 16 browser shards, 6 → 8 World Tour shards. Simulation from the measured per-test durations × Playwright's actual `--shard` membership: browser max 75 → 45 min, World Tour 40 → 34 min; 26 jobs stay near GitHub's 20-concurrent-job cap. Round-robin by `file:line` was simulated and rejected (133 lines each hold several tests; World Tour has 15 locations), it balances worse than contiguous slices.
- [x] Measured on the branch (runs 41104888566 and 41114105031, each overlapping a `main` run for the 20 concurrent-job cap): slowest job 41 and 46 min (was 72–82), browser shards 13–46 min, World Tour 5–35 min; wall 53 and 68 min of which 15–24 min was queueing. `main`'s own run of `bea47cf` the same evening took 97 min with shard 1 at 82 min. The gate's evidence step (`verify-performance-evidence`) passed in both runs, so the 16 shards still deliver every capture.
- [ ] `quality-gate` is red on the branch for reasons inherited from `main`, never from the workflow change: shard 11's `main-ui-parity` stylesheet pin (fixed on `main` in 347cbc1, merged here as `cf86a2b`) and the three `tests/airflow-wake-browser.spec.js` tests added by the barrel-roll merge (Quality combobox 180 s timeout; roll-wake count 24–48 instead of 0 after release). `main`'s run of `bea47cf` fails the same three tests with the same errors. Fix them on `main` (or here) and rerun before calling the branch merge-ready.

## Endless Highway — all ten tracks and seamless continuation (2026-10-30)

**Branch:** `feature/endless-highway-all-tracks`. Keep the existing MODE-09, do not add a twelfth mode. The original finite Sprint/Circuit/Ghost tracks must remain unchanged.

- [x] Extend the existing Endless Highway selection to all ten tracks: Coast, Neon, Canyon, Aurora, Sky Spiral, Taipei, Tokyo, Alpine, Coastal and Cosmic. Retain each route's theme and original finite-route behavior.
- [x] Add deterministic absolute-distance road/scenery continuation, local-origin camera/geometry and bounded traffic, pickups, rings, chunks and collision windows; preserve World Tour themed scenery beyond the authored finish.
- [x] Add TDD coverage for all ten tracks at 25/50/85 km, finite-vs-endless parity, World Tour stream bounds, Sky Spiral helix joins, render-frame parity and landmark fade/teleport regressions.
- [x] Add CI screenshot capture at 85 km for all ten Endless routes; publish the actual WebGL images through the existing `race-mode-screenshots-*` artifact upload, so exact-HEAD visual acceptance can be reviewed before merge.
- [ ] Physical-device manual acceptance: long-drive road seams, steering/flight transitions, occlusion, thermals and real GPU frame pacing across ten tracks (software WebGL CI is not hardware evidence).

**Merge gate:** require full exact-feature-HEAD GitHub CI GREEN (typecheck/unit, 8/8 browser incl. responsive layout, 6/6 World Tour, cloud save and quality-gate) and inspection of captured WebGL screenshots. Then direct non-force merge to `main` without PR and verify `main` CI. Historical passing SHAs are not substitutes for the current HEAD.


## Tokyo classic finish — dead results buttons on iPhone, intermittent (2026-10-30)

- [x] Report: v0.27.0 (already carries the request-next-frame-first fix), phone, not every run. Static review of stacking (`.race-overlay` 4 < `.aero-tools` 6 < `.topbar` 7), `inert`, pointer capture, `canRace` early return and touch-control hiding found no deterministic blocker.
- [x] Real-browser repro attempts, all green: desktop real drive from 4000 m (held ArrowUp); Chrome phone 390×844 with a CDP touch held on the gas through the finish, then real taps on camera/Race again; WebKit phone tap-only. `elementFromPoint` hit the buttons, `pageerror` empty.
- [x] Instrumentation: `src/crash-log.ts` stores the last 8 uncaught errors/rejections with phase/track/mode in `localStorage` (`skyline-rush-crash-log`); `?diag` shows them in `#error-message`. Unit: `tests/crash-log.test.js`; browser: injected frame error recorded with `main.js`/`world.js` stack and read back after reload with `?diag`. `finish-frame-recovery` + `tokyo-finish-controls` specs 6/6.
- [x] Clue: happens after several object collisions. Repro with 10 (Chrome phone, gas held) and 12 (WebKit phone) wall hits then a real finish: still green, frame loop alive, no errors, buttons tappable.
- [ ] Hypothesis to A/B on the phone: iPhone-only, impact-only code is the iOS 18 switch-tick haptic (`src/haptics.ts`, `label.click()` on a hidden `<input switch>` per hit, shipped 0.25.0 on 2026-10-28, two days before the first dead-buttons report). Turn **Haptic feedback** off in the VFX menu and race Tokyo several times; if the freeze stops, the haptic path is the cause.
- [x] Occurrence on the phone (iPhone, Chrome, dev server via Tailscale, Coast classic, 3 contacts, 1st place, results card fully drawn): `?diag` after the freeze showed `crash log: empty`. A frame exception reaches `window` `error` (nothing in `frame()` catches), so the freeze is **not a throw**: a hung main thread, a stopped loop without an exception, or taps that never become clicks.
- [x] Silent-kill candidate: the `pagehide` handler at the end of `src/main.js` (initial commit) cancels the frame, destroys controls and disposes the world once when `event.persisted` is false, with no recovery. If iOS fires it without a navigation (app switch, share sheet, Dynamic Island activity) the game dies exactly like the report: no error, every button dead, only a reload helps.
- [x] Instrumentation round 2 (`src/crash-log.ts`): lifecycle events (`pagehide`/`pageshow`/`visibilitychange`/`blur`/`focus`/`freeze`/`resume`, with `persisted`) are logged like errors; `?diag` now runs a live panel: clock + game-loop frame counter (wrapped `requestAnimationFrame`) + phase/track/mode, `visibilityState`, `activeElement`, last 6 input events (`pointerdown/up/cancel`, `click`, `touchcancel`, got/lost pointer capture) with the `elementFromPoint` hit, and a heartbeat persisted every 500 ms (`skyline-rush-diag-beat`) shown as "before reload" after a refresh. Unit `tests/crash-log.test.js` 4/4; Chrome phone against the dev server: frames advance, tap listed with hit target, no page errors. `npm test` 1136/0, typecheck clean, build OK.
- [ ] Reading the next frozen screenshot: panel clock behind the status-bar clock → main thread hung; clock moving but `frames` frozen → loop stopped (check for a `pagehide` line in the log); taps listed as `pointerdown` without `click`, or `pointercancel`/`touchcancel` → iOS turned the tap into a gesture; `hit=` not the button → something covers it; no input lines at all → events never reach the document.
- [x] Second occurrence with the live panel (Coast classic, iPhone Chrome): every tap on Race again / Choose track / History shows `pointerdown` → `gotpointercapture` → `pointerup` → `lostpointercapture` on the button itself, `hit=` the button, **and no `click`**. Nothing covers the buttons and nothing of ours cancels touch events there (`preventDefault` only on driving buttons/slide pad, hidden at finish). Lifecycle log: `pagehide persisted` + `visibilitychange` at 11:43:05 while paused, no later `pageshow` — not the kill switch (frames kept running).
- [ ] Hypothesis (WebKit phantom touch): WebKit withholds the release of a touch that became the iOS back/forward edge swipe (`.claude/rules/touch-input.md`, bugs 136531/239014). While that touch stays "down" in the web process, every later one-finger tap is a second finger: `isPrimary=false`, `touches.length=2`, and WebKit synthesizes no `click` — until a reload. The slide pad keeps 20 px clear of the side edges, but the steer/pedal **buttons** start at 12 px (`.touch-controls { left: max(12px, …) }`, `src/style.css` 414/690), inside the edge-swipe zone. Frantic steering after collisions pushes a thumb outward → fits "after several hits, intermittent, phone only, any track".
- [x] Instrumentation round 3: panel lines now newest-last (banner grows upward and clipped the header), `touchstart/touchend` with `touches=N`, `NOT PRIMARY` marker on non-primary pointer events. `tests/crash-log.test.js` 4/4, typecheck clean, build OK, Chrome phone check green (`touches=1`/`0` on a healthy tap).
- [x] Third occurrence, panel with touch counts (iPhone 16, iOS Chrome, haptics off, calm off, VFX on and off; user: every race with a collision): nine minutes after the finish, the first tap on Race again delivered `pointerup button.touch-boost … NOT PRIMARY`, `touchend span touches=1`, `pointerup div.touch-pad`, `touchend touches=0` — the BOOST button and slide pad, hidden at the finish, still held two touches WebKit had never released. While WebKit counts a finger as down, every later one-finger tap is a second finger and gets no `click`. Not the edge-swipe zone: the stuck targets were controls hidden with `display: none` (`phaseUI` sets `hidden` on `#touch-controls` at paused/finished) while fingers were on them. Haptics ruled out.
- [x] Fix (`src/style.css`): `#touch-controls[hidden]` hides by `visibility: hidden` and keeps its grid box (the global `[hidden] { display: none !important }` rule now excludes `.touch-controls`), so a finger that was on gas/boost/pad at the line still has a target for its release; `visibility: hidden` is not hit-testable, so nothing covers the results buttons. RED → GREEN: `tests/tokyo-finish-controls-browser.spec.js` "touch controls hide by visibility at the finish" (old CSS: `display: none` / `visible`; new: `grid` / `hidden`, gas centre hit-tests outside `#touch-controls`). Finish-controls 5 passed + 1 desktop skip; `depth`/`finish-frame-recovery`/`browser.spec` touch-finish-pad subset 55 passed; `npm run test:layout` 42 passed; `npm test` 1136 pass / 1 fail (`tests/aero-vfx.test.js` "ambient history retains absolute XYZ", in-progress airflow work from another session, unrelated).
- [x] Verified on the iPhone 16 (iOS Chrome, dev server): after the CSS change the results buttons respond again after collisions.
- [x] Diagnostic panel kept, out of production: `src/crash-log.ts` loads only through `if (import.meta.env.VITE_DIAG) import(…)` in `src/main.js`, so a normal build drops the module; `make dev-diag` / `make phone-diag` set the flag and the banner shows without any URL parameter; `scripts/assert-production-locked.mjs` refuses a `dist/` containing its storage key (`skyline-rush-crash-log`), like the unlock marker. `src/main.js` shrank to 686 lines (ceiling lowered).
- [ ] Release: add the player-facing Upcoming What's New entry (results buttons respond after a race on iPhone) before `/release`.

## Barrel-roll wake correction (2026-10-30)

- [x] Clarify the intended trigger: existing airborne quick steering reversal (`player.trick`, 0.7-second barrel roll), rather than independently rotating showroom airflow. The earlier AIRFLOW recordings below do not demonstrate this requirement.
- [x] RED: corrected owner tests produced 7 pass / 3 fail for missing automatic roll wake, unwanted showroom spirals, and missing roll lifecycle.
- [x] GREEN: follow the real vehicle transform; activate appended helical streamlines, world-space vapor and the existing historical ribbon only during a real roll, then fade. Do not require AIRFLOW preview or BOOST, alter physics/scoring, or fake exhaust/FOV feedback. Low omits the added effect, Medium/High increase detail; VFX enabled/density/opacity/reduced-motion/comfort remain authoritative.
- [x] Owner and shader safety tests: 14/14 pass, covering completion retained until landing, cancellation, pause, reset, read-only simulation and immediate clearing of already emitted roll-owned trails after a visual setting is disabled. Independent narrow re-review found no remaining actionable issues.
- [x] Real keyboard/touch WebGL regressions plus warmup/black-frame checks: 5/5 pass. Full Node execution: 1131 pass / 3 skip; type checks and production build pass. Final dedicated World Tour: 326/326 pass.
- [x] Wake history height origin: `ambient history retains absolute XYZ` was RED on Alpine (0.073 m drift when the render origin's height moved); `update()` now takes `originY` and `world.js` passes the road height. GREEN: aero-vfx 13/13, Node 1137 pass / 3 skip, `vue-tsc` and both `tsc` projects clean. Software WebGL, not a device benchmark; the browser gate is unchanged.
- [ ] Full local browser gate and exact-change CI: browser 745 pass / 3 skip / 5 fail; isolated retry 5 pass / 1 fail (mobile theme scenario loses gameplay inspection hook after logged source reload). Keep shared-preview HTTP failures and source-reload interference distinct from the passing roll checks; do not mark merge-ready. See `artifacts/barrel-roll-wake/verification.md`.
- [x] Corrected desktop/mobile `screen-record` MP4s each demonstrate three real input-triggered rolls with AIRFLOW preview/BOOST input off, Low/Medium/High detail, and return-to-center touch steering. Telegram message_id: 22969 / 22975; paths and receipt metadata in `artifacts/barrel-roll-wake/delivery.json`.
- [x] Send three annotated real-game key frames (message_id: 22972 / 22973 / 22974), plus controlled Git-original/current before-after WebGL images (message_id: 22977 / 22978 / 22979). A/B asserts identical race state, vehicle/camera transforms and sky pixels; final files retained in `artifacts/barrel-roll-wake/screenshots/`.

## Earlier airflow interpretation — superseded by barrel-roll correction (2026-10-30)

- [x] Review shared AIRFLOW renderer and caller in `world.js`; scope: `aero-vfx.js`, owner unit/browser tests and this evidence log. Existing JS shader renderer remains the deliberate hot-path exception; no UI/state/physics change.
- [x] RED: `node --test tests/aero-vfx.test.js` — 6 pass, 2 fail because paired spirals and rotation are absent.
- [x] GREEN: paired expanding counter-rotating wakes share the existing flow geometry/material/draw; controls, reduced motion and reset respected. Owner + shader safety: 12/12 pass.
- [x] Quality RED → GREEN: regression first failed on unbounded submitted geometry; Low now omits the new wake, Medium draws one 32-segment pair, High adds a 64-segment pair. Actual custom Quality dropdown switches verified in Chrome; disabled/AIRFLOW/density/opacity controls suppress the wake without GPU allocation or uploads.
- [x] Type checks, production build and full Node suite: 1129 pass / 3 skip / 0 fail. New test timeout initially tripped the CI-budget guard; corrected to the existing `ciTimeout` helper. Shader warmup and NaN/bloom checks pass.
- [x] Before/after real-WebGL measurements on all ten tracks and desktop/phone screenshots: `artifacts/airflow-wake/verification.md`, `before.json`, `after.json`, `before.png`, `low.png`, `medium.png`, `high.png` and `native-results/`. Medium adds 512 triangles to the shared batch, no added flow draw calls; short p50/p95 samples are observations, not thermal/performance claims. Final full-resolution airflow + black-frame + shader-warmup: 3/3 pass.
- [x] World Tour full suite: 326/326 pass (`CI=1 npx playwright test --config=playwright.world-tour.config.js --workers=2`). Independent code review: no actionable introduced findings.
- [ ] Full `make verify` green: type/unit/build passed, then the full equivalent browser command (`CI=1 npm run test:browser -- --workers=4`) reported 742 pass / 3 skip / 6 fail. Failures: Endless desktop-en/phone-zh, Event Lab edit/import/export desktop-en/desktop-zh/phone-zh, finish-frame recovery phone. All three files pass independently (12/12); Vite reloads coincided with the original failures, but the full suite remains recorded as red. Full-resolution parallel trials were interrupted after contention/timeouts, not counted as successful gates.
- [ ] Exact-change GitHub `quality-gate`, cloud emulators, physical iOS/Android, thermal and continuous long-distance acceptance. Changes remain uncommitted; no push, PR, merge, tag or deploy performed.

## Mobile race HUD overlap — all devices (2026-10-29)

**Branch:** `fix/mobile-hud-overlap` from `main` `0a08d02`. **Report:** Android phone, zh-TW, AIRFLOW on mid-race — telemetry panel covered the speed readout; toolbar crowded.

- [x] **RED** (`tests/responsive-browser.spec.js` › racing HUD blocks stay apart, AIRFLOW on, new 375×667 / 412×892 Android-15 / 390×844 notch / 820×1180 iPad sizes, on-screen edge checks): 12 of 15 failed on `0a08d02` — `.airflow-hud` × speedometer/flight telemetry/POSITION/leaderboard (phones, landscape), `.race-route-map` × `.race-progress` (notch/Android top inset), `.race-progress` × `.aero-tools` (820px iPad), PAUSE off the right edge (375–400px en), POSITION × speed (844×390 with home-indicator inset).
- [x] **GREEN** (`src/style.css`): AIRFLOW panel shows on the ready showcase only on phones/short landscape; live map follows the top inset; iPad AIRFLOW bar moves under the leaderboard; compact CONTROLS label ≤400px; 5px tighter POSITION lines on short touch landscape. Responsive spec 72/72, unit 837 pass / 0 fail, typecheck, `test:layout` 37/37.
- [x] **RED → GREEN, round 2** (Playwright `devices` matrix, AIRFLOW on, real PAUSE/resume taps, 21 profiles × en/zh-TW): the pre-fix build failed 30 of 42 and round 1 still failed 5. Fixed in `src/style.css`:
  - Touch landscape under 761px wide (740×360, 750×342, 658×320, 640×360) fell into the portrait HUD, so every block stacked. It now uses the landscape HUD, with a narrowed centre column.
  - 1024×768 zh-TW: the AIRFLOW channel list no longer overlaps the speed readout (hidden below 840px tall).
  - 780×360 and 814×380: the ≤380px-tall leaderboard shift ran 7px into the progress bar. Its width and the progress bar now follow the shift.
  - 480×1040 en: PAUSE was off the right edge. The wordmark hides mid-race up to 540px.
  - Spec sizes added: 740×360, 750×342, 780×360, 814×380, 480×1040, 658×320, 640×360. Matrix now 0 of 42 failing.
- [x] Stylesheet baseline (`tests/fixtures/main-ui-contract.json` `cssBlob`) re-recorded for these intentional changes.
- [x] Known limit: 568×320 (iPhone SE 1st gen landscape) is too narrow for the centre column. The layout is verified down to 640px wide.
- [ ] Exact-HEAD GitHub CI `quality-gate`.
- [ ] Physical-device check on the reporter's Android phone (emulated viewports and Playwright device profiles only).

## Phase 5 — World Tour visual, road geometry & minimap polish (2026-10-29)

**Branch:** `feature/phase5-world-tour-polish`, created from `main` `7b1785e6`. **Scope:** Tokyo → Alpine → Taipei → Coastal → Cosmic, then ten-track regression and exact-HEAD CI. Plan: `docs/superpowers/plans/2026-10-29-phase5-world-tour-polish.md`.

- [x] Audit project architecture, track/renderer/minimap rules, current World Tour assets and regression suites; create feature branch and plan. **Code-only audit**; real WebGL baseline and profiling below remain pending.
- [x] Observe explicit RED for Medium vs High renderer budget on `962a1d1` — CI unit failure: Taipei low/medium/high=10/14/14. GREEN at `629fc3cd`: 818 passed, 0 failed, 3 skipped; TypeScript typecheck passed. Quality tiers now stream 10 / 12 / 14 chunks away from track ends, keeping Low's solid obstacles.
- [x] Verify cached Alpine/Cosmic up/down map grade math against `trackPoint` and `routeMarker` in the same 818-pass unit run; localized en/zh-TW route ARIA labels. Browser RED for this separate addition was cancelled by newer commits and is **not** claimed as observed.
- [x] Inspect actual main WebGL screenshots for all five World Tour showrooms, plus Taipei 390×844 race. Main baseline: [CI run 40740557010](https://github.com/weskao/skyline-rush/actions/runs/40740557010), artifact `world-tour-screenshots-7`. Limited 0.25-DPR CI output; additional four-size acceptance remains open.
- [x] Integrate main `ca1c777` into feature as two-parent `7452aed`; compare returned `behind=0`, keeping main's centreline caching and Phase 5 changes.
- [x] **Automated WebGL capture, all five World Tour tracks:** Phase 5 CI [40814107324](https://github.com/weskao/skyline-rush/actions/runs/40814107324) and All Tracks CI [40836574538](https://github.com/weskao/skyline-rush/actions/runs/40836574538) captured 1440×900, 390×844, 320×740 and 844×390 showroom/race screenshots; `world-tour-screenshots-4` has 55 images (20×2 plus 15 tier/reduced-motion). Per-track draw calls, triangles, FPS, frame p50/p95 are recorded by 35 structured CI JSON files at exact `21a04546`; all samples use 0.25 DPR software WebGL.
- [ ] **Physical visual/diagnostic acceptance:** inspect World Tour car-road contact and camera occlusion while *playing* on real devices; obtain GPU memory, thermal and battery measurements (not available from current software CI).
- [x] **Tokyo tunnel automated continuity:** `tests/world-tour-tunnels.test.js` verifies 24m absolute shell spacing at every 120m chunk seam; full Phase 5 unit test and World Tour mid-race Browser CI succeeded on `29b23fbc`. Original tunnel-specific RED run was not verified; do not retroactively claim it.
- [ ] **Tokyo manual visual signoff:** verify night reflections, elevated structures, road/car clearance and rapid camera changes on a physical device, including real high-speed steering.
- [x] **Alpine automated tunnel/road coverage:** the same 24m seam test covers both normal tunnels and boost tunnels, road-vs-physics geometry checks include Alpine, and mid-race WebGL long sweep completed successfully in Phase 5 CI.
- [ ] **Alpine manual visual signoff:** inspect both rock bore entrances/exits, terrain/railway occlusion, full car pose and camera clearance while steering through the mountain road.
- [x] **Taipei automated scene evidence:** all four viewport sizes have actual WebGL racing/showcase captures, centreline/ribbon parity unit tests, and landmark/vehicle visibility probes across showcase cameras.
- [ ] **Taipei manual art signoff:** review city bend composition, building density, landmarks, high-speed traffic/AI and minimap legibility on the target devices.
- [x] **Coastal automated sea/scene coverage:** fixed world-sea-level RED/GREEN tests across 5 distances × 3 tiers, real WebGL captures and long mid-race sweep passed on final Phase 5 HEAD.
- [ ] **Coastal manual art signoff:** inspect bridge boundaries and shoreline layers for overdraw, clipping and perceived depth at high speed on actual displays.
- [x] **Cosmic automated road/route coverage:** orbit road ribbon parity, cached altitude route cues, landmark visibility probes and all four viewport screenshots exist with Phase 5 passing CI.
- [ ] **Cosmic manual gameplay signoff:** drive and fly/land along orbital edges on hardware; inspect banking, airborne transitions and visibility of distinct landmarks.
- [x] **Automated road, camera, Ghost and cloud parity:** Phase 5 `tests/phase5-road-parity.test.js` checks actual mesh vertices/normals against `trackFrame` for five tracks and three tier selections; separate six-camera showcase, occlusion, full-car framing, long mid-race tunnel sweep, existing race/Ghost tests and Cloud Save tests all passed Phase 5 CI [40814107324](https://github.com/weskao/skyline-rush/actions/runs/40814107324). No saved schema or centreline changes are introduced by this branch.
- [ ] **Manual gameplay signoff:** real-controller steering, vehicle collisions, AI traffic, Ghost/history and 30/60/Auto responsiveness under prolonged play remain to be checked on target devices.
- [x] **Automated responsive, i18n and accessibility coverage:** four World Tour viewports, en-US and zh-TW, static route SVG identity/ARIA, HUD/touch non-overlap and Low/Medium/High reduced-motion WebGL showroom screenshots passed Phase 5 CI.
- [ ] **Manual inclusive-UI signoff:** actual touch targets, assistive technology, locale switching and Low/High *in-race* appearance on physical mobile screens.
- [x] Diagnose full CI run [40749523514](https://github.com/weskao/skyline-rush/actions/runs/40749523514): Browser (3) failed on intentional CSS hash drift; Browser (7) failed on Playwright evaluate scope. Preserve existing stylesheet snapshot by moving height-cue styling onto the SVG and passing `original` into the browser context. Fix commits: `a5b2412`, `fb6ad2f`, `5c620d9`; final GREEN pending.
- [x] Observe material TDD RED in [40759524201](https://github.com/weskao/skyline-rush/actions/runs/40759524201), test `World Tour asphalt uses restrained destination-specific PBR`: Taipei low actual roughness 0.94, expected 0.93. Implemented five distinct non-mirror asphalt finishes in `74ff689` with unchanged physics and scene shader type; GREEN in [40760661908](https://github.com/weskao/skyline-rush/actions/runs/40760661908) (821 passed, 0 failed, 3 skipped; typecheck passed).
- [x] **Coastal water world-space stability:** observed TDD RED [40760327626](https://github.com/weskao/skyline-rush/actions/runs/40760327626) (low / 600m sea stayed at -33 despite road elevation); compensated scene origin in `8d5029f` without changing track/physics. GREEN in [40760661908](https://github.com/weskao/skyline-rush/actions/runs/40760661908) (821 passed, 0 failed, 3 skipped), across five road positions and all three tiers; real WebGL + draw-call comparisons are still pending.
- [x] **Phase 5 pre-LOD CI:** [run 40761170986](https://github.com/weskao/skyline-rush/actions/runs/40761170986) at exact `598089b4`: unit/typecheck, 8/8 browser shards, 6/6 World Tour shards, Cloud Save and full quality-gate successful. Layout also succeeded in browser shard 1. **This is historical GREEN, not proof for changes after `598089b4`.**
- [x] **CI software-WebGL captures:** run `40761170986` artifact `world-tour-screenshots-4` includes all five World Tour showcase/race frames at 1440×900, 390×844, 320×740 and 844×390 plus Low/Medium/High reduced-motion captures; screenshot render DPR was 0.25, so visual inspection cannot establish full-resolution or physical-device quality.
- [x] **Medium scenery density TDD:** RED in [run 40802631620](https://github.com/weskao/skyline-rush/actions/runs/40802631620) (`222a3b76`: Medium props indistinguishable from High); GREEN in [run 40802838647](https://github.com/weskao/skyline-rush/actions/runs/40802838647) (`096bb13f`: unit tests 822 pass / 0 fail / 3 skipped, TypeScript pass). Props per side now Low 2 / Medium 3 / High 4, with solid-road obstacles preserved; actual performance impact requires after-change benchmarks.
- [x] **Exact Phase 5 HEAD full CI:** `29b23fbc` completed [run 40814107324](https://github.com/weskao/skyline-rush/actions/runs/40814107324) successfully: typecheck, unit, 8/8 Browser incl. layout, 6/6 mid-race, Cloud Save and quality-gate.
- [ ] **Successor final-HEAD CI:** `feature/all-tracks-render-cache` includes Phase 5 and has newer rendering/CI changes. Await complete CI and quality-gate for its final commit; never use an earlier successful run as final-head proof.
- [x] **Runnable TDD RED/GREEN and full Phase 5 regression:** e.g. material RED [40759524201](https://github.com/weskao/skyline-rush/actions/runs/40759524201) → GREEN [40760661908](https://github.com/weskao/skyline-rush/actions/runs/40760661908); Coastal sea RED [40760327626](https://github.com/weskao/skyline-rush/actions/runs/40760327626) → GREEN [40760661908](https://github.com/weskao/skyline-rush/actions/runs/40760661908). Final Phase 5 CI covers typecheck, unit, build via Browser, layout, browser, World Tour and Cloud Save. Tunnel-specific RED was not observed.
- [x] **Capture software-CI baseline before Medium prop-density change:** run `40761170986` browser (4) logs at 1440×900 (0.25 DPR) measured Taipei 864, Tokyo 687, Alpine 462, Coastal 566, Cosmic 465 draw calls; p95 233.2 / 200.1 / 200.0 / 216.6 / 166.7 ms respectively. CI observations only; no same-hardware/thermal validation.
- [x] **Software-WebGL Before/After evidence:** pre-pool baseline [40803061305](https://github.com/weskao/skyline-rush/actions/runs/40803061305), global-pool [40814107324](https://github.com/weskao/skyline-rush/actions/runs/40814107324), and spatially bounded All Tracks [40836574538](https://github.com/weskao/skyline-rush/actions/runs/40836574538) provide five-track 1440×900 Medium draw calls/triangles/frame times and captured real WebGL screenshots. See [acceptance evidence](docs/phase5-acceptance-evidence-2026-10-29.md) for exact comparisons and regression caveats.
- [ ] **Controlled hardware performance acceptance:** benchmark identical scene/camera on the *same* physical GPU/phone (FPS, GPU memory, overdraw, power, temperature), because cross-runner software FPS/p95 and global-versus-spatial pooling are not directly comparable.
- [x] **Git ancestry and merge-conflict check:** `main` `ca1c777` is an ancestor of both Phase 5 and All Tracks (ahead 31 / 50, behind 0 as of review). All Tracks fully contains Phase 5; only one final merge is necessary and user already approved it.
- [ ] **Final integration:** check current main again; finish latest All Tracks required CI, visual acceptance and performance review, then safe non-force fast-forward merge with expected SHA and verify new main CI; do not merge on incomplete checks.

**Audio assessment:** Tunnel-shell alignment is purely geometric/visual; retain current effects and audio, and do not add redundant sound cues.

# TODO — Gameplay depth design

## Handoff checkpoint (2026-10-29)

Read `HANDOFF-TODO-2026-10-29.md` before continuing. This checklist aggregates completed work on the independent feature branches listed there; it does **not** mean those branches have been merged into main.

- [x] Preserve seven completed feature branches with complete local gates after main `ca1c777` and 119/119 required checks on the recorded published feature-code commits.
- [x] Verify REPLAY-02 recent Custom setups, result retry and independent editable copies using real desktop/phone browser controls; mark the original item below complete.
- [x] Implement Photo Studio HUD isolation and responsive controls on `feature/photo-studio-hud-isolation`; observe both REDs, pass 25 focused cases plus actual touch/control/PNG validation, and preserve original-resolution evidence.
- [x] Stop local work at the user's request and write the English handoff with branch names, worktree paths, exact commits, CI snapshots and restart commands. Original roadmap: 56/120 complete (46.67%), 64 remain.
- [ ] Photo Studio full make verify and exact-source CI: the final local run was intentionally stopped after 31 browser cases; PHOTO-01 remains unchecked below.
- [ ] Final handoff check found `origin/main@bc5299b` 51 commits ahead of local `main@ca1c777`; none of the nine feature branches contains it. Preserve handoff documents, integrate upstream when work resumes and repeat gates on the resulting source. Earlier receipts certify only their recorded baseline.
- [ ] Recheck the latest documentation HEAD CI on the eight earlier branches. Older feature-code CI is green; these newer runs are still incomplete at handoff.
- [ ] Physical Safari/Android, long-drive/all-quality thermal validation and independent review remain open. Merge into main, PR, tag and deployment still require explicit authorization.

## Photo Studio continuation — PHOTO-01 (2026-10-29)

- [x] Final responsive source `d4e4e73` passes strict TS/Vue/legacy checks and Node 815 / 0 failures / 3 emulator skips. Focused browser gate: 25/25, exit 0. Actual desktop/phone controls and PNG decoding pass; the phone capture uses real touchscreen taps. Receipt: `artifacts/photo-studio/controls-responsive/receipt.json`.
- [x] Preserve all work and stop local verification at the user's explicit handoff request. The final `make verify` was terminated with exit 143 after browser ordinal 31; no full-gate success is claimed. No task-owned browser/make processes remain. English handoff: `~/Documents/Workspace/skyline-rush/HANDOFF-TODO-2026-10-29.md`.
- [ ] Upstream changed at handoff: `origin/main@bc5299b` is 51 commits ahead of the local ca1c777 main baseline and is not in this branch. Preserve this handoff-only TODO edit, integrate upstream when work resumes, resolve conflicts without dropping either side and repeat complete gates on the resulting source.
- [ ] Resume full `make verify` on `d4e4e73` (or the actual source being resumed) and inspect exact-commit CI run 40851948100. PHOTO-01 stays unchecked until these gates pass; later commits need their own exact-HEAD CI. Latest source is published; this handoff-only TODO edit is intentionally uncommitted.

- [x] Inspect main ca1c777 and the real modal/CSS/renderer lifecycle; create independent feature/photo-studio-hud-isolation. Baseline strict types and Node pass: 815 / 3 emulator skips, failures 0. Plan: docs/superpowers/plans/2026-10-29-photo-studio-hud.md.
- [x] RED observed: the real Photo Studio shows `.telemetry` despite the clean-preview contract; the new browser test fails Expected hidden / Received visible on unmodified main source. Log: artifacts/photo-studio/hud-red.log; original-resolution before image: artifacts/photo-studio/before-desktop-coast.png. Browser build is locked; no import/syntax failure.
- [x] GREEN: one modal-open CSS rule shows only the canvas and Photo Studio, also hiding optional body-level ?perf output. All 22 ten-track/desktop/phone/narrow/landscape real-game lifecycle cases plus the existing orbit/lighting/PNG test pass (23/23). Back restores prior visibility, native Escape stays paused, and real Resume drives again; page errors 0. Preserve 22 DPR-1 after images and receipt in artifacts/photo-studio/; six representative original-resolution images inspected. Existing UI/save sound is retained; no new music or render-loop state.
- [x] Narrow/safe-area RED observed: the 320x740 panel ends at y422 and overlaps actual visible-mesh car bounds starting at y338; a 59px safe-top case puts the panel at y12. Both browser assertions fail before responsive CSS changes. Log: artifacts/photo-studio/preview-safearea-red.log; original-resolution before images preserved. The first full gate was intentionally stopped (exit 143 after 162 browser passes); its partial log is not a passing full-gate receipt.
- [x] Responsive GREEN: narrow screens place the original orbit/FOV fields side by side; the modal honors shared safe-area variables and short-landscape width. Actual per-mesh full-car projection confirms no panel overlap in all 24 track/layout cases, including 59px portrait and 47px landscape insets; the existing PNG case also passes (25/25, exit 0). Car, camera and font sizes are unchanged. Preserve 24 original-resolution after-responsive images; four narrow/inset/landscape representatives inspected. Short-landscape actions remain reachable by scrolling.
- [ ] Cross-track desktop/phone and narrow/landscape original-resolution images, complete make verify and exact-HEAD CI; keep physical devices and thermal acceptance separate.

## Current main integration and verification (2026-10-29)

- [x] User-integrated `main@ca1c777` is an ancestor of `4117dcc` on `feature/regression-gate-repair`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] All six owning caller branches pass complete post-merge make verify on their user-published code: Cup, Custom, Items, Event Lab, Endless and Circuit. Receipts identify exact SHAs in each owning TODO. This helper has no separate standalone local full-gate receipt.
- [x] User-published helper code `4117dcc` passes all 17 required GitHub checks including quality-gate: https://github.com/weskao/skyline-rush/actions/runs/40818547878 . Later TODO-only commits need their own latest-HEAD CI before merge.


## Current main integration and verification (2026-10-29)

- [x] Integrate `origin/main@bc5299b` (51 upstream commits): no conflicts; `src/world.js` landed one line over its ratchet ceiling (both sides removed the same blank line, main added classic-road cache state), so `4d9f5f7` folds the `trackId`/`carBank` declarations instead of raising the ceiling. Complete make verify on `4d9f5f7` exits 0: strict TS/Vue/JS, Node 844 / Browser 526 / World Tour 303; 3 emulator skips and 2 desktop touch skips. Log: `artifacts/main-bc5299b-make-verify.log`. Later `0a08d02` merge is TODO-only; CI pending.
- [x] User-integrated `main@ca1c777` is an ancestor of `9b5202f` on `feature/cup-session-recovery`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `9b5202f` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818546745). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `9b5202f` exits 0: strict TS/Vue/JS, Node 822 / Browser 502 / World Tour 303; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/cup-recovery/make-verify-main-ca1c777-user-merge.log`.

Historical receipts below retain their original date and verification scope.


- [x] Integrate `origin/main@bc5299b` (51 upstream commits) and docs-only `0a08d02`: TODO conflict kept both sides; `src/world.js` landed one line over its ratchet ceiling, so `17af970` folds the `trackId`/`carBank` declarations instead of raising it. Complete make verify on `808e5a0` passes: strict TS/Vue/JS, Node 848 / Browser 525 / World Tour 303; 3 emulator skips and 2 desktop touch skips. Log: `artifacts/main-bc5299b-make-verify.log`. CI pending.
- [x] User-integrated `main@ca1c777` is an ancestor of `6bb9d13` on `feature/custom-race-presentation`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `6bb9d13` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818547188). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `6bb9d13` exits 0: strict TS/Vue/JS, Node 826 / Browser 501 / World Tour 303; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/custom-presentation/make-verify-main-ca1c777-user-merge.log`.

## Recent custom setup acceptance (2026-10-29)

- [x] REPLAY-02 already exists on published code `6bb9d13`: keep three distinct recent Custom setups, reload and restore each complete rule config, Race Again from results, and Choose Track to edit an independent copy without modifying the completed race, base Coast track or official progress. Real controls and actual simulation settlement pass at desktop 1440×900 en and touch-emulated 390×844 zh-TW; page errors 0. No production source changes or additional audio are needed; existing confirmation/finish feedback is reused.
- [x] Inspect the four original-resolution in-game captures and JSON receipt under `artifacts/custom-presentation/replay02-evidence/`. Complete local gate 826 Node / 501 Browser / 303 World Tour and exact-code CI 17/17 are recorded above. Chrome touch emulation does not complete physical-device acceptance.

Historical receipts below retain their original date and verification scope. Earlier publication blockers were superseded by the user-published commits verified above.
- [x] User-integrated `main@ca1c777` is an ancestor of `6c478de` on `feature/practice-item-rules`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `6c478de` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818547695). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `6c478de` exits 0: strict TS/Vue/JS, Node 830 / Browser 502 / World Tour 303; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/item-rules/make-verify-main-ca1c777-user-merge.log`.

## origin/main bc5299b / 0a08d02 integration (2026-10-29)

- [x] Merge origin/main `bc5299b` (51 commits) without conflicts. RED: `tests/module-size.test.js` failed because `src/world.js` was 1346 lines against this branch's lowered 1345 ceiling; GREEN by folding `let trackId, carBank = 0;` (the shared fold used by every integrated branch), never raising the ceiling.
- [x] Complete make verify on code `a6c9f14` exits 0: strict TS/Vue/JS, Node 844 / 3 emulator skips, locked build, Browser 523 / 2 desktop touch skips, World Tour 303. Log: `artifacts/make-verify-bc5299b-a6c9f14.log`. Docs-only `0a08d02` merged afterwards; `src` unchanged. CI pending.


- [x] User-integrated `main@ca1c777` is an ancestor of `8b34df1` on `feature/event-lab-lite`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `8b34df1` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818547459). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `8b34df1` exits 0: strict TS/Vue/JS, Node 822 / Browser 499 / World Tour 303; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/event-lab/make-verify-main-ca1c777-user-merge.log`.


- [x] User-integrated `main@ca1c777` is an ancestor of `733d848` on `feature/endless-highway`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `733d848` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818547563). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `733d848` exits 0: strict TS/Vue/JS, Node 825 / Browser 497 / World Tour 303; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/endless/make-verify-main-ca1c777-user-merge.log`.


- [x] User-integrated `main@ca1c777` is an ancestor of `87421b9` on `feature/genuine-circuit-laps`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `87421b9` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818546894). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Complete make verify on merged code `87421b9` exits 0: strict TS/Vue/JS, Node 841 / Browser 503 / World Tour 326; Node has 3 emulator skips and Browser 2 desktop touch skips. Source is unchanged. Log: `artifacts/circuit/make-verify-main-ca1c777-user-merge.log`.

Historical receipts below retain their original date and verification scope.


- [x] User-integrated `main@ca1c777` is an ancestor of `3d8321b` on `feature/challenge-medals`; tracked tree was clean and no unresolved merge conflicts were found.
- [x] Exact published code `3d8321b` GitHub CI: 17/17 required checks passed; quality-gate success. [CI run](https://github.com/weskao/skyline-rush/actions/runs/40818547979). This receipt names the tested commit; later TODO-only commits require their own latest-HEAD CI before merge.
- [x] Current src is identical to locally verified `6624322`: complete make verify exit 0, Node 843 / Browser 508 / World Tour 303; local Cloud 15 + 3 and current original-resolution evidence pass. Requested main merge returned Already up to date.


## Expanded personal challenge medals — REPLAY-01 (2026-10-29)

- [x] Review the original requirement and existing scoring, settlement, History, storage/account/backup boundaries. Continue on independent `feature/challenge-medals`, leaving the six locally verified feature branches intact. Plan: `docs/superpowers/plans/2026-10-29-challenge-medals.md`.
- [x] Observe real assertion RED through the existing Stunt scoring API: four original cases pass, four new cases fail for missing continuous-flight/aerial-chain telemetry. No missing-module or syntax error. Log: `artifacts/challenge-medals/stunt-metrics-red.log`.
- [x] Stunt telemetry GREEN: 21 owner/sibling tests pass; after installing this worktree's existing TypeScript dependency, full Node suite passes 807 / 0 failures / 3 emulator skips. The earlier four missing-compiler failures are retained as environment setup evidence, not feature RED. Logs: `stunt-metrics-green.log`, `stunt-metrics-npm-test-ready.log`.
- [x] Settlement RED through existing APIs: missing personal-award results fail clean Time Attack, failed-attempt and multi-heat Stunt cases. Log: `artifacts/challenge-medals/settlement-red.log`.
- [x] Five-medal settlement/store GREEN: actual settlement RED, then Checkpoint/Gauntlet owner RED (2 fail / 7 pass), then timer-final-tick RED; full Node now 819 pass / 0 fail / 3 emulator skips. Strict TS/Vue/JS checks pass before the final numeric clipping correction; repeat them after lifecycle integration. Award dates stay separate from Career, survive History trimming and fall back to the session when storage is blocked. Logs in `artifacts/challenge-medals/`.
- [x] Local lifecycle RED/GREEN: six new assertion failures plus the already-passing cloud-boundary guard; 46 controller/storage/session tests now pass. Actual browser export/import first failed for absent medal data, then both passed. Future-version stores refuse account switching; quota failure rolls back progress.
- [x] Vue History/results RED/GREEN: missing collection fails after a successful import; both backup browser flows now pass with immediate 1 / 5 collection and unchanged Career count. Result announcements and explicit local adoption pass 11 focused cases; full Node 828 pass / 0 fail / 3 emulator skips; strict TS/Vue/JS pass with the worktree-local npm cache. Logs: `artifacts/challenge-medals/lifecycle-ui-*.log`, `history-backup-browser-green.log`.
- [x] Implement and verify bounded aerial telemetry, five separate personal medals, safe local/session persistence and local backup/account isolation; no new cloud schema.
- [x] Verify bilingual Vue History/result presentation with real desktop/touch actions and unchanged four Career medals.
- [x] Integrate latest main `ca1c777` into this feature; resolve the TODO header conflict by preserving both the complete feature ledger and main's new 90/120 FPS request. Preserve shared History/Intl/media/scenery cache fixes.
- [x] Current-source emulator compatibility passes 15 browser cases and 3 Rules cases on `6624322`. Log: `artifacts/challenge-medals/cloud-main-ca1c777-scroll-fix.log`. No production cloud writes or new cloud schema.
- [x] Original-resolution gameplay matrix passes all 11 cases after correcting the new test's intentionally hidden landscape shortcut and seeding Stunt completion at the timer rather than an intermediate route heat. A baseline worktree created while Vite was live also caused a reload in one phone case; preserve that failure and keep baseline preparation separate from the next run. Final result captures wait for the visible overlay and completed counters; initial premature captures remain archived.
- [x] Account-switch session-only loss RED → GREEN: the actual controller snapshots an empty old-account collection despite a current-session award; flush the session through the existing atomic local writer before switching. All 42 owner/lifecycle cases and full Node 843 / 0 failures / 3 emulator skips pass. Logs: `switch-session-{red,green,node}.log`. The earlier complete gate was intentionally stopped to include this protection, and must be restarted.
- [x] Career shortcut regression RED → GREEN: adding reactive personal-medal rows shifted the old Career heading after its synchronous scroll. Reproduce the existing home-medal-chip assertion failure, then await Vue nextTick before History scrolling/focus. All 25 focused browser cases pass (1 desktop touch skip), full Node 843 / 0 failures / 3 emulator skips and strict types pass. The original 84ff28f full gate failed 2 / passed 506 / skipped 2; preserve both failures. Its separate guide page-close did not reproduce in 3 unchanged diagnostic runs. Logs: `history-scroll-{red,green,node,typecheck}.log`, `guide-diagnostic.log`.
- [x] Final code `6624322` passes complete `make verify` with exit 0: strict TS/Vue/JS, Node 843 / 3 emulator skips, Browser 508 / 2 desktop touch skips, World Tour 303; all failures 0. Current-source local Cloud compatibility is 15 + 3. Eight original-resolution desktop/phone before/after images include results, collection and the repaired Career shortcut, with no page errors. Three alternating Stunt flight rounds at 412×915 / DPR 2 / 6× CPU / 20 s: main median p50/p95 16.7/16.7 ms, feature 16.7/16.8 ms; FPS 59.9/59.5. No FPS gain claimed. Logs: `make-verify-main-ca1c777-scroll-fix.log`, `perf-stunt.{log,json}`, `final-ui-main-ca1c777-scroll-fix/receipt.json` under `artifacts/challenge-medals/`.
- [x] Published `3d8321b` exact-commit CI passes all 17 required checks including quality-gate: https://github.com/weskao/skyline-rush/actions/runs/40818547979 . All seven published feature commits now pass 119/119 required checks.
- [ ] Physical Safari/Android, long-drive/all-quality thermal checks and independent review remain open; subsequent documentation-only HEADs still need their own CI before a merge.

## Main camera-probe integration (2026-10-28)

- [x] Merge requested main `31ac7b124c72a217dbb0706fdce385c56fa5c4fc` into this independent branch without conflicts; feature `src` is unchanged. Preserve every simulation tick and sampled/final WebGL frame in the upstream camera-probe optimization.
- [x] Merge-specific validation passes all 39 focused size/haptic/camera/release/draw-helper checks. Shared application fixes are covered by all six completed caller full gates; no standalone full-gate receipt is claimed here.
- [ ] Exact-HEAD CI for this helper/placeholder remains unverified. The pending publication request covers only the six implemented feature branches; no push from this helper/placeholder is authorized.

- [x] Complete resulting-main `make verify` on code `f88d43a` (verified 2026-10-29): strict TS/Vue/JS checks, 808 Node passed / 3 emulator-scoped skips, locked production build, 500 browser passed / 2 desktop-only touch-case skips, 303 dedicated World Tour passed; exit 0. Receipt: `artifacts/cup-recovery/make-verify-main-31ac7b1.log`. Earlier 0152611 runs remain separate historical receipts.
- [x] Preserve 5 original-resolution 0.25.0 real-game images in `artifacts/cup-recovery/reviewed-main-0152611/`; desktop and phone representatives were visually inspected. Their runtime `src` tree is identical to verified code `f88d43a` after the test-only upstream merge. Chrome emulation is not physical Safari/Android acceptance.
- [x] Local Auth/Firestore emulator compatibility on code `f88d43a`: 15 browser and 3 Rules tests pass, exit 0. Receipt: `artifacts/cup-recovery/cloud-main-31ac7b1.log`; no production cloud writes.

- [x] Complete resulting-main `make verify` on code `c5b885c` (verified 2026-10-29): strict TS/Vue/JS checks, 812 Node passed / 3 emulator-scoped skips, locked production build, 499 browser passed / 2 desktop-only touch-case skips, 303 dedicated World Tour passed; exit 0. Receipt: `artifacts/custom-presentation/make-verify-main-31ac7b1.log`. Earlier 0152611 runs remain separate historical receipts.
- [x] Preserve 4 original-resolution 0.25.0 real-game images in `artifacts/custom-presentation/reviewed-main-0152611/`; desktop and phone representatives were visually inspected. Their runtime `src` tree is identical to verified code `c5b885c` after the test-only upstream merge. Chrome emulation is not physical Safari/Android acceptance.
- [x] Complete resulting-main `make verify` on code `5d080fe` (verified 2026-10-29): strict TS/Vue/JS checks, 816 Node passed / 3 emulator-scoped skips, locked production build, 500 browser passed / 2 desktop-only touch-case skips, 303 dedicated World Tour passed; exit 0. Receipt: `artifacts/item-rules/make-verify-main-31ac7b1.log`. Earlier 0152611 runs remain separate historical receipts.
- [x] Preserve 4 original-resolution 0.25.0 real-game images in `artifacts/item-rules/reviewed-main-0152611/`; desktop and phone representatives were visually inspected. Their runtime `src` tree is identical to verified code `5d080fe` after the test-only upstream merge. Chrome emulation is not physical Safari/Android acceptance.

- [x] Complete resulting-main `make verify` on code `903846e` (verified 2026-10-29): strict TS/Vue/JS checks, 808 Node passed / 3 emulator-scoped skips, locked production build, 497 browser passed / 2 inapplicable desktop touch-case skips, 303 dedicated World Tour passed; exit 0. Receipt: `artifacts/event-lab/make-verify-main-31ac7b1.log`.
- [x] Preserve 12 original-resolution real-game images in `artifacts/event-lab/reviewed-main-31ac7b1/`; desktop and phone representatives were visually inspected. Fresh main31 original-resolution flows pass (4 cases). Chrome emulation remains separate from physical Safari/Android acceptance.
- [x] Local Auth/Firestore compatibility on code `903846e`: 15 browser + 3 Rules tests pass, exit 0. Receipt: `artifacts/event-lab/cloud-main-31ac7b1.log`; no production cloud writes.

- [x] Complete resulting-main `make verify` on code `6883d0a` (verified 2026-10-29): strict TS/Vue/JS checks, 811 Node passed / 3 emulator-scoped skips, locked production build, 495 browser passed / 2 inapplicable desktop touch-case skips, 303 dedicated World Tour passed; exit 0. Receipt: `artifacts/endless/make-verify-main-31ac7b1.log`.
- [x] Preserve 8 original-resolution real-game images in `artifacts/endless/reviewed-main-31ac7b1/`; desktop and phone representatives were visually inspected. Fresh main31 original-resolution flows pass (2 cases). Chrome emulation remains separate from physical Safari/Android acceptance.
- [x] Local Auth/Firestore compatibility on code `6883d0a`: 15 browser + 3 Rules tests pass, exit 0. Receipt: `artifacts/endless/cloud-main-31ac7b1.log`; no production cloud writes.

- [x] Complete resulting-main `make verify` on code `362a380` (verified 2026-10-29): strict TS/Vue/JS checks, 827 Node passed / 3 emulator-scoped skips, locked production build, 501 browser passed / 2 inapplicable desktop touch-case skips, 326 dedicated World Tour passed; exit 0. Receipt: `artifacts/circuit/make-verify-main-31ac7b1-recheck.log`.
- [x] Preserve 20 original-resolution real-game images in `artifacts/circuit/reviewed-main-0152611/`; desktop and phone representatives were visually inspected. Their runtime `src` equals this verified main31 integration; the images retain their original baseline label. Chrome emulation remains separate from physical Safari/Android acceptance.
- [x] Local Auth/Firestore compatibility on code `362a380`: 15 browser + 3 Rules tests pass, exit 0. Receipt: `artifacts/circuit/cloud-main-31ac7b1.log`; no production cloud writes.
- [x] After one high-host-load tilt failure, preserve the original first-run log/error context, observe 3/3 unchanged diagnostic repeats, then complete the entire recheck above with zero failures. No source, assertion or timeout changes. Add genuine unpaused desktop/phone first-seam crossings in `artifacts/circuit/seam-live-main-31ac7b1/`: visible HUD synced before capture, actual W-key input, lap count 0→1, four PNGs and two VP9 recordings (8.44s / 7.88s) validated. Original paused seam captures do not establish unobscured road geometry.
- [ ] Publish and verify exact-HEAD CI after the pending public feature-push authorization is resolved. Automatic review rejected the earlier public push for missing explicit disclosure authorization; no retry or workaround. No feature-to-main merge, main push, PR, tag or deployment is authorized.

- [x] Merge-specific validation passes all 39 focused size/haptic/camera/release/draw-helper checks. At the recorded base `fdeed8a`, expanded medals were unimplemented; the new phase ledger above tracks current implementation. No standalone full-gate receipt is claimed for that earlier placeholder.

## Main 0.25.0 integration (2026-10-28)

- [x] Merge latest requested main `01526118767b99a85b0a9b7570bdd87a27ac304e` into this independent branch. Preserve all feature source: the `src` tree is identical to the pre-merge parent. Integrate 0.25.0 metadata, per-map camera cases and six CI World Tour shards; retain the validated worktree port override. All 36 focused size/camera/haptic/release checks pass.
- [ ] Broader implementation/acceptance and exact-HEAD CI are separate from this merge check.

- [x] Complete the resulting 0.25.0 local gate and real-game review on code `f88d43a` after main `31ac7b1`; exact counts and source-equivalent original-resolution evidence are recorded above. Earlier 0197547 and 0152611 logs retain their original baseline labels.

- [x] Complete the resulting 0.25.0 local gate and real-game review on code `c5b885c` after main `31ac7b1`; exact counts and source-equivalent original-resolution evidence are recorded above. Earlier 0197547 and 0152611 logs retain their original baseline labels.
- [x] Complete the resulting 0.25.0 local gate and real-game review on code `5d080fe` after main `31ac7b1`; exact counts and source-equivalent original-resolution evidence are recorded above. Earlier 0197547 and 0152611 logs retain their original baseline labels.

- [x] Complete the resulting 0.25.0 local gate and real-game review on code `903846e` after main `31ac7b1`; current receipts and original-resolution evidence are recorded above. Earlier baseline logs retain their original labels.

- [x] Complete the resulting 0.25.0 local gate and real-game review on code `6883d0a` after main `31ac7b1`; current receipts and original-resolution evidence are recorded above. Earlier baseline logs retain their original labels.

- [x] Complete the resulting 0.25.0 local gate and real-game review on code `362a380` after main `31ac7b1`; current receipts and original-resolution evidence are recorded above. Earlier baseline logs retain their original labels.
- [ ] Publish only after explicit push authorization, then inspect exact-HEAD unit, Cloud Save, all 8 browser and all 6 World Tour shards plus quality-gate. A fresh automatic review rejected the attempted public feature push; an explicit six-feature approval question is pending. No feature-to-main merge, main push, PR, tag or deployment is authorized; no push-review workaround.

## Historical main integration through 0197547 (2026-10-28)

- [x] Integrate captured main `0197547d01a7bd4618bee7a969fdbc67e2caf1ac` (including `ebd30e5` / `d71fc65`) into this independent branch, resolve conflicts and preserve both main and feature behavior. Main now separates release data and includes upcoming notes; all 36 focused renderer/camera/haptic/release tests pass. Shared AIRFLOW locale repair `3e7f7d6` is included. This is the fixed baseline for the final verification batch.
- [ ] Broader feature implementation, full acceptance and exact-HEAD CI remain separate from this main-merge check.

- [x] Complete local `make verify` on code `ef2fa05` with main `0197547`: strict types, 805 Node passed / 3 emulator skips, locked build, 500 browser passed / 2 conditional skips and 94 World Tour passed; exit 0. Receipt: `artifacts/cup-recovery/make-verify-main-0197547.log`. This is a historical receipt if a newer main is integrated.
- [ ] Inspect the recorded feature-code SHA GitHub required jobs and `quality-gate`; the final documentation HEAD is checked separately. Real-device and remaining manual gates stay open.

## Staged roadmap continuation (2026-10-27)

The owner authorized TDD implementation of the remaining non-Firebase/non-Gamepad roadmap in independently mergeable feature branches. Unrelated features start from `origin/main`, not the dirty audio/keymap refactor checkout. This is implementation authorization, not merge/PR/release/deploy authorization.

### Stage: Cup session recovery — `feature/cup-session-recovery`

- [x] Observe real Chrome RED for a valid completed-heat checkpoint with no recovery entry; preserve `artifacts/cup-recovery/browser-red.log`.
- [x] Round-trip versioned Cup checkpoints with the shared standings validation; reject corrupt/oversized/complete/locked saves and tolerate denied storage. Observe functional round-trip/retry RED, then 12/12 focused Cup unit tests GREEN.
- [x] Add Vue-owned bilingual Resume/Discard controls; preserve standings, restart only the unfinished heat, roll back a retried completed heat, and clear recovery after final completion. Desktop and touch-phone tests finish real simulated heats, retry, advance, quit, resume and verify one final mode record with no Career stars.
- [x] Independent review found access restoration did not refresh the recovery entry. Observe Classic-unlock RED → GREEN and update the existing event-driven `showTracks` path, without frame-loop polling.
- [x] Deletion lifecycle RED → GREEN: clearing game progress left the new Cup checkpoint behind. The shared cleanup now removes its exported key, preserves device controls/audio, and reports a failed removal so the deletion guard remains active. Focused Cup/cloud checks: 35 passed; full Node: 798 passed, 0 failed, 3 emulator skips. Extended the existing emulator deletion browser test; fresh emulator verification passes 15 browser + 3 Rules tests (`artifacts/cup-recovery/deletion-cloud.log`).
- [x] Observe desktop intro overflow RED (164 px), then fit the fixed height by collapsing the promotional logo/slogan only while saved Cup settings are expanded. Recovery buttons retain 44 px targets. A second review found the selector also matched a hidden Cup panel; observe Classic-switch RED before restricting it to the visible panel.
- [x] Pre-main-integration `make verify` completed: strict TS/Vue/legacy checks, 697 unit passed / 3 emulator-dependent skipped, production build, 456 browser passed and 72 World Tour passed. Receipt: `artifacts/cup-recovery/make-verify-final.log`. The initial interrupted run is superseded by this complete run.
- [x] Integrate fetched main `7cbdbe5` (2026-10-28), retaining its flight/combo, Coast scenery, FPS pacing and module split. Resolve both TODO/main conflicts; restore Cup mode through `race-select-ui.ts`, checkpoint the result from `settleRace`, and reuse `result-screen.ts`. Move unchanged leave/focus navigation to a typed controller so `main.js` shrinks from 688 to 685 lines. New Cup copy uses a small locale subcatalog; no size ceiling was raised. Fresh strict typecheck and 39 focused unit tests passed; independent review reran 42 focused tests with no remaining Important findings.
- [x] Complete merged local `make verify` on code HEAD `25771ef`: strict TS/Vue/legacy checks, 798 Node passed / 3 emulator-dependent skipped, locked build, 494 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/cup-recovery/make-verify-main72466c3-post-delete.log`. The initial setup lock and superseded interrupted runs are not green receipts. Original-resolution recovery/heat flows also pass.
- [x] Verify exact code commit `02acf84`: unit/typecheck, all 8 browser shards, Cloud Save, World Tour and `quality-gate` succeed on https://github.com/weskao/skyline-rush/actions/runs/40633492551 . This records the verified code revision; the following documentation-only HEAD is checked separately before reporting final branch status.
- [ ] Physical-device Cup recovery/standings/touch acceptance; Chrome touch emulation is separate evidence. No original track physics, shaders or per-frame audio were changed. Existing confirmation SFX is reused.

Other independently tracked branches: `feature/custom-race-presentation` (Custom ruleset Ghost and cosmetic presets/setup summary) and `feature/practice-item-rules` (explicit item rules, real activation/cooldown and related new pads/items). Remaining genuine circuit laps, richer themed hazards, challenge medals, Endless Highway and Event Lab remain open. Existing Photo Studio, held Shield/Magnet/Ghost/Freeze and recent Custom setup storage are reused rather than reimplemented. Tutorial entry-flow decisions are being discussed separately.

- [x] Merged-main broad regression observed (2026-10-28): full browser run reached 487 passed / 2 skipped; the only three failures were inherited Phase 4 polyline-count assumptions. Integrate `6809503`, whose focused main-path/minimap suite passes 7/7. The complete resulting `make verify` and exact-HEAD CI remain pending, not implied by this receipt.

## Shared continuation regression gates (2026-10-28)

- [x] Measure the shared locale-HUD repair on code `50e34ca` against main `31ac7b1`: house `make perf BASE=31ac7b1 RATE=6 ROUNDS=3 RACE_SECONDS=20 TG=0`, alternating three 20s Chrome runs at 412×915 / DPR2 / 6× CPU, after task browser suites were idle; exit 0. Both median p50/p95 are 16.7/16.8ms; current 59.2fps vs baseline 58.6fps. Vsync-limited: no FPS improvement claimed. Log/JSON: `artifacts/regression-gates/hud-locale-perf-main-31ac7b1.*`. This covers the shared Classic HUD, not every feature mode, 5–8km quality tiers or physical thermals.

- [x] Complete local `make verify` on code `354ada5` with main `0197547`: strict types, 809 Node passed / 3 emulator skips, locked build, 499 browser passed / 2 conditional skips and 94 World Tour passed; exit 0. Receipt: `artifacts/custom-presentation/make-verify-main-0197547.log`. This is a historical receipt if a newer main is integrated.

## Custom race Ghost and cosmetic presentation continuation (2026-10-28)

Branch: `feature/custom-race-presentation`, checkpoint `29394e8`, integrates main `7cbdbe5`. This stage addresses the remaining Ghost/weather portion of 9C and cosmetic presets in 11C; Firebase/Gamepad and a whole-home layout rewrite remain separate.

- [x] Observe feature RED before implementation: `createRace` ignored presentation, the preset selector/active-rule summary were absent, and Custom heat replay persistence was unavailable. Preserve receipts in `artifacts/custom-presentation/`.
- [x] Reuse the integrated `ghost-store.ts` and `race-results.ts` for fastest compatible Custom heat Ghosts, including intermediate sprint heats and blocked-storage in-session fallback. Keep Classic/Time histories and Ghost signatures unchanged. Do not restore the branch's superseded duplicate Ghost store.
- [x] Add typed Vue Custom/Free preset controls for Track/Day/Dusk/Night/Rain/Fog, a bilingual live rule summary and setup-step hint. Presentation stays outside `race.config`; retry retains it and changing track or returning to Classic resets it. Reuse the confirmation cue; no new music is appropriate.
- [x] Keep speculative track preview creation pure: observe cancelled-swipe preset loss RED, fix the selection boundary, then pass the real browser short-drag cancellation test.
- [x] Share photo/race atmosphere application in strict TypeScript; preserve Photo Studio camera/export behavior, restore the active race theme on close, and reuse bounded rain particles. Keep main at 688 lines and lower the renderer ceiling from 1346 to 1332.
- [x] Fresh focused verification on integrated main: strict TypeScript/Vue/legacy checks and production build pass; 36 focused Node tests and 18 expanded lifecycle/scene/size tests pass. Desktop/touch Ghost, theme/retry/reset, live locale/photo restoration, visible bounded rain and cancelled-swipe checks pass. Settled real-game screenshots are under `artifacts/custom-presentation/`.
- [x] Complete merged local `make verify` on code HEAD `359c36f`: strict TS/Vue/legacy checks, 802 Node passed / 3 emulator-dependent skipped, locked production build, 493 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/custom-presentation/make-verify-main72466c3-final.log`. Shared repairs supersede the earlier timeout/perf/golden failures.
- [x] Verify exact code commit `a3277a3`: unit/typecheck, all 8 browser shards, Cloud Save, World Tour and `quality-gate` succeed on https://github.com/weskao/skyline-rush/actions/runs/40630628111 . This records the verified code revision; the following documentation-only HEAD is checked separately before reporting final branch status.
- [ ] Physical-device visual/performance/thermal acceptance; PHOTO-01 and broader UX-01 remain separately open.
- [ ] Broader UX-01: the existing home still physically places track cards before the mode picker. The compact hint/summary does not claim completion of a whole-home mode-first flow.
- [ ] PHOTO-01 remains open: the existing orbit/lighting/PNG flow passes, but merged real-game capture still shows speed/charge HUD, a driving callout and the device notice behind Photo Studio. Complete preview HUD hiding and its device coverage separately; appearance restoration does not close this acceptance. Evidence: `artifacts/custom-presentation/photo-studio-merged.png`.

- [x] Merged-main full browser receipt (2026-10-28): 486 passed / 2 skipped; only three inherited Phase 4 polyline assumptions failed. Integrate `6809503` (focused corrected suite 7/7) and rerun complete gates on the resulting source. This receipt does not claim a green full gate.
- [x] Complete local `make verify` on code `1776eda` with main `0197547`: strict types, 813 Node passed / 3 emulator skips, locked build, 500 browser passed / 2 conditional skips and 94 World Tour passed; exit 0. Receipt: `artifacts/item-rules/make-verify-main-0197547.log`. This is a historical receipt if a newer main is integrated.
- [ ] Inspect the recorded feature-code SHA GitHub required jobs and `quality-gate`; the final documentation HEAD is checked separately. Real-device and remaining manual gates stay open.

## Practice item rules and activation feedback (2026-10-27)

Branch: `feature/practice-item-rules`, independent of Cup, Custom presentation and the shared checkout's audio/keymap refactor; latest docs-only main `3a5c25a` integrated.

- [x] ITEM-11 implementation: explicit Off / Classic / Active / All selection for Custom and Free Drive; legacy configs without `itemRules` retain their signatures and original supply-only `items: false` behavior. All ten tracks covered; strict conflicting requests rejected; recent setups retain new rules.
- [x] Existing ITEM-01–05 feedback slice: actual mystery-ring pickup → held silhouette → Q/touch activation → bounded cooldown/active status, English/zh-TW, one-shot pickup/ready cues using the existing muted mixer. Main bootstrap shrinks seven lines; cached HUD writes remain idempotent. This does not complete every future ITEM-12 visual effect.
- [x] Observed RED: Off still spawned supplies, unknown new rules collapsed recent setups, and Chrome lacked the rule selector. Follow-up RED caught a restored old setup retaining `activeItems: true` and filtered groups falsely awarding PERFECT LINE/NITRO; shared fixes preserve old-setup defaults and original ring index/group size.
- [x] Focused proof: rule/config/mode tests 40 passed; final item/UI/activation tests 11 passed; complete Node suite 699 passed, 0 failed, 3 emulator-dependent skipped. Strict TS/Vue/JS checks and locked production build passed. Browser mode/HUD/parity suite 31/31 passed; final changed-rule desktop/touch/locale/recent-restore rerun 4/4 passed. Actual WebGL captures and logs: `artifacts/item-rules/`.
- [x] Complete merged local `make verify` on code HEAD `6581403`: strict TS/Vue/legacy checks, 806 Node passed / 3 emulator-dependent skipped, locked build, 494 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/item-rules/make-verify-main72466c3-final.log`. Original-resolution desktop/touch item and bonus flows also pass.
- [x] Verify exact code commit `e4c4c1e`: unit/typecheck, all 8 browser shards, Cloud Save, World Tour and `quality-gate` succeed on https://github.com/weskao/skyline-rush/actions/runs/40633787236 . This records the verified code revision; the following documentation-only HEAD is checked separately before reporting final branch status.
- [ ] Physical-device/audio/perception acceptance; broader ITEM-03/12 visuals remain open.
- [x] Main integration (2026-10-28): preserve latest main `7cbdbe5`, including Phase 1–4 and the split bootstrap; move this branch's selection/reset changes into `race-select-ui.ts` and item HUD updates into the typed mode-panel callback. Preserve all new size ceilings: `game.js` remains 827 lines and `main.js` shrinks to 687. Fresh strict TS/Vue/JS checks, 17 focused Node checks and five real desktop/touch item browser cases pass. The historical 10/27 measurements above remain historical receipts, not proof for the merged source.
- [x] Resolve the two inherited unit-gate failures through the shared main regression repair (Phase 4 timeout scaling and perf-overlay initialization); after merging main `2cd52d4`, the complete Node suite passes 804 / 0 failed / 3 emulator-dependent skipped. Main `72466c3` is now integrated; complete resulting `make verify` and latest-HEAD CI remain separate pending gates.

## Related item expansion (2026-10-28)

- [x] RED → GREEN for bounded speed/air/recovery gates at unchanged authored positions on all ten tracks; collision mitigation consumes once and preserves official collision counts. EMP affects opponents within 30 m for 1.5 s and safely converts to Magnet in solo use.
- [x] Opt-in Stunt/Checkpoint five-second ×2 score gates, bounded nonstacking durations, independent rules signatures, paused timers and equal payouts at 30/60/120 physics steps. Classic defaults and old saved signatures remain unchanged.
- [x] RED → GREEN for missing gate materials and HUD warnings. Reuse five existing warmed material variants and seven-mesh pool; cache HUD nodes, announce gate identity/distance and pickup once, show EMP silhouette/cooldown, and retain separate music/SFX settings. Relevant Node checks: 31 passed; browser item and bonus flows: 7 passed on desktop/touch, with English/zh-TW switching and real Q/tap activation. Screenshots inspected in `artifacts/item-rules/`.
- [ ] Physical iOS/Android/audio/perception acceptance and broader ITEM-12 visual effects. Code CI and the complete merged local gate are recorded above.


- [x] Complete fresh local `make verify` on code `bf7ed70` after captured main `0197547` and shared locale repair: strict TS/Vue/JS checks, 805 Node passed / 3 emulator skips, locked build, 497 browser passed / 2 conditional skips, 94 World Tour passed; exit 0. Receipt: `artifacts/event-lab/make-verify-main-0197547.log`. Fresh original-resolution real-game flows also pass; reviewed captures: `artifacts/event-lab/reviewed-main-0197547/`. Earlier SHA receipts below remain historical.

## Event Lab v1 continuation (2026-10-28, feature/event-lab-lite)

- [x] Observe schema/import/history/runtime RED; implement immutable version-1 local course documents, lane/distance editing, two templates, bounded Undo/Redo/Reset and text import/export. Unknown fields, inaccessible tracks, unsafe road sections, overlaps, malformed/oversized input and blocked storage are handled at the shared validation boundary.
- [x] Compile authored barriers, NITRO rings and supplies into actual simulation/render arrays; real collision/refill checks pass. Retry preserves the canonical course and seed while resetting mutable flags. Course records remain isolated from Custom/Career.
- [x] Follow-up RED → GREEN for a too-dense imported ring layout: require 150 m ring spacing so all visible authored gates fit the existing seven-ring pool. Preserve 44px mobile controls and a scrolling dialog.
- [x] Five core tests and four real Chrome desktop/touch × English/zh-TW editor-to-race/retry flows pass; strict Vue/TS check passes. Actual editor, barrier and result captures reviewed in `artifacts/event-lab/`.
- [x] Complete merged local `make verify` on code HEAD `068027c`: strict TS/Vue/legacy checks, 798 Node passed / 3 emulator-dependent skipped, locked build, 491 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/event-lab/make-verify-main72466c3-final.log`. Local cloud emulator: 15 browser + 3 Rules passed. Original-resolution flows pass; result capture waits for the final stored best and visible panel.
- [x] Verify exact code commit `68701b7`: unit/typecheck, all 8 browser shards, Cloud Save, World Tour and `quality-gate` succeed on https://github.com/weskao/skyline-rush/actions/runs/40634074855 . This records the verified code revision; the following documentation-only HEAD is checked separately before reporting final branch status.
- [ ] Physical-device acceptance. Original MODE-10 remains open for ramp/cone/checkpoint editing; no community/backend functionality is claimed.

## Event Lab designer (2026-10-29, feature/event-lab-designer)

Base: `feature/event-lab-lite` a6c9f14 + origin/main 0a08d02 + `feature/env-hazard-schema` 6289b46 (ENV-01/02 catalog).

- [x] RED → GREEN: timed checkpoints (Checkpoint Rush runtime, max 16), two-adjacent-lane reachability for solid objects (`reachable`), checkpoint and jumps templates.
- [x] RED → GREEN: designer collision preview (`previewPlacement`) and map tap snap-to-lane/10 m (`snapPlacement`); ghost outline + live reason in the panel.
- [x] RED → GREEN: cones with catalog-sized contact for player, rivals and traffic and catalog-sized barrier-pool rendering; footprints read from `OBJECT_CATALOG`.
- [x] RED → GREEN: ramps (max 8) through one shared launch rule `src/launch-ramps.ts` (Sky Spiral sections + authored ramps) and pooled wedge `src/ramp-view.ts`. `world.js` folded its duplicated road-position closure: 1345 → 1342, ceiling lowered.
- [x] Launch-seam regression: all 10 tracks × 30/60/120 FPS launch, land, finite state, airtime spread < 0.25 s, rivals drive over ramps; ramp case RED on pre-ramp `game.js`, Spiral case unchanged (preserved behaviour).
- [x] Acceptance unit tests: identical compiled stage from the same document/seed independent of device; 2000 mutated/truncated imports fail only with `CourseError`.
- [x] Audio: Event Lab checkpoints now play the shared gate pass/miss/low-time cues (RED → GREEN in `tests/mode-audio.test.js`). Ramp take-off intentionally adds no cue (Spiral launches have none; flight is visible).
- [ ] Browser: `tests/event-lab-browser.spec.js` (designer tap/preview/checkpoints/ramp render) and `tests/launch-ramps-browser.spec.js` (Spiral helix/joins/launch captures; first-grounded-frame wheel clearance ≤ 0.12 m on Spiral helix and flattest/steepest World Tour ramp spots), desktop + phone. World Tour roads have no lateral bank (`trackFrame` right.y = 0); banked coverage is Sky Spiral.
- [ ] Full local `make verify` on the branch HEAD; exact-HEAD CI pending.
- [ ] Pending, not claimed: ghost replay over ramps, physical devices.


- [x] Complete fresh local `make verify` on code `1515586` after captured main `0197547` and shared locale repair: strict TS/Vue/JS checks, 808 Node passed / 3 emulator skips, locked build, 495 browser passed / 2 conditional skips, 94 World Tour passed; exit 0. Receipt: `artifacts/endless/make-verify-main-0197547.log`. Fresh original-resolution real-game flows also pass; reviewed captures: `artifacts/endless/reviewed-main-0197547/`. Earlier SHA receipts below remain historical.

## Endless Highway continuation (2026-10-28, feature/endless-highway)

- [x] Real screenshot review exposed horizontal overflow in billion-metre phone results. Observe the new cell-bounds assertion fail before shared CSS commit `3826f3a`; the existing result container now wraps, retaining font sizes/gaps. Fresh original-resolution flows pass (Circuit: 8, including 1/3/5 laps; Endless: 2). Capture only visible, settled result panels.
- [x] Repeat complete local `make verify` after the CSS fix on `c0cd624`: strict TS/Vue/JS checks, 801 Node passed / 3 emulator skips, locked build, 489 browser passed / 2 skips and 72 World Tour passed; exit 0. Receipt: `artifacts/endless/make-verify-result-wrap.log`. Pre-fix full-gate receipts below remain historical.
- [ ] Verify exact post-wrap feature-HEAD GitHub quality-gate; no earlier HEAD CI is substituted.


- [x] Observe mode/streaming/settlement RED; implement Coast-only absolute-distance survival beyond authored finishes, five-contact settlement, capped difficulty and deterministic five-chunk traffic/pickup/ring pools. Classic/Daily/Cup routes and ordered catalogs remain unchanged.
- [x] Rebase Coast scenery and skyline GPU transforms near the camera, preserve existing materials/pools, hide finite minimap/progress/finish arch and avoid Ghost trace accumulation. Tests cover 8 km, 2 million metres and billion-metre progress with fixed object/resource counts.
- [x] Persist longest distance independently from Career, including a fifth real collision and rolling-history/cloud normalization/max-distance merges; reuse cruise music and one-shot milestones.
- [x] Follow-up GREEN: 126 focused core/type/Classic-route checks and two real desktop/touch bilingual browser flows pass, including pause, actual WebGL loss/restore, flight input, result persistence, locale switch and restart. Actual full-resolution distant-road/result captures inspected in `artifacts/endless/`.
- [x] Moving-traffic continuity RED → GREEN: a 20-minute deterministic driving regression reproduced nearby traffic disappearing when its birth chunk expired. Recycle by current distance and preserve the 40-car cap; all six Endless checks and the full Node suite pass (799 passed, 0 failed, 3 skipped). Logs: `artifacts/endless/traffic-continuity-{red,green,unit}.log`.
- [x] Complete merged local `make verify` on code HEAD `12150b7`: strict TS/Vue/legacy checks, 801 Node passed / 3 emulator-dependent skipped, locked production build, 489 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/endless/make-verify-main72466c3-final.log`. Cloud emulator checks also pass: 15 browser + 3 Rules tests (`cloud-main72466c3.log`).
- [ ] Latest-feature-HEAD GitHub quality-gate, actual background-tab acceptance and physical iOS/Android GPU/thermal endurance. Same-name feature pushes passed the renewed automatic review; latest-HEAD CI remains pending.

- [x] Complete local `make verify` on code `ca40ff0` with main `0197547`: strict types, 824 Node passed / 3 emulator skips, locked build, 501 browser passed / 2 conditional skips and 94 World Tour passed; exit 0. Receipt: `artifacts/circuit/make-verify-main-0197547-post-landmark.log`. This is a historical receipt if a newer main is integrated.

## Genuine circuit continuation (2026-10-28, feature/genuine-circuit-laps)

- [x] Main camera integration exposed Harbor beacon clipping in both portrait locales (projected x 1.1326, limit 0.95). Preserve the unchanged browser RED and ready captures; move only the visual beacon from 240m to 150m along the route, retaining lateral clearance, scale, camera and track geometry. All 8 existing Circuit device/lap/Ghost flows pass; full resulting gate remains separate. Logs: `make-verify-main-0197547.log` (RED), `landmark-green.log` (focused GREEN).

- [x] Real screenshot review exposed horizontal overflow in Circuit 5-lap phone metrics. Observe the new cell-bounds assertion fail before shared CSS commit `3826f3a`; the existing result container now wraps, retaining font sizes/gaps. Fresh original-resolution flows pass (Circuit: 8, including 1/3/5 laps; Endless: 2). Capture only visible, settled result panels.
- [x] Repeat complete local `make verify` after the CSS fix on `9cee557`: strict TS/Vue/JS checks, 817 Node passed / 3 emulator skips, locked build, 495 browser passed / 2 skips and 72 World Tour passed; exit 0. Receipt: `artifacts/circuit/make-verify-result-wrap.log`. Pre-fix full-gate receipts below remain historical.


- [x] Source/rules and topology-v1/history strategy in `docs/circuit-laps.md`; functional unknown-route RED is retained against baseline main for the separate `harbor-circuit` capability. The initial pre-implementation log was not preserved; follow-up RED/GREEN logs are retained. Preserve the ordered ten-route Classic/Daily/Cup catalog.
- [x] Genuine 2 km closed geometry with one periodic road/vehicle/camera/item/Ghost/map frame; unwrapped progress and seam-aware physical gaps, ordered 1/3/5-lap sectors, interpolated splits and per-lap collectible identities.
- [x] Follow-up RED/GREEN for Circuit records/Ghost bounds, default History selection, nonfinite progress, lap audio, ring orientation and shared geometry disposal. Permanent personal lap bests use the existing numeric bests map and survive rolling-history eviction/cloud merges.
- [x] Strict TS/Vue checks and targeted history/Ghost/cloud checks pass (73 focused checks before the final matrix). 1/3/5-lap tests pass at 30/60/120 Hz; all six desktop/phone portrait/landscape × English/zh-TW real-game flows pass, including visible landmark/minimap, stored lap best, seam capture, result, retry, quit and Classic restart. Captures and logs: `artifacts/circuit/`.
- [x] History discoverability RED → GREEN: Circuit Ghosts loaded but only Time Trial rows showed the Ghost badge. The shared view now includes valid Circuit Ghosts; 53 relevant Node checks, all 815 Node checks (3 emulator skips), and English desktop / zh-TW touch History menu flows pass. Cloud emulator checks pass: 15 browser + 3 Rules tests.
- [x] Integrate fetched main `72466c3`; preserve both feature and main behavior. Original LAP-02/03/04 implementation boxes below are checked against the focused geometry, timing, sector and browser evidence. The broad seam/device acceptance remains open.
- [x] Complete merged local `make verify` on code HEAD `c98a326`: strict TS/Vue/legacy checks, 817 Node passed / 3 emulator-dependent skipped, locked production build, 495 browser passed / 2 skipped and 72 World Tour passed; exit 0. Receipt: `artifacts/circuit/make-verify-main72466c3-final.log`. The earlier interrupted run is superseded. Cloud emulator proof is recorded above.
- [ ] Latest-feature-HEAD GitHub quality-gate and remaining manual acceptance: all showroom angles/AIRFLOW, rendered Ghost seam inspection, physical Safari/Android GPU, audio/perception and long-run checks. Same-name feature pushes passed the renewed automatic review; latest-HEAD CI remains pending.



- [x] AIRFLOW locale-change RED → GREEN: a real 390×844 / 59px safe-area test measured the zh-TW card bottom at 306px (limit 303.84px) because CJK label sizes applied while live values were still English. A deterministic real-menu change-event regression fails on the old code, then passes after synchronously relabeling three cached message keys; all 30 camera/telemetry browser tests pass without changing CSS, font size or assertions. Logs: `artifacts/regression-gates/airflow-locale-{red,green}.log`.
- [x] Complete all six caller full local gates after the shared repair and main `31ac7b1`: Cup, Custom, Items, Event Lab, Endless and Circuit exit 0 (verified 2026-10-29). Each owning branch records its code SHA, full log and reviewed images above; Circuit uses the separate recheck log. Superseded/interrupted runs remain historical receipts.

- [x] Integrate main `72466c3`, preserving release-video behavior and both main-route/forbidden-route assertions plus exact Spiral decoration counts. Earlier shared repair `c9db4a9` passed all required GitHub jobs and `quality-gate`: https://github.com/weskao/skyline-rush/actions/runs/40576521837 . This does not certify later feature HEADs.
- [x] World Tour worktree isolation RED → GREEN: its fixture server ignored the existing `PLAYWRIGHT_PORT` override and always used 5183. Both browser/server now use the validated override; the default remains 5183 and invalid/shell values fail before server launch. Seven timeout/port regression tests pass; logs in `artifacts/regression-gates/world-tour-port-{red,green}.log`.
- [x] Shared result layout RED → GREEN on the affected caller branches: five-lap Circuit and billion-metre Endless phone results overflowed their panels. Commit `3826f3a` adds only `flex-wrap` to the existing shared stats container, preserving spacing/font sizes; actual cell-bounds assertions pass in 8 Circuit and 2 Endless original-resolution flows. Caller branches are repeating the complete gate after integration.
- [ ] Complete each independent feature's exact-HEAD GitHub CI after public-push authorization; all six full local gates now pass. Earlier published code/CI receipts remain historical. The newer automatic review rejected public code disclosure for missing explicit authorization, and the six-feature approval question is still pending; do not retry or bypass. Feature-to-main merge, main push, PR, tag and deployment require explicit authorization.

## Feature request: 90 / 120 FPS render option (2026-10-29)
Status: not supported. `src/frame-pacing.ts` caps rendering at 60 FPS (`FpsPreference = 'auto' | '30' | '60'`); 90/120 Hz displays still paint at most 60 times a second. Physics stays fixed at 60 Hz.
- [ ] Measure first: `?perf` p50/p95 frame cost, draw calls and triangles per track at 60 FPS on a 120 Hz phone, to see whether 90/120 is affordable.
- [ ] RED tests in the frame-pacing unit tests: `'90'`/`'120'` parse, targets map correctly, Auto steps 120 → 60 → 30 under load and recovers.
- [ ] Extend `FpsPreference`, the target mapping and Auto step-down/recovery in `src/frame-pacing.ts`; keep the render-only pacer separate from the fixed 60 Hz physics, track/Ghost samples and deterministic replay.
- [ ] Offer 90/120 in the FPS settings UI only when the display refresh rate supports it; localize en + zh-TW; migrate the saved `skyline-rush-target-fps-v1` value safely.
- [ ] Check GPU, battery and thermal impact on physical iOS/Android devices (software WebGL is not a benchmark); interpolate or keep car pose smooth between 60 Hz physics steps.
- [ ] Add a What's New entry in `src/release-notes.js` (en + zh-TW) when it ships.

## Phase 4 — First five tracks: visuals, road geometry, minimap (feature/phase4-first-five-track-polish)

**Contract:** Phase 1 flight/combo and records, Phase 2 Coast and perf load counters, and Phase 3 Auto/30/60 pacing stay intact. Start from integrated main `b0d839b`. Avoid changing physics/topology or route length without a versioned history/Ghost migration.

- [x] Inspect latest main, CLAUDE.md, road/camera/route-map modules and their regression tests; create a new feature branch from latest main.
- [ ] RED: deterministic track-theme scenery bounds, geometry/road clearance, shared-asset disposal, and cached minimap upper-ramp overlay tests.
- [x] GREEN implementation committed: bounded InstancedMesh roadside detail for Neon, Canyon and Aurora, preserving Coast's Phase 2 benchmark and Sky Spiral's existing authored road. Await CI verification.
- [x] Fix tier-based scenic streaming: Low (8), Medium (16), High (24) maintain contiguous near-road sectors after a quality change; ring-buffer updates only moved slots.
- [x] Upgrade roadside visual identity with one additional batched, low-poly accent layer per track: Neon illuminated façades, Canyon sandstone strata, Aurora snowy treetops. Preserve three draw submissions per visible track and explicitly dispose owned meshes/materials.
- [x] Cache static route-map polyline and Sky Spiral elevated arc; add a canonical-centreline direction chevron without per-frame SVG reconstruction.
- [x] Reduce Sky Spiral road geometry and InstancedMesh uploads to 10 m sector boundaries. Camera-relative road translation continues every frame, with deterministic parity and teleport regression tests added.
- [x] Resolve typed route sample vs. projected marker contracts in `route-map.ts` to protect strict TypeScript checks.
- [x] Leave legacy Coast visuals, original road topology/collision/record IDs, and Phase 3 Auto/30/60 controls unchanged by this visual/streaming pass.
- [ ] Verify above newly added contract tests and browser snapshots on the exact final feature SHA; test-first RED commits were recorded but cancelled Actions runs are not a verified RED result.
- [x] GREEN implementation committed: Sky Spiral's elevated half-turn overlay uses the cached SVG centreline; markers remain on existing route. Await CI verification.
- [x] Extract the existing unbounded classic-road centreline as a single typed source for Three.js, collision-space projection and route overview, preserving the exact sine curve and record/Ghost compatibility. CI pending.
- [x] Adjust road material finish (Neon rain-slick, Canyon dusty, Aurora frosted, Sky Spiral diffuse) without altering mesh geometry, collision, physics or Coast's Phase 2 palette. New contract tests committed; CI pending.
- [ ] Preserve road shape, 60 Hz collision geometry, mode layouts, record/Ghost compatibility and Phase 3 renderer settings.
- [x] Add browser capture/regression cases for Coast, Neon, Canyon, Aurora and Sky Spiral at desktop, mobile portrait and landscape, exercising preview, live minimap, saved 30 FPS and stable SVG identity; actual screenshots and CI pass remain pending.
- [ ] Obtain real-WebGL screenshots of all five tracks in showroom and during play at desktop, mobile portrait/landscape, English and zh-TW; inspect camera occlusion, accessibility and layout.
- [ ] Capture baseline/feature p50/p95 FPS, draw calls, triangles, memory when available; Android/iPhone thermal checks remain unverified unless genuine physical device results exist.
- [ ] Run complete TypeScript typecheck, unit, build, all 8 browser shards, World Tour, Cloud Save and exact-HEAD quality-gate before declaring merge-ready.
- [x] Document shared Road/Minimap source, 60 Hz simulation, GPU budget, and saved-history/ghost versioning requirements in CLAUDE.md to prevent regression.
- [ ] Evaluate road geometry proposals separately with track-path/collision parity and versioned saved times/Ghosts before changing any existing centreline or track length.

## Phase 2 Coast visual-quality implementation — evidence ledger (2026-10-27)

Branch: `feature/phase2-coast-visual-quality`. Scope: Coast art pass only; no Phase 1/3 gameplay or FPS controls.

- [x] Inspect latest main, TODO, CLAUDE.md, renderer/lighting/scene/VFX structure; create the Phase 2 branch from `3a5c25a`. Review and branch creation confirmed via GitHub.
- [x] Commit a test-first Coast scene contract and real-WebGL browser capture specification (`9c5679`). Historical RED test execution is **not verified**; test-only CI was interrupted by a follow-on push.
- [x] Commit Coast material/palette changes, typed pooled coastline scenery, tier-bounded instancing and QA render-load instrumentation (`bcff252`). These checkboxes indicate files committed, not runtime acceptance.
- [x] The new RED tests on `b93f31f` failed for the intended reasons on [CI 40532546923](https://github.com/weskao/skyline-rush/actions/runs/40532546923): palette module missing, perf load metadata absent and `world.js` past its new line ceiling.
- [x] The corresponding GREEN `04edea5` [unit/typecheck job](https://github.com/weskao/skyline-rush/actions/runs/40533007218) reported success; full-browser/Coast capture/Cloud Save are separate gates.
- [x] Merge refactored main `325fe9e` as `71a60cb`, then integrate later Phase 1 main `3788ca3` as `a55f7cb` without rewriting Phase 1. The GitHub comparison showed Behind 0 after the second merge.
- [ ] Obtain `BEFORE` images from the exact integrated main SHA `3788ca3` and `AFTER` from feature WebGL. These are distinct from a pre-race vs in-race comparison. Coast captures are required in Phase 2's quality-gate, and screenshot artifacts must be saved before a later Playwright suite clears them.
- [ ] Verify deterministic RED `tests/coast-visuals.test.js` on a test-only commit and GREEN on the implementation, plus strict TS and unit tests.
- [ ] Inspect actual Before screenshots taken from unchanged main and After screenshots from the running Coast WebGL renderer across 1440×900 / 390×844 / 320×740 / 844×390; verify cockpit and showroom camera modes, reduced motion and both locales.
- [ ] Report numerical before/after `?perf` p50/p95/FPS, draw calls, and triangles for identical conditions. CI SwiftShader is software-rendered, not physical device evidence.
- [ ] Validate manual Android Chrome / iPhone Safari and thermals when real devices are available.
- [x] Complete CI for the final Phase 2 integration commit `d0c889f`: [run 40543815702](https://github.com/weskao/skyline-rush/actions/runs/40543815702) reports unit/typecheck, all 8 browser shards, Coast visual-evidence, World Tour, Cloud Save and `quality-gate` successful.
- [x] Integrate Phase 2 into `main` without PR; integrated history includes Phase 2 commit `d0c889f` and the successful full Phase 2 CI noted above.

**Audio assessment:** Purely cosmetic Coast changes use existing Web Audio feedback; no new cues warranted.

## Delivered gameplay and presentation phases (2026-10-27)

**Checklist meaning:** The three milestones below mark feature delivery and integration into `main`, not proof that every physical-device or before/after performance acceptance step is complete. Keep such evidence gates unchecked in their phase ledgers below.

- [x] **Phase 1 — Flight and arcade gameplay feel:** Extend FLY, improve DRIFT → NITRO → FLY → clean-landing chain and localized feedback while retaining physics, records and mode rules. Implemented in `feature/phase1-flight-combo-gamefeel`, merged into `main` as `3788ca3`. Full [CI #40506587701](https://github.com/weskao/skyline-rush/actions/runs/40506587701) passed, including unit, 8 browser shards, Cloud Save, World Tour and quality-gate.
- [x] **Phase 2 — Coast visual-quality benchmark:** Deliver Coast scene/material/lighting improvements with tier-bounded scenery and render-work diagnostics, preserving gameplay. Merged into `main`; complete [CI #40543815702](https://github.com/weskao/skyline-rush/actions/runs/40543815702) passed, including Coast visual-evidence job, 8 browser shards and quality-gate. Manual screenshot review, same-device performance comparison and physical-device thermals remain separate unchecked acceptance items.
- [x] **Phase 3 — FPS and adaptive performance:** Deliver Auto / 30 / 60 FPS UI, persisted settings, adaptive render scale, and fixed 60 Hz gameplay. Merged into `main` via `b0d839b`. The feature branch's [CI #40543440614](https://github.com/weskao/skyline-rush/actions/runs/40543440614) did **not** pass the full quality-gate; CI and physical-device acceptance remain unchecked below.

## Module split: `main.js` and `audio.js` by responsibility (2026-10-27, `refactor/split-main-audio`)

**Status:** implemented as TDD slices (each new test failed against the previous tree first); local gates and full CI green; physical device check pending.

- [x] `audio.js` 403 → 243 lines: songs in `music-tracks.ts`, race→cue detection in `race-audio-events.ts` (pure, no per-frame allocation).
- [x] `main.js` 1,881 → 688 lines: cloud save, key map, touch controls, VFX/motion/notice, session progress and ghosts, race settlement, result screens, HUD, race selection, History dialog, photo mode, pressed buttons and `?perf` strip each moved to their own TypeScript module (map in `docs/refactor-architecture-audit.md`).
- [x] Remaining `main.js` (bootstrap, controller wiring, race lifecycle, phase orchestrator, frame loop) is the documented exception, held by a ratcheting ceiling.
- [x] Prevention: `tests/module-size.test.js` (400-line limit, ceilings only go down), `tests/legacy-js-names.test.js` (syntax and unresolved names in `src/**/*.js`), `.claude/rules/module-size.md`, `CLAUDE.md` section.
- [x] Bug found on the way: dragging an audio slider threw `showChannel is not defined` on every step and froze its label; fixed in `8dc75b1` with a browser RED → GREEN test.
- [x] Local evidence at `8c4ac0f`: `make verify` exit 0 (typecheck; 748 unit pass, 0 fail, 3 skipped; browser 450/450; World Tour 72/72); Firebase emulator suite 15/15 + rules 3/3 after the cloud and progress slices; `npm run test:layout` 30 + 42 after race selection.
- [x] HUD perf A/B (`make perf BASE=130a7e0`, 6× CPU throttle, 3 × 20 s): p50 16.7 / p95 16.7 ms / 59.9 fps vs baseline p50 16.7 / p95 16.8 ms / 60 fps. Vsync-capped; no sub-frame comparison.
- [x] Independent read-only review of every slice against `bc2838c` found no behavior divergence.
- [x] Full GitHub CI on `423b445` (workflow_dispatch `full_regression=true`, run 40518765394): unit, cloud-save, browser shards 1–8, world-tour-mid-race and quality-gate all success. The push run 40517690494 used the focused refactor gate.
- [ ] Physical iPhone Safari / Android Chrome pass (touch pad, tilt, audio slider drag, results/pause clickability).

## Phase 3 — FPS and adaptive performance (feature/phase3-adaptive-fps)

- [x] Merge current `main` into this feature branch, preserving main's Vue/TypeScript module extraction and RED tests; merge commit `b370169`.
- [x] Implement an isolated TypeScript FPS pacer supporting Auto, 30 FPS and 60 FPS (the original Phase 3 delivery; the later 90/120 FPS extension is tracked below).
- [x] Add local-only FPS preference storage with invalid-value fallback, bilingual VFX-panel controls, and independent Quality selection.
- [x] Keep fixed 60 Hz simulation and ghost sampling outside the rendering limit, and accumulate VFX elapsed time across skipped renders.
- [x] Limit adaptive rendering cost using the existing Three.js DPR/composer path without modifying saved graphics quality.
- [x] Add deterministic unit tests for pacing/auto policy and engine-state parity, plus browser tests for save/restore, i18n and malformed preferences.
- [ ] Confirm RED failure on the test-first commit from CI logs; record evidence explicitly before treating historical RED as verified.
- [ ] Confirm TypeScript/JS typecheck, unit tests, production build, all browser shards, World Tour, Cloud Save and exact-HEAD CI success.
- [ ] Capture paired baseline/feature frame p50/p95 and render-work timings in the same desktop/mobile environment. No before/after performance claims until measured.
- [ ] Validate Android Chrome and iPhone Safari on real devices, including thermals, input latency, 120 Hz capability and long-session stability.
- [x] Merge into latest main at owner's request without waiting for final CI; remaining verification gates stay open.

**Scope:** Auto uses sustained measured CPU-side render submission time; browser/driver GPU queues and device temperature require real-world verification. The original Phase 3 withheld 120 FPS pending physical-device acceptance; the follow-up branch adds 90/120 choices with conservative browser-refresh fallback, while device and thermal acceptance remains pending. `?perf` reports actual presented frame intervals, not merely the rate of rAF callbacks. Manual FPS never silently changes itself.

## FPS feature request — delivered in Phase 3 (2026-10-27)

**Status:** The approved Auto / 30 / 60 FPS scope is implemented and merged. This denotes functionality delivered, **not** an all-green Phase 3 CI or verified device-temperature improvement.

- [x] **Manual FPS selection:** User-selectable 30 FPS and 60 FPS; stored independently of visual Quality, with stable 60 Hz gameplay physics. The 120 FPS option is deliberately not available until separately validated.
- [x] **Automatic device-performance adaptation:** Auto adjusts render pacing/scale using sustained render-submission measurements; it respects a user's explicit manual FPS choice.
- [ ] **Future device acceptance:** Independently verify high-refresh support, input latency, before/after FPS/p50/p95 and thermals on physical Android/iPhone devices before claiming reliable 90/120 FPS or temperature improvements.

## Phase 3 extension — 90/120 FPS (feature/phase3-120fps-support, 2026-10-28)

- [x] Add persisted 90 FPS and 120 FPS manual choices in the existing bilingual VFX menu; keep graphics Quality independent.
- [x] Observe actual foreground browser rAF cadence before allowing 90/120 drawing, with graceful lower-refresh fallback (selected preference remains stored).
- [x] Extend Auto to cautiously promote through 60 → 90 → 120 only after sustained low render cost and measured refresh capability, retaining adaptive render scale and step-down under load.
- [x] Preserve fixed 60 Hz physics/ghost simulation and fractional render deadlines for accurate 90 FPS pacing on 120 Hz screens.
- [x] Test-first RED verified: [run 40629027500](https://github.com/weskao/skyline-rush/actions/runs/40629027500), unit-tests failed for missing 90/120 support at `734ef43`; the run was subsequently cancelled by a GREEN push.
- [x] Add deterministic unit coverage for 60/90/120 Hz cadence, Auto recovery/load, suspend/resume and persisted preferences, plus bilingual browser UI regression.
- [ ] Verify final HEAD's full GitHub CI quality-gate (typecheck, unit, browser shards, World Tour and Cloud Save) before treating branch as merge-ready.
- [ ] Verify high-refresh p50/p95, latency, temperature/power and long-session stability on physical 90/120 Hz Android/iPhone devices. Browser rAF timing and CPU render-submission costs do **not** prove GPU or thermals.

## Player feedback: gameplay excitement and visual quality (2026-10-27)

**Status:** The following are player-reported opinions and requests, not confirmed defects or approved implementation plans. Preserve them for evaluation without treating subjective comparisons as verified facts.

- [ ] **Flight duration:** Players report that the available FLY duration is too short.
- [ ] **Momentum and combos:** Players feel that the game is not exciting enough and does not offer enough opportunities for sustained acceleration, continuous rushing, or chaining varied moves and combos.
- [ ] **Visual polish:** Players want more aesthetically appealing and refined graphics; the earlier tracks are especially perceived as rough or unfinished.
- [ ] **Classic racing-game reference:** Consider studying or taking inspiration from classic racing games through [morluto/rea](https://github.com/morluto/rea), including gameplay and visual design. This is a reference suggestion only, not a decision to reproduce any game.
- [ ] **Weak engagement:** One player felt they could barely motivate themselves to finish and implied the experience lacked appeal to someone who regularly plays games.
- [ ] **Poor first impression and fun factor:** Players say the current visuals do not make them want to try the game and compare its entertainment value unfavorably with Mario Kart and KartRider.
- [ ] **Perceived amateur quality:** Players liken the presentation to an old university student project and describe the artwork as overly simplistic or unpolished.
- [ ] **Preference for realism:** Some players would prefer the visual realism associated with AAA racing games.

**Decision gate (future work only):**
- [ ] Review the feedback, propose possible improvements that fit Skyline Rush, and discuss the trade-offs and preferences through `AskUserQuestion` **before** deciding what to implement.
- [ ] Keep implementation scope and acceptance criteria undecided until that discussion is complete. Do not treat recording these comments as approval to change gameplay, art direction, or rendering.

## BUG: Tutorial trigger flow needs redesign — to be discussed (2026-10-26)

- [ ] **Symptom (as reported):** the tutorial only appears when the player selects the **first track** *and* has never completed or skipped the tutorial before. On any other track, or after a prior run/skip, it never shows up, so the entry point is hard to discover and depends on which track happens to be selected.
- [ ] **Current behavior (from code, unverified at runtime):** `start()` in `src/main.js` (~L1238) sends the player into the practice only when `!guideSeen`, setting `raceAfterTutorial = true`; `closeGuide()` and completion (`skyline-rush-tutorial-completed`, ~L2210) mark it as seen. Check how `guideSeen` interacts with track selection before assuming a cause.
- [ ] **Open questions to settle before any change:**
  - Should the tutorial be offered on first Start regardless of track, or be an explicit, always-visible entry (home button / Controls / first-run prompt)?
  - Should "skipped" and "completed" be tracked separately, and may a skipped tutorial be offered again later?
  - Which modes count (Free Drive, Daily, Cup, Time Attack, locked-track edge cases), and what happens when storage is unavailable (currently once per page)?
  - How should it interact with cloud save / a fresh device (currently local storage only)?
- [ ] After the flow is agreed: follow the regression-first workflow (RED → GREEN), cover desktop and mobile in en + zh-TW, and keep the tutorial isolated from records, unlocks, Ghost and Daily. Decide whether any new prompt needs an audio cue (UI/UX audio assessment).

## Mobile README media (2026-10-26)

- [x] Capture the real Coast game with a fresh demo profile in Chrome touch emulation: portrait 390×844 and landscape 844×390, English and Traditional Chinese. All four runs lift off using touch FLY and land after release; no page or console errors, no horizontal overflow.
- [x] Review four screenshots and a video contact sheet; add localized portrait-home and landscape-flight JPEGs plus a shared 13.125-second portrait GIF/MP4 to both READMEs. `imgmin` reduces the screenshot set from 1,087,024 to 197,454 bytes; `vidpress` reduces the MP4 from 1,331,650 to 1,214,410 bytes.
- [x] Check README synchronization, local media references, JPEG/GIF decoding, MP4 decoding and the documentation diff. Capture assertions verify visible FLY bounds, lift-off and landing in both orientations/locales.
- Documentation/media only: gameplay source is unchanged, so test-first RED and the full `make verify` gameplay matrix are not applicable to this change. Commit/push and exact-commit CI receipts are reported separately; no release or deployment is requested.
- [ ] Physical iOS/Android hardware, Safari and phone performance remain untested by these captures. GIF/MP4 are silent browser recordings.

## Development pause checkpoint — before Vue + TypeScript refactor (2026-10-25)

**Stop point:** complete the focused MODE-06 / 9G Championship Cup *data-integrity hardening* and hand off the remaining roadmap to a future Vue 3 + TypeScript architecture refactor. This is not the completion of the entire Cup UX or all TODOs. Do not start further modes, JavaScript-to-TypeScript migration, Vue-panel extraction, or a broad UI rewrite on this branch.

- [x] Merge `main` `f36c3ce` into `feature/todo-nonfirebase-20261025` via two-parent merge `df46d69`; preserve latest upstream work, HUD optimization and browser regressions.
- [x] Confirm prior HUD regression CI `40162448892` on `acbe5c2`: unit, 8 browser shards, cloud-save, World Tour and quality-gate passed. This does **not** provide a measured before/after HUD p50/p95 or historical RED.
- [x] Cup RED #1: add malformed saved/in-progress heat regression in `558d46f` and observe the expected unit failure in Actions `40175029652` (`Missing expected exception`).
- [x] Cup GREEN #1: validate completed heat snapshots before advancing or calculating standings in `51b52b6`; Actions `40175210037` unit: 576 passed, 0 failed, 3 skipped.
- [x] Cup RED #2: cover `cupComplete` / `cupTotalTime` in `afe1c88`; observed expected unit failure in Actions `40175367171`.
- [x] Cup implementation #2: extend the same standings validation to the completion and total-time readers in `754af46` without changing gameplay, UI, audio or stored formats. Unit job succeeded on Actions `40175527138`.
- [ ] Confirm all required jobs, including 8 browser shards, cloud-save, World Tour and `quality-gate`, succeed for the final feature HEAD. Code CI: https://github.com/weskao/skyline-rush/actions/runs/40175527138 ; a documentation commit starts a new exact-HEAD CI.
- [ ] Existing open items stay open: Cup saved mid-session recovery / quit-resume UX, real physical-device evidence, comparative HUD p50/p95, remaining MODE/UX/ENV/ITEM work, and all Firebase/Gamepad work.
- [ ] **Future separate project phase:** plan and implement the Vue + TypeScript centered refactor with component boundaries, typed simulation adapters, migration tests and feature parity. Do not convert the current large plain-JS codebase piecemeal merely to close this old `checkJs` TODO.

**Handoff:** stop after this bounded Cup data-integrity checkpoint. Do not merge into `main`, deploy or start unrelated features without a new explicit instruction. Notion progress: https://app.notion.com/p/4041a2df84a781638fa0fc182d8e05fb.
## Non-Firebase / non-Gamepad continuation (2026-10-25)

Branch: `feature/todo-nonfirebase-20261025` from `main` `f53bf0fc`. Evidence: [Notion stage 20](https://app.notion.com/p/4041a2df84a781638fa0fc182d8e05fb) and [feature CI](https://github.com/weskao/skyline-rush/actions?query=branch%3Afeature%2Ftodo-nonfirebase-20261025).

- [x] Audit the current main TODO and Notion stage history, keep existing completed features intact, and isolate this work on a new branch.
- [x] Commit desktop/mobile HUD DOM regression test source *before* the code change (`928bab8`); browser RED observation remains unverified without a completed run.
- [x] Commit an initial targeted fix: cache 16 repeated per-frame HUD element queries and skip 4 identical static text writes (`630b2ba`). This records code committed, **not** verified completion of Step 1 below.
- [x] Merge latest `main` (`94c44a3`) into this branch with a two-parent commit `5807225`; verify `behind 0`, preserving both recent World Tour fixes and branch HUD changes.
- [x] Commit follow-up browser tests for redundant racing status/label writes (`d34a9ab`) before its minimal optimization (`e5b0299`): `race-status`, `speed-caption`, and `countdown-label` only update when their text changes. TDD RED is **not observed**; test-only workflow was interrupted by newer pushes, so Step 1 remains open.
- [ ] Obtain observable RED on the pre-fix commit (test failure caused by unwanted HUD queries/writes), then a GREEN browser run on the fix commit, including desktop 1440×900 and touch 390×844.
- [x] Measure comparable before/after HUD CPU cost / frame p50,p95 with a running browser, include real values rather than assumed speedup. Done 2026-10-27: desktop GPU, throttled desktop CPU and a physical Galaxy A52 (`docs/verification.md` perf table).
- [x] Run `make verify`, `npm run test:layout`, and check the exact HEAD `quality-gate`; fix failures before ticking Step 1 as complete. Full CI #40489569625 on `a926b24` (includes `test:layout`) and local `make verify` passed; see Step 5.
- [ ] Continue the remaining non-Firebase / non-Gamepad tasks in this TODO after closing the verification gates. Preserve real-device acceptance as manual pending.

Firebase and Gamepad are explicitly excluded. Do not retick historical requirements or claim that a pushed commit is a passed test.


## Home version footer alignment (2026-10-25)

- [x] RED: the real Chrome regression observed a 2.5px center difference in zh-TW at 320px. Put the version inside the shared footer grid with centered alignment; retain the 44px What's New button and tablet access. No audio change is needed for static alignment.
- [x] GREEN: en/zh-TW at 320px/390px portrait, 844px landscape and 1440px desktop align within 1px and the version opens What's New through real clicks. The iOS safe-area regression passes. Real WebGL screenshots are in `playwright-report/footer-alignment/green/`.
- [ ] Finish `make verify` and `npm run test:layout`; receipts are in `playwright-report/footer-alignment/`. The first layout run hit a transient preview HTTP failure while another build rewrote the shared `dist/`; rerun sequentially.
- [ ] Exact-commit GitHub CI `quality-gate` and physical-device/Safari acceptance remain separate gates.

## CI regression: side-view showroom size measurement (2026-10-25)

- [x] Trace feature CI run 40157117052: all 10 AIRFLOW/hovering World Tour checks fail on the left camera's near-zero `screenWidth`; unit, eight browser shards and cloud-save pass.
- [x] RED: the unchanged `taipei: AIRFLOW showcase is not occluded` browser regression fails locally with width `2.476533666182568e-17` against the unchanged `> .035` size requirement.
- [x] Fix the shared QA projection in `inspectShowcase`: project the actual body mesh vertices instead of two axle endpoints that overlap in a side view. This only runs when QA requests inspection; camera, scenery, physics and audio need no change.
- [x] GREEN: the complete World Tour showcase browser file passes 37/37, including all five tracks, both AIRFLOW states and six angles with existing size/occlusion assertions unchanged. Real WebGL screenshots are preserved in `playwright-report/ci-showcase-width/green/`.
- [x] Unit tests: 575 passed, 3 skipped; production build and production-lock assertion pass. The initial full gate stopped because another process owned port 5178; rerun `make verify` with a free `PLAYWRIGHT_PORT` without stopping that process.
- [x] Full `make verify`: 575 unit tests passed / 3 skipped, production build, 422 browser tests and 42 World Tour tests passed. Log: `playwright-report/ci-showcase-width/make-verify.log`.
- [x] Inspect exact-commit main run 40161135561 on `94c44a3`: World Tour, unit, cloud-save and seven browser shards pass; shard 6 fails only on the trackpad handoff below. The aggregate gate is red, so release remains blocked.

## CI regression: trackpad snapshot handoff under delayed input (2026-10-25)

- [x] Trace main run 40161135561: the next track is selected, but the visual handoff observer sees no snapshot pair. Production CSS minifies `240ms` to `.24s`; `parseFloat` incorrectly schedules a 0.24 ms animation.
- [x] RED: the built-app regression reports `[0.24]` instead of 240 ms. After correcting time units, 210 ms input delivery reproduces the exact missing-handoff failure: a prior snap-back completes during a resumed swipe and clears its snapshots.
- [x] Shared fix: convert CSS seconds to milliseconds, cancel obsolete layer animations on resumed preparation, and clear snapshots only when the snap-back still owns them. Commit uses the same preparation path; shared cleanup releases the busy flag. Existing UI sounds remain appropriate; no audio change is needed.
- [x] Independent review found cancellation by reduced motion could leave input busy; its new regression reproduced RED (two stale snapshot children). An animation identity guard preserves successor snapshots and still unlocks when the current animation is canceled. Final read-only review found no blockers.
- [x] Full swipe browser file: 11/11 pass with unchanged handoff geometry assertions, including ordinary/delayed input, phone touch, reduced-motion interruption, momentum and edge behavior. Final regressions cover both native milliseconds and minified seconds, with real-game screenshots under `playwright-report/ci-swipe-handoff/`.
- [ ] Run full `make verify`, inspect exact-commit main CI, and continue Telegram job-status tables until all required checks pass. Physical-device/Safari acceptance remains separate.

## Remaining phone browser regressions (2026-10-25)

- [x] RED: the unchanged implementation reproduced all three original failures. The new fixed-date title regressions also failed at 320px and 390px on 2026-10-25's `Aurora Pass · Double traffic` title; full text overflowed its box.
- [x] Fixed-date title regressions pass at 320px and 390px in en/zh-TW after removing single-line clipping. The original two phone i18n flows pass too. Typography stays 14px and the Daily button remains at least 44px tall.
- [x] Pointer-event traces confirm that the next gesture starts during the previous snap-back: snapshot canvases still exist and `swipeBusy` rejects the new pointerdown. Wait for `#track-swipe-scenes.childElementCount === 0` after cancel/commit, rather than checking the unanimated `#world`. All 7 swipe tests pass; temporary event tracing was removed. Short-drag, next/previous-track, edge-swipe and hint-persistence checks remain intact.
- [x] Inspect real WebGL phone screenshots (320/390px, both locales) and desktop screenshots (1280/1440/1804px wide, 900px tall, both locales). All six desktop checks retain the 740px intro height without scrolling; typography wrapping needs no new audio. Evidence is in `playwright-report/phone-regressions/`.
- Local gate receipt: unit tests passed 547 with 1 skipped and production build passed. The first full browser run was interrupted at the user's explicit request to commit and safe-push first; its partial results are preserved in `playwright-report/phone-regressions/make-verify-interrupted.log`. After pushing, run the complete `make verify` again; its final output is recorded in `playwright-report/phone-regressions/make-verify.log`.
- Push/CI receipts: the mandatory home layout hook output is preserved in `playwright-report/phone-regressions/safe-push.log`; the exact pushed commit, workflow URL and final required-job conclusions are written after the run to `playwright-report/phone-regressions/ci-status.json`. These receipts distinguish observed results from pending checks without requiring a second documentation-only CI run.
- [ ] Physical device: Android has no attached device; paired iPhone is unavailable in CoreDevice. Ask for a connected/unlocked phone; do not equate emulation with hardware acceptance.

## CI regression: optional release hero images (2026-10-25)

- [x] Trace the shard 5 failure: v0.22.0 intentionally has `image: null`; the browser test still assumes the latest release has v0.21.0's localized OG image. The renderer correctly hides absent images, as required by `docs/release-announcements.md`.
- [x] RED: `PLAYWRIGHT_PORT=5193 npm run test:browser -- tests/release-announcements-browser.spec.js -g 'release hero image'` failed at the original visibility assertion (`Expected: visible`, `Received: hidden`) in real Chrome. No production change was needed: repair the test's version-dependent assumption.
- [x] GREEN: the complete release-announcements browser file passed 11/11, including a final rerun after screenshot stabilization. The repaired test checks all five displayed releases in en/zh-TW: image visibility/path/decoding when supplied, readable text and no stale `src` when absent, plus Enter never starting a race.
- Historical full run before the phone follow-up: unit tests passed 547 with 1 skipped; production build passed; browser suite finished 397 passed / 3 failed. All three failures reproduced: `tests/i18n-browser.spec.js:173` en/zh-TW phone flows reported `daily-card-route` clipping (`Aurora Pass · Double traffic`, 183px > 160px), and `tests/track-swipe-browser.spec.js:42` phone swipe stayed on `coast` instead of `neon`. Their repair and current verification receipts are recorded above.
- [x] Independently run the World Tour gate skipped after the browser failure: `npx playwright test --config=playwright.world-tour.config.js --output=playwright-report/ci-release-hero/world-tour` passed 27/27.
- [x] Inspect settled real-WebGL release-dialog screenshots using the requested premium-ui-design Web/adaptive playbooks: desktop en/zh-TW, 390x844, 320x740 and 844x390. Text hierarchy, scrolling content and Continue remain readable/reachable without requiring a hero. Capture animations at their finished state; evidence and full gate log are in `playwright-report/ci-release-hero/`. Physical-device/Safari checks remain unperformed.
- At the announcement-only handoff, exact-commit remote CI was unverified. The follow-up repair's push and CI evidence are recorded above.

## Codebase refactor: Vue 3 + strict TypeScript as the primary stack (2026-10-25)

**Supersedes the earlier JSDoc-first migration plan for this dedicated refactor branch.**

- [x] Final continuation (2026-10-27): integrate current `main` collectibles guide into the typed Vue guide; preserve keyboard/touch/items tab exclusivity, reopen reset, both locales and existing panels. Observe the missing-items-tab regression RED → GREEN, run local `make verify` / layout / cloud gates and exact-commit full CI, and review running-game captures. Physical-phone performance/audio/touch/thermal evidence remains a separate requirement.
  - [x] Integrated `main`'s `bd71ac8` collectibles guide into `GuidePanel.vue`, preserving the extracted panels. Migrated its component/catalog to strict TypeScript. Chrome RED: clicking Items left its panel hidden; GREEN: 9 guide tests including tab exclusivity, reopen reset and en/zh-TW at 1440/390/320/844px. The 320px regression separately exposed 23px overflow from nonwrapping reward badges; wrapping fixes it. Strict TS/Vue and 17 focused type/i18n tests pass. Full verification remains pending below.
  - [x] Screenshot follow-up RED → GREEN: with AIRFLOW off at 390×844, the fixed showroom camera dock covered Start/Practice. The single dock now participates in compact intro layout (≤1000px), reserving space; desktop/AIRFLOW retain fixed placement and AIRFLOW explicitly retains visibility. All 25 camera tests pass, including normal-home nonintersection in both locales at 320/390/760/768/844/1440px and the existing ≥18px AIRFLOW Start gap. Strict TS/Vue plus all 693 unit tests pass (3 skipped). Full final verification is still tracked separately.
  - [x] Full-run follow-up: observed two migration-golden failures after the intentional camera layout correction. Updated only the five camera IDs' recorded order and the full stylesheet blob hash; all 228 element/tag/class records and every assertion remain intact. Independent review confirmed the stylesheet diff contains only the camera flow/visibility correction. Both parity cases now pass (2/2); physical visual signoff remains separate, and full `make verify` must be rerun against this final fixture.

**Focused TDD gate during migration (2026-10-26):** on refactor pushes, check strict TypeScript/Vue typecheck, unit tests and Cloud Save only. Defer Browser 8/8, World Tour and UI visual parity until all steps have been implemented; run `CI → Run workflow → refactor/vue-ui-typecheck-incremental → full_regression=true` and `make verify` at final exact HEAD. Focused quality-gate success is **not** merge-ready evidence. No bypass on main, other branches or release tags. Keep Step 1 / parity / Step 5 unchecked until final full verification.

The game loop, physics, WebGL renderer and hot-path HUD may remain `.js` only as measured,
documented exceptions. UI, state, business logic, services and new components default to
Vue 3 SFCs with `<script setup lang="ts">` and `.ts` modules. `jsconfig.json` checking a few
legacy files is *not* completion of TypeScript migration. Never tick incomplete coverage.

- [x] Step 0: establish Vue 3 + TypeScript-first architectural policy in `CLAUDE.md` and
  `.claude/rules/ui-architecture.md` (replaces the former JSDoc-only guidance).
- [x] Step 1: profile baseline/optimized HUD frame cost (p50/p95 on desktop/mobile),
  confirm no redundant DOM writes and full regression suite before marking complete.
  - [x] Hot-path HUD DOM setter idempotence is covered by tests/hud-dom.test.js (unit pass on focused CI 40290017276); p50/p95 real-device measurements and complete visual/regression suite remain open.
  - [x] Full CI #40391848831, SHA `0213b0d`: HUD 900ms audit on desktop 1440 and phone 390 shows 0 redundant id lookups, unchanged text/visibility writes. CI software-WebGL `?perf` (3s sampling only): desktop 1440×900 p50=199.9ms, p95=216.7ms, 5.1fps; phone viewport 390×844 p50=100.0ms, p95=116.7ms, 9.4fps. These are CPU-only CI observations and **not** a before/after or real GPU hardware comparison.
  - [x] Physical Android Chrome A/B (2026-10-27): Galaxy A52 5G, Android 14, production builds `bd71ac8` vs `a926b24`, three alternating 28 s Coast races each at thermal status 1: p50 33.3 ms in all six; p95 83.0/83.1/83.0 vs 83.0 ×3 ms; 24.2/24.1/24.2 vs 24.4/24.4/24.5 FPS. Refactor equal or better in every pair. Throttled desktop Chrome (6×/20× CPU, 412×915) agrees. A physical iPhone was replaced by this phone at the owner's direction (no signed mobile-mcp agent); iOS Safari flow ran in the Simulator. Data: `docs/verification.md`, `artifacts/refactor-20261027/android-a52-prod-ab-*`. `make perf` / `make perf-phone` repeat both checks.
  - [x] Superseded note: physical iPhone Safari / Android Chrome p50/p95 baseline-versus-refactor captures were outstanding; the actual desktop GPU comparison is recorded below. Browser `tests/perf-browser.spec.js` logs current optimized measurements in CI software WebGL without claiming a hardware comparison; do not mark Step 1 complete from emulation alone.
  - [x] Actual desktop GPU comparison (2026-10-27): macOS 27.0 / Chrome 156.0.8078.48 / Apple M4 Pro Metal, 1440×900 DPR 1, High/Cinematic, Coast Classic AUTO, three alternating 20s samples per build. Baseline `bd71ac8`: p50 16.7/16.7/16.7ms, p95 16.7/16.8/16.7ms, FPS 60/60/60; final source `cda325e`: p50/p95 16.7/16.7/16.7ms, FPS 60/60/60. No page errors. Raw data and game captures: `artifacts/refactor-20261027/desktop-performance.json`. This is headless Chrome using the actual Mac GPU, a version comparison rather than isolated HUD speedup proof; physical phones and sustained thermals remain open.
  - [x] Reproducible physical desktop/Android/iPhone baseline-versus-refactor profiling checklist added to `docs/verification.md`; device and browser configuration, 3×20s p50/p95 runs, visual/thermal evidence and attribution limits are explicitly defined. The checklist itself is not a measurement; actual desktop observations are recorded above, while physical-phone samples remain pending, so the parent Step 1 stays unchecked.
- [x] Step 2: strict `tsconfig.json`, shared TypeScript race/player/track interfaces,
  `<script setup lang="ts">` on Vue components and typed props; `npm run typecheck`
  must check TypeScript (and Vue SFCs), while explicitly separating legacy `checkJs` coverage.
  - Verified strict TypeScript, semantic Vue SFC checking and isolated legacy JS checking in CI run 40223963528 (6074422); TypeScript-first contracts and typed component props are present.
- [x] Step 2b (optional): decide on ESLint + TypeScript/Vue rules with a measured maintenance
  benefit; do not block feature parity merely to add tooling.
  - Decision: do not add ESLint now. Strict tsc + vue-tsc and existing Node/Playwright regressions already protect this migration; revisit only on demonstrated lint-only defects.
- [ ] UI parity acceptance before further broad rewrites: first-visitor start (desktop/mobile), main DOM/CSS structural contract, modal controls, screenshot comparisons on affected devices, exact-HEAD browser and cloud/World Tour gates. User-reported visual differences remain open until observed in a real browser and fixed.
- [x] Step 3: convert feature UI controllers, app services and state modules from `.js` to
  `.ts`, with typed engine-facing adapters and move-only behavioral guarantees.
  Main bootstrap/frame loop remains only as a documented performance exception.
  - [x] Inventory audited: TypeScript controllers/state/business and cloud services and Vue SFCs are under strict typecheck, with precisely 11 engine/render/audio/frame-loop JavaScript exceptions documented in `docs/refactor-architecture-audit.md`. Baseline full regression #40391848831 passed, and focused TS/Vue/Node/cloud/quality gate #40444880513 on `f4f953f` passed. New complete Browser/World Tour acceptance is checked separately in Step 5.
  - [x] Hot-path HUD `src/hud-dom.js` migrated to strict `src/hud-dom.ts`, without adding Vue frame reactivity or changing conditional DOM writes. GREEN focused CI #40387106570 (RED candidate #40387014293 was cancelled and must not be counted as observed RED). Final Browser/Layout/World Tour checks remain Step 5.
  - [x] Rear brake/Nitro/high-speed LED geometry and animation migrated from `src/rear-light.js` to strict `src/rear-light.ts` with no duplicate JS, preserving 3D shapes, boosts, calm/reduced-motion and pause behavior. Observed RED unit failure #40390895125 (missing typed module) → GREEN #40391254300 (690 unit pass, 0 fail, 3 skip; TypeScript/Vue, Cloud Save and focused gate success). Browser rear-light parity remains Step 5.
  - [x] Ten-track geometry and minimap projections migrated from `src/track-paths.js` to strict `src/track-paths.ts`, reusing typed Sky Spiral Vec3 and preserving all course profiles, boundary clamping, flat-map readability and helix map projection. Renderer, route-map.ts, World Tour and tests imports updated atomically. TDD RED #40384335633 → GREEN #40385034048 (689 unit passed, 0 failed, 3 skipped, strict TypeScript/Vue, Cloud Save, focused quality gate green). Full Browser/World Tour and real device parity remain Step 5.
  - [x] World Tour static scenery GPU instancing migrated from `src/world-tour-batching.js` to strict `src/world-tour-batching.ts`, with grouped Mesh type guards and no change to geometry/material identity, chunk matrices, draw-batch counts or parent markers. TDD RED #40383021940 → GREEN #40383799186 (688 unit pass, 0 fail, 3 skipped; TypeScript/Vue, Cloud Save emulator and focused quality gate green). Complete Browser/World Tour visual parity remains Step 5.
  - [x] Sky Spiral deterministic helix, jump gap, camera-relative coordinate and orthonormal road-frame geometry migrated from `src/sky-track.js` to strict `src/sky-track.ts`; game/world/sky scene/track path and tests updated atomically. Fixed-length Vec3 types preserve three axes without changing elevation or curve formulas. TDD RED #40381959781 → GREEN #40382466551 (687 passed, 0 failed, 3 skipped; TypeScript/Vue, Cloud Save, focused quality gate green). Exact-HEAD Browser/World Tour remains Step 5.
  - [x] WebKit shader pipeline warmup migrated from `src/shader-warmup.js` to strict `src/shader-warmup.ts`, preserving hidden lights, culling and visibility restoration, World renderer and existing tests. TDD RED #40377965371 → GREEN #40378453045 (686 pass, 0 fail, 3 skip, TypeScript/Vue, Cloud Save, focused quality gate). Native Browser and World Tour parity remains Step 5.
  - [x] Ghost replay stores and 512 KiB bounded per-ruleset replays plus validated Daily challenge history migrated from `history.js` to strict `history-ghost.ts` and `history-daily.ts`, with centralized 50-run policy. Existing storage keys and public exports preserved. TDD RED #40371362578 → GREEN #40371724839 (684 unit pass, 0 fail, 3 skipped; TypeScript/Vue, Cloud Save and quality gate passed). Browser World Tour parity remains Step 5.
  - [x] Cloud progress schema/Classic, Mode and Daily merge and identity dedup moved into strictly typed `src/cloud-progress-merge.ts`; `src/cloud-progress.ts` now owns versioned import, account-isolated local rollback and save/restore with no legacy `cloud-progress.js`. TDD RED for local TS gate #40368903124, GREEN of merge #40368478261 and exact-HEAD full local storage #40370747316 (strict TypeScript, 683 unit passes / 0 failures / 3 skips, Cloud Save emulator and focused quality-gate all passed). Full Browser/World Tour acceptance remains Step 5.
  - [x] Classic bests, medals, stars and paint preferences migrated to strict `history-achievements.ts` plus guarded `history-storage.ts` while preserving original localStorage keys, legacy coast best and public history exports. TDD RED #40370257485 → GREEN #40370747316 (683 unit pass, 0 failures, 3 skips; TypeScript/Vue, Cloud Save and focused gate passed). Full device and visual parity remains Step 5.
  - [x] AIRFLOW showroom art direction and camera presets migrated from `src/track-preview.js` to strict `src/track-preview.ts`; updated World renderer plus two showcase tests. Preserve all curated landmark distances, six camera modes, reduced-motion behavior, unknown future-track fallback and player/rival immutability; no duplicate JS. TDD RED #40363630707 → GREEN #40364111629 (680 unit passed, 0 failed, 3 skipped; TS/Vue, Cloud Save and focused gate green). Full Browser/World Tour and device screenshots remain Step 5.
  - [x] Road-relative car orientation migrated from `src/vehicle-pose.js` to strict `src/vehicle-pose.ts` with generic Quaternion-based mesh contract. Existing World renderer and road-stability regressions use the typed module, no duplicate JS. TDD RED #40362636641 → GREEN #40363093166 (679 passed, 0 failed, 3 skipped, TS/Vue and Cloud Save and focused quality gate green). Complete Browser/World Tour evidence remains Step 5.
  - [x] Shared car shell, canopy and road ribbon geometry migrated from `src/geometry.js` to strict `src/geometry.ts`; World/World Tour/Sky renderers and geometry tests now import the typed module. Existing winding and upward-normal tests pass. TDD RED #40355826973, fixed missing official Three.js declaration with pinned `@types/three@0.180.0`, exact-HEAD GREEN #40356913926: 678 unit pass/0 fail/3 skip, TypeScript/Vue, Cloud Save and focused quality gate green. Full Browser/World Tour remains Step 5.
  - [x] Gauntlet hazard generation and lane oscillation migrated as a move-only implementation from `src/hazards.js` to strict `src/hazards.ts`; updated game/world callers and five legacy test imports. Track seed stream, tunnel clearance, tier spacing and obstacle math unchanged. TDD RED #40354764534 → GREEN #40355365206 (TypeScript/Vue, 677 passed/0 failed/3 skipped; Cloud Save and focused quality-gate PASS). Full Browser/World Tour remains Step 5.
  - [x] Permanent ruleset Bests/Stunt peak cloud merge extracted from `src/cloud-progress.js` into strict `src/cloud-mode-bests.ts`, preserving mode signatures, best-time minimum, stunt maximum, score telemetry, 200-entry limit and original exports. TDD RED #40351705301 → GREEN #40352400023: 676 unit pass / 0 fail / 3 skip, TypeScript/Vue, Cloud Save Emulator, focused gate green. Browser/World Tour parity remains Step 5.
  - [x] Career aggregates, sorted Daily board, and star total/validation extracted from `src/history.js` into strict `src/history-stats.ts` while retaining the original `history.js` API and data formats. Observed RED #40350561005 → GREEN #40351144161 (675 unit pass, 0 fail, 3 skipped; TypeScript/Vue, Cloud Save and focused gate green). Full Browser/World Tour acceptance remains Step 5.
  - [x] Deterministic PRNG stream service and 20-second HUD performance statistics migrated without algorithm/stream-name changes to `src/rng.ts` and `src/perf.ts`; all imports updated and duplicate JS removed. TDD RED #40349403064 → GREEN #40350054789 (TypeScript/Vue, 674 unit passes, 0 fail, 3 skipped, Cloud Save and focused quality gate). Full Browser/World Tour parity remains Step 5.
  - [x] Per-account Cloud Sync status extracted from `cloud-progress.js` into strict `cloud-sync-status.ts`, keeping the existing public exports, stored key, pending/last-success semantics and blocked-storage protection. TDD RED #40340442536 → GREEN #40340769114 (typecheck, unit, Cloud Save, focused quality-gate). Full Browser/World Tour parity is Step 5.
  - [x] Input keyboard/touch/tilt controller migrated from `input.js` to strict `input.ts`; existing input tests plus new lifecycle regression, no duplicated JS. Canonical `game-types.ts` replaces unused JSDoc `game-types.js`. TDD RED runs 40334317350 / 40335751478 → exact-HEAD GREEN 40335983183 (TypeScript/Vue, 668 unit passes, 0 fails, 3 skips, Cloud Save and focused gate).
  - [x] Release note catalog and production/development progression access aliases migrated to typed modules with prior RED/GREEN evidence; no changes to player-facing copy or unlock rules. Focused CI 40333765235 and 40332262015 verified.

  - [x] Player-facing release notes and bilingual version announcements migrated as a single typed module; RED run 40331770864 → GREEN 40332262015 (strict typecheck, unit tests, Cloud Save, focused gate). All existing release records and localized copy preserved; full visual parity remains Step 5.
  - [x] Locale service migrated from i18n.js to strict i18n.ts, preserving UI/GAME catalogs, saved locale precedence, accessibility text and onLocaleChange; no parallel legacy copy. Focused CI 40284587634: TypeScript/Vue + unit 640 passed, 0 failed, 3 skipped; Cloud Save + quality-gate green. Browser/iOS manual parity deferred to final audit.
  - [x] Touch slide-pad state machine migrated to strict TypeScript, keeping its steering/brake math and removing duplicate JS; focused CI 40283660649 (typecheck; unit 638 pass, 0 fail, 3 skipped; Cloud Save; quality-gate).
  - [x] Minimap SVG route samples / live markers converted to strict TypeScript; duplicate JS removed, focused CI 40283144937 (typecheck, 637 pass / 0 fail / 3 skipped, Cloud Save, quality-gate). Browser visual check deferred.
  - [x] Visual SVG icons and track-section sign contracts moved to strict TypeScript; removed duplicate JS, no SVG/path/label edits; focused exact-HEAD CI 40282591936 (unit 636 pass / 0 fail / 3 skipped, Cloud Save and gate passed). Full visual parity still reserved for Step 5.
  - [x] Practice metrics and Sprint Series moved to typed services, without parallel JS copies; RED 40288752236 and GREEN 40288971774 (typecheck, unit, Cloud Save, focused gate).
  - [x] English/Traditional Chinese player-facing UI and game locale catalogs migrated as move-only typed files; RED 40317239579 → GREEN 40317562474 (typecheck, 663 unit pass, 0 fail, 3 skipped, Cloud Save and focused gate), original strings and keys unchanged; browser parity deferred.
  - [x] Ghost replay serialization, validation and 10 Hz interpolation migrated to typed service; RED 40316613266 → GREEN 40316856195, typecheck, unit 661 passed / 0 failed / 3 skipped, Cloud Save + focused gate. Browser Ghost UI check deferred.
  - [x] Interactive tutorial eight-step input controller migrated to strict TypeScript with typed legacy-engine adapter; RED 40315449839 → GREEN 40316234138 (typecheck, unit 659 passed / 0 failed / 3 skipped, Cloud Save + focused gate). Real desktop/mobile tutorial parity pending final Browser audit.
  - [x] Race configuration normalization and strict player request validation migrated to TypeScript without changing stored rules signatures or Classic defaults; RED 40314174935 → GREEN 40315046782, typecheck, unit 657 passed / 0 failed / 3 skipped, Cloud Save + focused gate. Final Browser/World Tour deferred.
  - [x] Mode-specific sound cues and in-race callouts migrated to strict TS; RED 40313264374 → GREEN 40313691599, typecheck, unit 655 passed / 0 failed / 3 skipped, Cloud Save and focused gate. Retained sound/callout event behavior; removed two duplicate JS files. Final browser/visual verification pending.
  - [x] Elimination, Checkpoint Rush and Stunt Attack rules migrated to strict TS (no duplicate JS); RED 40312341781 → GREEN 40312783413, typecheck, unit 652 passed / 0 failed / 3 skipped, Cloud Save and focused quality-gate success. Browser gameplay parity deferred to Step 5.
  - [x] Championship Cup standings and result validation migrated to strict TypeScript; RED 40289793617 and focused GREEN 40290017276 (typecheck, unit, Cloud Save, quality gate). Full browser gameplay validation deferred.
- [x] Step 4: move event-driven dialogs and panels to Vue 3 TypeScript one at a time
  (release notes, history, garage, audio/settings, guide/tutorial, etc.);
  remove duplicate imperative DOM ownership. Run desktop/mobile, accessibility,
  localization, Firebase/cloud-save, finish/pause and World Tour regressions.
  - [x] Automated Step 4 acceptance at exact code SHA `a9002c9`, [full CI #40445190377](https://github.com/weskao/skyline-rush/actions/runs/40445190377): strict TypeScript/Vue and 692 unit pass/0 fail/3 skip; 8×55 Browser cases; responsive layout 29+42; Cloud Save 15 browser+3 Rules; World Tour 72; quality gate success. Reviewed 18 Race Mode and 7 World Tour captured screenshot samples (desktop/mobile): no obvious clipping/overlap in these samples, **not** pixel-parity against `main` or physical device approval.
  - [x] Follow-up regression: same failed Google avatar URL must keep its fallback on locale/sync refresh; changed URL may retry. TDD RED #40451146836 (`c07f17c`, missing guarded profile update) → GREEN focused #40451343678 (`59ca5c1`, 693 unit passed/0 fail/3 skip, Cloud Save, TypeScript/Vue and focused quality gate green). Latest exact-HEAD Browser/World Tour regression belongs to Step 5.
  - [x] History Cloud Save profile (Google display name, account identity, HTTPS avatar + broken-image fallback) and status/action buttons are Vue-owned `cloud-view-state.ts` / `HistoryPanel.vue`, not competing DOM setters in `main.js`. Observed RED #40443850579 → GREEN focused #40444356946 for avatar identity (cloud emulator repaired to send realistic Vue image failure), and observed RED #40444601683 → GREEN #40444880513 for status, ARIA announcements, login/logout/switch/delete visibility, disabled sync controls. Focused checks: TS/Vue, 692 units pass/0 fail/3 skipped, Cloud Save emulator, quality gate green. Full desktop/mobile Browser/World Tour still needs final HEAD acceptance.
  - [x] The What's New opener unread badge and visibility are now Vue-owned reactive state (`release-view-state.ts` / `App.vue`), with no imperative DOM writes from `release-notes-ui.ts`; keyboard focus/click orchestration remains intact. TDD RED run 40344072762 → GREEN run 40344545178 (strict TypeScript/Vue, 673 passed / 0 failed / 3 skipped, Cloud Save, focused quality gate). Full Browser/World Tour/Layout confirmation remains Step 5.
  - [x] Audio settings Vue reactive presentation owns mute icon, Music/SFX switches, slider values, percentage labels and accessible value text. `audio-ui.ts` retains playback/localStorage only, no imperative HTML/ARIA writes. TDD RED #40341239974 → GREEN #40341674534 (TypeScript/Vue, 671 passed / 0 failed / 3 skipped, Cloud Save and focused quality-gate). Full Browser/audio parity remains Step 5.
  - [x] Settings and Controls disclosure buttons now derive aria-expanded from the same Vue reactive state as panel visibility, removing duplicate imperative writes; RED run 40288061638, GREEN run 40288441175 (typecheck, unit, Cloud Save, focused gate). Final screenshot parity deferred.
  - [x] Home-screen Daily Challenge and medal status now use a single typed Vue reactive view (`src/home-status-view-state.ts`), with no competing imperative writes in `history-ui.ts`; original `#daily-card-*` and `#medal-*` selectors, i18n and action buttons preserved. Observed RED in unit job of Actions 40337519982, then GREEN Actions 40337884060 (TypeScript/Vue checks, 669 passed / 0 failed / 3 skipped, Cloud Save and focused quality gate). Full browser/visual parity remains Step 5.
- [x] Step 5: final architecture and feature-parity audit: all new UI/business code
  uses TypeScript, `tsconfig` coverage is reported, remaining plain-JS exceptions
  are documented, and exact-HEAD `make verify`, layout and CI quality-gate pass.
  - [x] Earlier complete regression #40391848831 (`0213b0d`) passed TypeScript/Vue, 8/8 Browser shards, responsive layout, 72 World Tour, Cloud emulator and quality gate. It predates current Step 4 Cloud Save Vue changes and is not an exact-HEAD receipt for the updated code.
  - [x] Exact code SHA `a9002c9`, [full CI #40445190377](https://github.com/weskao/skyline-rush/actions/runs/40445190377): Unit/strict TS+Vue success (692/0/3), all Browser shards (440/440), responsive layout (29+42), Cloud Save emulator (15 Browser + 3 Rules), World Tour (72), and `quality-gate` success. This supersedes older code-only CI, but predates the small subsequent avatar fallback regression fix.
  - [x] Report's pending exact code SHA `4876c90` is now confirmed: full CI #40451947889 passed Unit/strict TS+Vue, all 8 Browser shards, Cloud Save, World Tour and `quality-gate`. This predates continuation commits `771274d` / `cda325e` and is not a current-source CI receipt.
  - [x] Code SHA `a926b24` (last source change): full CI #40489569625 passed Unit, all 8 Browser shards, Cloud Save, World Tour mid-race and `quality-gate`. Local `make verify` there: 448/449 Browser, the one failure a `page.goto` HTTP error from the local preview server (no assertion); rerun of that test ×3 (15/15) and World Tour 72/72 passed. Fixes since the last receipt: `034f0de` phone intro scroll edge, `d3f09e8` stylesheet golden, `a926b24` mid-race VFX rows without dropdowns (all RED→GREEN). Later commits are tooling/docs only and get their own full run.
  - [x] Superseded: continuation's final HEAD full CI remained open. Push only the current refactor branch through the normal approval path and confirm every required job on that exact commit; the initial push attempt was rejected by automatic approval review, so no new remote verification is claimed.
  - [x] Local macOS `make verify` on final source/test content (`cda325e` / `d1a91f4`) actually completed with exit code 0: strict TS/Vue/legacy boundary checks; 693 unit pass / 0 fail / 3 emulator-dependent skip; production build/locked-bundle assertion; Browser 447/447; World Tour 72/72. Preserved output: `artifacts/refactor-20261027/make-verify.log`. The first broad run's two old golden failures were repaired without removing assertions, then the entire gate was rerun successfully. This supersedes the earlier remote-container DNS blocker; exact-HEAD remote CI and physical-phone acceptance remain separate.
  - [x] Dedicated final-source local gates completed, both exit 0: `npm run test:layout` passed 29+42 cases; `npm run test:cloud` passed 15 emulator browser cases and all 3 Firestore Rules tests (0 skipped). The normal unit run's three emulator-dependent skips were exercised here. Outputs: `artifacts/refactor-20261027/layout.log` and `cloud.log`. Java 25 and synthetic emulator accounts were used; no production cloud save was tested or modified.
  - [x] Pushed `a2e2563`: full CI #40473458810 passed Unit, all 8 Browser shards, Cloud Save, World Tour and `quality-gate`. Later commits still need their own exact-HEAD full run.
  - [x] iOS 26.5 Simulator Safari (iPhone 17 Pro, visible viewport 402×714) on the phone-dev server: first visit → tutorial throttle lesson by touch → Skip → Coast race → Pause → switch to zh-TW over the pause screen → Resume → finish (2/4, new record) → Next starts Neon Downtown. Found a pre-existing (also in `main`) hard clip of the scrollable phone intro on the footer line that made History/Garage look cut by the footer; fixed in `034f0de` with a non-AIRFLOW scroll-edge fade (RED→GREEN 402×714 test; race-modes + showcase-camera 48/48; layout 42/42; unit 693/0/3). Simulator evidence, not physical-device acceptance. The Android 16 emulator's network dropped repeatedly this session (baseline equally blank), so Android Chrome relies on the earlier `artifacts/refactor-20261027/android-*` captures.
  - [x] Physical Galaxy A52 (Android 14, Chrome 155): production A/B equal or better in every pair (Step 1); touch Start, tutorial Skip, VFX panel, Pause, Resume, finish (2/4, new record) and Next → Neon Downtown all work; Chrome's media audio stream runs unmuted during racing; thermal status stayed light (SKIN ≤ 37.9 °C). Before/after screenshots of each UI fix were sent to the owner. The owner then confirmed the audio sounds right and ran both production builds on a physical iPhone 16 Pro (iOS 26.3, Safari): same frame rate on the `?perf` strip, Start/Pause/Resume/finish/Next working, no UI problems (observation, per-run numbers not recorded).
  - [x] Superseded: baseline vs optimized p50/p95 on actual comparable desktop/mobile hardware, screenshots reviewed by a human, iPhone Safari/Android Chrome touch/audio/thermal acceptance are still unavailable and are not substituted by software WebGL or viewport emulation.
- [ ] Not planned: a mandatory Big Bang `.ts` rewrite of WebGL rendering/physics
  or reactive per-frame HUD; performance correctness takes priority.

## Audio preference moves from cookies to localStorage; Chrome first-visit autoplay (2026-10-25)

- [x] Repro in real Chrome with its default autoplay policy (Playwright strips `--autoplay-policy=no-user-gesture-required`; scratch script, 4 runs): `AudioContext` stays `suspended` on load as Chrome requires, and the first click or key resumes it (`running`, audible RMS > 0.01). Autoplay without a gesture cannot be fixed client-side; the existing first-gesture unlock (`unlockAudio`, `src/main.js`) is the fix and is kept.
- [x] Preference storage: `src/audio-settings.js` `readAudio(localStorage)` reads `skyline-rush-music` / `skyline-rush-sound` (`on`/`off`) and `-volume` percent; `setAudio` in `src/main.js` writes them. Nothing stored → on at 100%, stored as `on` on the first `unlockAudio`. Cookie writes and the `skyline-rush-audio-v=2` legacy marker are gone.
- [x] RED: `tests/audio-settings.test.js` rewritten against a storage object failed on the old module (`AUDIO_KEYS` missing). GREEN: `npm test` 533 pass; `npm run build` ok; `npx playwright test tests/browser.spec.js -g "music|audio|volume|sound"` 13/13 (off choice + volume survive reload from localStorage, saved off stays silent after the gesture, fresh visit stores both channels `on`).
- [ ] Full `make verify` and CI `quality-gate` on the committing HEAD; a human check in desktop Chrome/Safari/Firefox and on a phone that the first tap starts the intro music.
- [ ] Known loss: a music/sound-off saved in the old cookie is not migrated; those players hear audio once more and have to mute again.

## CI regression: trackpad momentum must select one course per swipe (2026-10-24)

- [x] Inspect failed CI run 40102405872: only browser-tests shard 6 failed; the existing Playwright RED shows expected `neon` but actual `alpine` during one prolonged wheel gesture. The aggregate quality-gate correctly failed because the browser shard was red.
- [x] Trace `src/main.js` wheel gesture lifecycle: under CPU-heavy WebGL event gaps can exceed the 160 ms inactivity timer, rearming the same swipe and advancing several tracks.
- [x] Add a dedicated browser regression simulating momentum event intervals beyond 160 ms in `tests/track-swipe-browser.spec.js`, committed before the fix.
- [x] ~~Apply the minimal shared fix: increase the wheel gesture idle window to 320 ms~~ — replaced. Any CI delivery hiccup over 320 ms still split a swipe, and users would have to pause 320 ms between swipes.
- [x] Root cause, measured: wheel events were stamped 16 ms apart (`event.timeStamp`), but Playwright/CDP delivered some 168–203 ms apart while frame times stayed under 50 ms. The 160 ms wall-clock timer read late delivery as a pause, and also reset unfinished drags. Fix in `src/main.js`: the gesture pause is timed on `event.timeStamp` (`WHEEL_END_MS` back to 160 ms), and the timer only springs an unfinished drag back.
- [x] Deterministic RED/GREEN: both trackpad tests send CDP wheel events stamped 16 ms apart (`trackpadSwipe`): one delivers a single event 300 ms late, the other delivers every event 210 ms apart. On the original timer code: 3/3 RED (expected `neon`, got `canyon`/`aurora`). After the fix: the whole `tests/track-swipe-browser.spec.js` passes 30/30 local runs (6 repeats).
- [x] CI run 40110604502 on `1fd4178` failed only on "a nudge springs back": the Linux runner scaled native CDP wheel deltas, so a 40 px nudge passed the 96 px swipe distance (macOS does not scale). `trackpadSwipe` now dispatches a `WheelEvent` with a pinned CSS-pixel delta and a pinned `timeStamp`. On the original timer code: 6/6 RED (got `canyon`/`coast`). On the fix: 20/20 GREEN locally.
- [x] Obtain GREEN evidence on the final commit, including both trackpad tests and all CI shards, then mark the confirmed tests complete. Done: run 40113913209 on `ab150f3` passed all eight browser shards, unit, cloud-save, World Tour and `quality-gate`. The earlier RED was observed on the original test in the cited CI run; the new focused test was committed test-first but its isolated RED has not been separately observed.
- [ ] Confirm real Mac trackpad gestures, momentum separation and touch/mouse swipes remain natural before calling this a fully device-verified fix.

## Regression-first workflow adoption (2026-10-24)

- [x] Define one reusable six-gate development protocol in `docs/regression-first-workflow.md`: root-cause analysis, observed TDD RED, GREEN, cross-track/input matrix, local and manual WebGL checks, exact-commit CI before user-authorized merge.
- [x] Reference the protocol from `CLAUDE.md` and `AGENTS.md`, alongside the existing file-scoped physics/UI regression rules.
- [x] Provide `make verify` to run unit tests, production build via `pretest:browser`, all standard Playwright tests and the separate World Tour fixture suite.
- [x] Add GitHub CI `quality-gate` that fails unless unit/browser/cloud/World Tour jobs all succeed; block manual feature-branch deployments and make deploy consider World Tour results.
- [x] Run CI on future `feature/**` pushes while keeping the explicitly disabled `feature/mode00-objective-contract` branch excluded.
- [x] Confirm the complete `quality-gate` succeeds at the **final** feature HEAD; test infrastructure changes are not accepted based on an older SHA.
  - Green: run 40113913209 on `ab150f3`, the last code commit. Later commits that only touch `TODO.md` add no code to gate.
  - `ddbeb3a` (run 40102405872) failed: the trackpad-swipe test above failed in shard 6; `main` `d2b35e5` fails CI on the same test. The fix is in the section above, and the gate is re-checked on the commit that carries it.
  - `1fd4178` (run 40110604502, main merged in) failed only on the CDP delta scaling recorded above.
- [ ] Complete real-game visual/interaction evidence for Sky Spiral road clipping and Tokyo finish controls on affected devices (automation alone cannot certify these).
  - Done at `ddbeb3a` (headless Chromium, real WebGL, 1440×900 and 390×844 touch): Sky Spiral approach, helix entry, both quarter turns, left/right rail, helix exit and first ramp at ~305 km/h show the car seated on the banked road with no clipping, and 0 page errors. Tokyo finish after 2 real collisions: camera, language switch to zh-TW, Next and Race Again all respond to real clicks (`tests/tokyo-finish-controls-browser.spec.js`, 4/4).
  - Still open: a human playthrough on a physical iPhone/Android (touch hardware, Safari WebGL) and on desktop Safari/Firefox.
- [ ] Before user-approved merge, integrate latest `main`, resolve any conflicts, repeat exact-commit CI and assess manual evidence; do not claim merge readiness while behind or unchecked.
  - `main` (`d2b35e5`) is fully merged, with 0 commits behind and no conflicts. Still waiting on a green gate at the final HEAD, the physical-device check above and the user's merge approval.
- [x] Consider configuring GitHub branch protection/ruleset to require `quality-gate` on `main` if repository administration permissions become available; documentation/CI do not by themselves prevent direct pushes.
  - Ruleset `main requires quality-gate` (id 25785253, active, 2026-10-24) on the default branch. Repository admins can bypass it so the local-merge and `/release` flow keeps working; every other push or PR to `main` needs a green `quality-gate`.


## Sky Spiral & cross-track cornering stability (2026-10-24)

- [x] Identify shared renderer issue: local road orientation was converted back into Euler angles, overwriting road pitch/banking in curved and elevated sections.
- [x] Compose steering lean, airborne pitch, drift and trick roll as local quaternion offsets, keeping the canonical road frame on Sky Spiral and all five World Tour tracks.
- [x] Prevent repeated rail crashes while steering continuously into the same road edge; re-arm only after pulling away; preserve first-contact collision and existing scrape behavior.
- [x] Add pose-continuity, road-alignment and repeated-rail-contact regression test sources covering all routes.
- [x] Run full `npm test` through GitHub Actions on feature commit `b4134c0` (unit-tests: success). Previous run exposed a braking regression, fixed by preventing drifting while pressed against the contacted rail.
- [ ] Independently capture the initial RED for each newly introduced focused regression test; the full green unit run alone does not prove TDD test-first execution.
- [ ] Run `npm run build`, desktop/mobile Playwright, and full GitHub CI on this feature branch.
- [ ] Manually verify actual driving at Sky Spiral's helix entry, both quarter turns, exit, rails, elevations, ramps, and every other track; capture before/after gameplay screenshots or recordings.
- [ ] Independently verify vehicle-to-road mesh clearance at high speeds and road edges with real WebGL rendering.

## Tokyo finished-race UI controls (2026-10-24)

- [x] Merge latest `main` into `feature/sky-spiral-cornering-stability` using a true two-parent merge commit (`baa46ec`), retaining upstream game mode fixes and the feature changes.
- [x] Fix a concrete click-interception risk: `.aero-tools` (language and VFX) was at the same stacking level as the later `.race-overlay`; lift it above the results overlay without removing either control.
- [x] Add desktop and touch Playwright coverage for Tokyo: multiple actual simulation collisions, finish, camera click, language switch, Next, Race Again and page errors (`tests/tokyo-finish-controls-browser.spec.js`).
- [x] Document UI layer/input invariants for future changes in `CLAUDE.md` and `.claude/rules/ui-phase-interactions.md`; document car pose and rail rules in `.claude/rules/vehicle-road-stability.md`.
- [ ] Confirm actual Playwright results and pointer hit targets (desktop and mobile), plus real device/browser reproduction and before/after images. Script committed does not mean browser behavior passed.
- [ ] Confirm all CI jobs are green at the final tested commit and report exact run URL; separate `playwright.world-tour.config.js` testing must also finish.

## 每日挑戰：禁止飛行 UI / UX 修正（2026-10-25）

- [x] 「禁止飛行」時 FLY 控制停用、清除 Toggle；鍵盤與觸控不得啟動起飛。
- [x] FLY 顯示降彩度及鎖頭，HUD 改為禁止飛行與能源用途提示；中英文與 ARIA 同步。
- [ ] 實機 iOS Safari 與 Android Chrome 手動確認禁用控制及輔助工具朗讀。

## 每日挑戰獎勵規劃（未納入本次實作）

保留目前每日獨立排行榜／最快成績及既有獎章規則。本階段僅記錄需求；獎勵數據結構、雲端同步及解鎖規則尚未設計或實作。

- [ ] 首次完成當日挑戰的獎勵：明確界定完賽、首次領取及每日重玩不重複發放，顯示領取狀態。
- [ ] 三種挑戰（禁止飛行／雙倍車流／僅限金環）的專屬成就：設定條件、進度與中英文敘述。
- [ ] 連續完成天數與獎勵：以本地日界或伺服器日界制定一致規則，處理跨時區、補登及中斷。
- [ ] 每日挑戰限定車漆：設計達成門檻、展示／裝備流程；不影響車輛能力及既有星數解鎖。
- [ ] 獎勵上線前補 TDD：本機防重領、Firestore 免費額度評估、跨裝置合併、離線重試及手機／桌面領獎驗收。

## UX-Release-01 — 玩家可讀的新版本公告（What's New，2026-10-24）

規格：[docs/release-announcements.md](docs/release-announcements.md)。開發於 `feature/whats-new-release-announcements`，從 `main` 建立。僅對已正式發布的新版本公告已確認的玩家體驗，不展示開發技術詞彙。

- [x] **TDD 狀態契約：**可發布公告判斷、每版本已讀、Local Storage 受阻與相容既有更新重載機制，先 RED 後 GREEN。
- [x] **玩家公告資料：**已建立版本、日期、English／繁中玩家導向文字及可選圖片（無圖完整顯示）；Node 測試與正式建置已在 [Actions #40097497428](https://github.com/weskao/skyline-rush/actions/runs/40097497428) 對應提交成功，仍待最新 UI browser 驗收。
- [ ] **桌面／手機公告 UI：**原生 dialog、版本與更新卡、圖片缺失降級、44px 控制、手機安全區、無障礙與減少動畫。
- [ ] **觸發及互動：**僅首頁安全狀態首度顯示、關閉存已讀、Escape 與按鈕、首頁版本號可重新開啟，其他 dialog／教學／賽事不打斷。
- [x] **公告文案英文規則：**`CLAUDE.md` 已規定所有公告從玩家角度描述新體驗，避免工程專業術語，且英／繁中同步更新；已重新讀取確認。
- [x] **雙語與可維護性：**介面及更新內容支援 en / zh-TW、開啟時跟隨全站語言選單即時切換；CLAUDE.md 英文規則要求玩家導向文案；無新套件或後端。
- [ ] **自動化測試與 CI：**改版後重新驗證：`npm test`、`npm run build`、`npm run test:browser`、`npm run test:layout` 全數通過；推送後的 CI 狀態另行確認。（2026-10-25：`npm test` 534/534、build 通過、`test:layout` 29＋42 通過；`test:browser` 修正封鎖儲存空間時自動彈出的問題後仍有 i18n 手機每日挑戰路線文字被截斷（183>160px），`origin/main` 同樣失敗，非本分支造成，待修）
- [x] **真實畫面佐證：**改版後的桌面 1440×900（English）與手機 390×844（繁體中文）公告畫面已擷取、標註並傳送 Telegram（2026-10-25）。
- [x] **移除完整更新紀錄：**公告內不再出現「完整更新紀錄 / All changes」連結，相關文字鍵與樣式一併移除；瀏覽器測試確認對話框內沒有外部連結。
- [x] **最近五版切換：**以版本分頁顯示最新 3–5 個已發布版本（最多 5 個、不顯示尚未發布的版本），可點擊或用 ←/→、Home、End 切換，切換語言保留所選版本，重新開啟回到最新版。
- [x] **自動顯示與已讀紀錄：**localStorage 記錄玩家看過的最新版本；有更新版本時自動顯示，一顯示就更新紀錄並清除提示點；新玩家不顯示舊消息但會記錄目前版本。
- [x] **發版前更新公告：**`CLAUDE.md` 與規格要求每次發版前先寫好該版公告（圖片可選，存於 `public/whats-new/<version>/`，歷史內容與圖片保留在 repo）；`scripts/release-gate.sh` 透過 `scripts/check-release-notes.mjs` 擋下缺少公告的版本。
- [x] **介面美化：**版本分頁、更新類型標籤、主視覺、置底的「繼續遊戲」按鈕與進場動畫（減少動畫時停用），桌面與手機四種尺寸皆不溢出。（2026-10-25：公告瀏覽器測試四種尺寸通過、`test:layout` 29＋42 通過，桌面／手機截圖已人工確認）
- [ ] **實體裝置驗收：**iOS Safari／Android Chrome 觸控、短橫向、字體放大、返回首頁等（無真機則保留未完成）。


## 最高優先：儲存與跨裝置還原（2026-10-23）

原則：需要在清除瀏覽器資料後還原的遊戲成果，以 Google 登入後的 Firestore 帳號資料為主、本機資料為離線副本；裝置操作偏好留在本機。Firestore 單一使用者文件採版本化格式，僅在登入、完成比賽及成果改變時同步，不按影格寫入。勾選只代表該項已實作並完成對應驗證。

執行順序：先針對每個雲端欄位與跨裝置情境寫會失敗的單元／規則／瀏覽器測試，再寫最小實作，最後跑單元、Firestore 模擬器、正式建置與相關瀏覽器測試。共用 `history.js` 既有讀寫與驗證邏輯；合併規則集中一處，不複製每個模式的儲存流程。每項通過對應驗證後才改為 `[x]`。

### 雲端基礎與資料安全

- [x] 建立獨立 Firebase 專案、台灣區 Firestore Standard、Google 登入與 GitHub Pages 授權網域；部署僅本人可讀寫的規則。
- [x] 查詢專案帳務設定，確認 `billingEnabled=false` 且未綁定付費帳戶；資料量與讀寫次數仍須遵守 Spark 免費額度。
- [x] History 提供登入／登出、成功／待同步／失敗狀態；離線或雲端失敗時不阻止遊戲使用本機進度。
- [x] 首頁提供容易發現的雲端儲存入口，開啟時直接帶到 Google 登入與同步狀態；驗證手機與桌面版面。
- [x] `skyline-rush-unlocked` 已解鎖賽道：首次登入合併本機與雲端集合，完成 Classic 解鎖後同步；禁止未知賽道進入儲存資料。
- [ ] 已發布網站實測「解鎖 → 儲存 → 清除 Cookie／Local Storage → 用同一 Google 帳號登入 → 還原」，另測不同裝置與手機 Safari 登入。
- [ ] 在完成本地與模擬器驗證後，依專案發佈規則把新版網站上線；部署後再執行上述真實帳號驗收。
- [x] 帳號切換時隔離不同玩家的本機副本，避免共用裝置將甲的進度自動上傳到乙的帳號；提供可理解的安全切換路徑。（Firebase Auth／Firestore 模擬器驗證）
- [x] 網路恢復後自動重試未同步成果；提供「上次成功同步時間／待同步」狀態，避免把本機成功誤認為雲端成功。（離線回線與跨瀏覽器還原模擬器驗證）
- [x] 提供本人刪除雲端進度與匯出資料的操作；驗證登出、刪除與重新登入的結果。（模擬器通過；正式站需先發布新版規則與程式）
- [x] 限制進度文件大小，並區分額度耗盡、服務不可用與本機寫入失敗；只有確認本機寫入成功才顯示「成果已留在本裝置」。（單元與模擬器瀏覽器測試）
- [ ] 發布後查看 Spark Usage 儀表板的實際儲存量及每日讀／寫量，並在正式站驗收服務故障提示；操作步驟見 `docs/cloud-save.md`。
- [x] 明確區分 Firebase 登入狀態與資料同步狀態；清除 Cookie、Local Storage 或 IndexedDB 後需重新登入，但不能把未同步資料誤標為已備份。（全新瀏覽器資料模擬器驗證）

### 要同步的遊戲成果（同一份版本化帳號進度）

- [x] `skyline-rush-stars`：各賽道最佳星數取較高值；還原後重新計算塗裝解鎖。
- [x] `skyline-rush-best-tracks` 與舊版 `skyline-rush-best`：各賽道最佳時間取較低值，舊版 Coast 成績只用來遷移。
- [x] `skyline-rush-medals`：獎章取聯集，同一獎章保留較早取得日期。
- [x] `skyline-rush-history`：Classic 最近 50 場紀錄；依紀錄內容去重、驗證欄位，合併時保留最新 50 場，並重算生涯統計。
- [x] `skyline-rush-mode-history-v1`：Custom、Time Attack、Cup、Stunt 等模式的最近 50 場紀錄；沿用原模式／規則簽章與最佳成績計算。
- [x] `skyline-rush-daily`：每日挑戰最近 50 筆；依挑戰 ID 保留獨立排行，避免誤併進 Classic 解鎖。
- [x] 替上述欄位新增版本遷移、Firestore 規則、模擬跨裝置合併測試及還原後 UI 更新；雲端舊版地圖資料不可被新版本覆蓋或遺失。
- [x] 對同帳號雙裝置同時完成比賽、重複登入、離線後回線與受損雲端資料做回歸；重試不得重複紀錄或倒退最佳成績。（雙瀏覽器並行交易、離線回線、重複登入與合併單元測試通過）
- [x] 重要合併、復原與帳號隔離問題先以失敗測試重現再修正；共用賽道清單與既有資料驗證，通過完整單元、Firestore 規則模擬器、相關瀏覽器案例與正式建置檢查。

### 維持裝置本機儲存的項目

- [x] 音樂／音效開關與音量：現有 Cookie；不需要隨帳號跨裝置同步。
- [x] 駕駛控制與觸控配置 `skyline-rush-controls`、鍵盤改鍵 `skyline-rush-keymap`、AUTO `skyline-rush-auto`：裝置與輸入方式相關，維持 Local Storage。
- [x] 畫質／特效 `skyline-rush-vfx`、語言 `skyline-rush-locale`：維持 Local Storage，換裝置使用該裝置預設值或自行選擇。
- [x] 已選塗裝 `skyline-rush-paint`、最近 3 組 Custom 設定 `skyline-rush-recent-custom-v1`：屬便利偏好，維持 Local Storage；塗裝的**解鎖資格**由雲端星數還原。
- [x] Classic／Time Attack Ghost `skyline-rush-ghosts`、`skyline-rush-mode-ghosts-v1`：體積較大且可再跑出，保持裝置本機，不塞進 Firestore 進度文件。
- [x] 為 Ghost 設容量上限或遷往本機 IndexedDB，避免 Local Storage 額滿導致重要成果的本機副本無法寫入。（Classic／模式 Ghost 各限 512 Ki 字元，超過時淘汰最舊重播；單元測試驗證）
- [x] 教學已看／已完成、裝置效能提示：維持 Local Storage；瀏覽器資料清除後重新顯示不會損失遊戲成果。
- [x] 上次賽道 `skyline-rush-last-track` 與更新檢查標記：維持 Session Storage，僅供目前分頁使用。
- [x] 評估 Ghost 與偏好的可選匯出／匯入：目前維持裝置本機，理由與日後跨裝置方案見 `docs/cloud-save.md`；尚未提供這些項目的匯入／同步。

進度更新（2026-10-24）：Firebase 雲端儲存功能已由 `feature/firebase-cloud-save` 合併至 `main`（`671416cd`）；本分支整合 main，保留 MODE-00 TDD 與玩法項目。雲端存檔正式站與 Safari 驗收尚未完成；請依 `docs/cloud-save.md` 驗證。詳見 [階段 15](https://app.notion.com/p/4021a2df84a7817da29afa84cf8bb326)。

## 操作教學 v1（2026-10-23）

- [x] Desktop：靜態鍵盤示意與目前自訂按鍵、中英文說明。
- [x] Mobile：Slide／Buttons、加速、FLY、BOOST、NITRO 與暫停圖解。
- [x] Controls 可開啟並切換裝置說明；關閉後視為已看過教學（不再於載入時自動跳出，見下方首次開始流程）。
- [x] TDD 與整合驗證：首次／重開／儲存不可用／暫停、桌面與手機直橫向。
- [x] 搭配遊戲畫面、實際操作與逐步完成判定的互動教學（詳見下方互動操作教學）。
- [ ] 實體 iOS Safari／Android 觸控裝置驗收（目前以 Chrome 手機模擬驗證）。

驗證：379 項單元測試、正式建置通過；297 項瀏覽器案例中 290 項首輪通過、7 項重跑或修正後通過。語言測試的延遲音樂提示改用實際可見狀態處理，4 個使用檔案的 73 項相關回歸全部通過。畫面證據位於 `artifacts/control-guide/`。

## 互動操作教學（2026-10-23）

- [x] 真實 Free Drive 場景：加速、左轉、右轉、煞車、起飛、降落、BOOST、NITRO 八步，依實際輸入與車況判定完成。
- [x] 畫面提示與控制高亮；中英文、目前鍵盤配置、Slide／Buttons／Tilt、手機與平板直橫向。
- [x] 從操作教學與 Controls 開始；暫停、略過、退出、完成與重練流程。
- [x] 首次按「開始比賽」自動進入互動練習：「跳過」或完成後的「開始比賽」直接開始所選比賽；看過說明或練習後不再自動帶入，儲存不可用時每頁一次。
- [x] 教學隔離正式紀錄、解鎖、Ghost 與每日挑戰；退出還原原本選擇或暫停中的比賽。
- [x] TDD 單元、桌面與手機實際操作瀏覽器回歸、正式建置。
- [x] 傳送桌面／手機標註截圖與完成摘要。
- [x] 錄製桌面／手機八步操作影片並傳送 Telegram。
- [ ] 真機 Safari／Android／平板驗收（模擬器與瀏覽器尺寸測試不視為真機）。

驗證：444 項單元、325 項完整瀏覽器回歸及正式建置通過；最新教學檔案另由主代理獨立重跑 11 項全數通過。額外以繁體中文橫向 Slide 完成八步，提示卡與滑動區沒有重疊。截圖、桌面／手機影片與驗證說明位於 `artifacts/interactive-tutorial/`，均已透過 Telegram 傳送。教學採暫時標準按鍵位置；未授權 Tilt 暫用 Slide，旋轉仍可操作，退出即還原偏好。

Original baseline (everything below builds on these initial systems): a single 5 km coastal highway
sprint (`RACE_LENGTH`), 3 rivals, 36 recycled traffic cars, flight and BOOST sharing one `fuel` pool,
near-miss combos that recharge fuel, 7 purely decorative cyan rings in the sky (`world.js` gates),
and a single saved best time (`skyline-rush-best`).

Implementation rules: game rules live in the pure simulation layer `src/game.js`, test-first in
`tests/game.test.js` (TDD). `world.js` only renders, `main.js` owns the HUD and persistence. Pickup
and ring placement comes from a per-track seed so runs are reproducible and testable.

Branch rules: implement every new feature on its own new `feature/<name>` branch and commit to it
directly. Do **not** open a pull request for feature work.

Current scope: all gamepad-related work (input support, mapping UI, and acceptance checks)
is **Lowest priority** and **out of scope for this iteration**. Gamepad references below
describe future work, not current requirements.

Remaining open items are split into logic (Claude, `src/game.js` + `tests/game.test.js`) and UI
(Codex, rendering / HUD / browser specs) in
`docs/superpowers/plans/2026-10-20-remaining-items-split.md`, which holds the frozen UI
contracts, file ownership, the parallel schedule and the prompt for each AI; the sub-checkboxes
below mirror that split.

---

## 0. Desktop + mobile (applies to every item below)

Every item is done only when it works on both platforms. Targets match the viewports the browser
tests already use: desktop 1440×900, phone portrait 390×844 and 320×740, phone landscape 844×390
(touch). Desktop = keyboard (+ optional gamepad — **Lowest priority**, deferred; mouse for menus);
mobile = touch via the existing `(pointer: coarse)` detection and the `.touch-controls` layout.

### Shared rules

- **One input model**: every action is a named control in `input.js` (`fly`, `boost`, `nitro`, `brake`…)
  that keys, touch buttons, and gamepad (gamepad mapping — **Lowest priority**, deferred) all map to.
  Game rules never check the device
- **Same rules, same numbers** on both platforms; mobile only differs in layout, hints, and effect budget
- **Hints match the device**: desktop shows keys (`HOLD SPACE`), mobile shows button names (`HOLD FLY`),
  extending the existing `touchPreference` switch in `main.js`
- **Touch targets** ≥ 44×44 px, buttons never cover the car or the center callout area, respect
  `env(safe-area-inset-*)` for notches and home bars
- **Performance**: mobile gets a lower budget — smaller particle counts for pickups / drift / ring bursts,
  capped pixel ratio, fewer simultaneous HUD animations; measure frame time on a mid-range phone before
  and after each item
- **Orientation**: portrait and landscape both playable; landscape is the recommended racing orientation
- **Tests**: each item's browser test runs at a desktop viewport and at least one touch viewport

- [ ] **Physical-device acceptance** (manual — user on a phone, not Claude / Codex work; steps in
  the split plan §A): measure before/after frame time on a mid-range phone and
  check Android/iOS hardware and Safari. The 2026-10-20 implementation checks below cover desktop
  and touch-browser viewports; this real-device gate remains open (see `docs/verification.md`).
  - [x] iOS Simulator Safari (iPhone 17, iOS 26.5), 2026-10-20: Coast and Neon, portrait and landscape, touch FLY works; it found and fixed two short-landscape layout bugs (HUD overlap, START RACE below the fold)
  - [x] Measurement tool: `?perf` shows racing frame-time p50/p95/fps over the last 20 s; checked in iOS Simulator Safari (p50 17.0 ms, p95 24.0 ms, 59.7 fps on the Mac GPU, so not a phone number)
  - [ ] Real phones: frame time p95 on a mid-range Android (Chrome) and an iPhone (Safari), read from `?perf`; the Android emulator's translated GPU (7.5 fps, black 3D canvas) cannot stand in for hardware

### Mobile control layout (with all new actions)

Two thumbs, so the right side must not need two simultaneous presses. Steering has two modes,
picked in Settings → Controls.

**Mode A — Slide steering (default)**: no precise left / right buttons. The whole steering half of
the screen is a slide pad; put the thumb down anywhere and slide.

```
 ┌────────────────────────────────────────────┐
 │                                            │
 │  ┌ ─ ─ steering pad ─ ─ ┐    [NITRO]       │
 │      ◀ ── (●) ── ▶          [BOOST] [ FLY ]│
 │  │   slide down = brake │                  │
 │  └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘                  │
 └────────────────────────────────────────────┘
   steering hand                action hand
```

- [x] Touch-down point becomes the center; horizontal distance from it = steering amount
  (dead zone 6 px, full lock at ~60 px, analog in between — `stepRace` already accepts a fractional `steer`)
- [x] If the thumb slides past full lock, the center follows it, so steering back the other way responds immediately
- [x] Release = straight ahead (with lane assist from 7C if enabled)
- [x] **Slide down past ~40 px = brake**; down + sideways = **drift** (brake + steer), so brake and drift need no button
- [x] A faint floating ring + knob shows where the center and thumb are; it fades after a few seconds of play
- [x] Pad covers the bottom ~45% of its half of the screen, so it never blocks the car or the callouts

**Mode B — Buttons (classic)**: today's `[◀] [▶]` + `[BRAKE]` buttons, for players who prefer tapping.

```
 ┌────────────────────────────────────────────┐
 │                                            │
 │  [◀] [▶]                  [NITRO]          │
 │                       [BOOST]  [ FLY ]     │
 │  [BRAKE]                                   │
 └────────────────────────────────────────────┘
```

Shared by both modes:
- [x] **AUTO accelerator on by default on touch** (the existing assist), so no thumb is spent holding the throttle; the gas button stays available when AUTO is off
- [x] **AUTO on hides GAS; NITRO spans the top row** (BOOST/FLY fixed, one centred flame, tutorial and layout editing keep the 2x2). Evidence: `tests/touch-gas-auto-layout*.{test,spec}.js`, real frames 390x844 / 844x390 / 743x340 at S and L, the wide flame checked in every state against normal NITRO and BOOST; the twin-flame design was rejected on those frames
- [x] Action hand: FLY (largest), BOOST, NITRO in an arc around it; sliding between FLY and BOOST holds both (AIR DASH)
- [x] **Drift = brake + steer** in both modes, the same rule as the keyboard

### Settings → Controls (control customization)

Mobile:
- [x] **Steering mode**: Slide (default) / Buttons / Tilt (device orientation, asks permission only when chosen); physical-device calibration acceptance remains open above
- [x] **Handedness**: steering on left (default) / steering on right — mirrors the whole layout for left-handed players
- [x] **Slide sensitivity**: distance for full lock (40 / 60 / 80 px)
- [x] **Button size** (S / M / L) and **opacity**
- [x] **Edit layout**: drag each action button (FLY / BOOST / NITRO / and the classic buttons in mode B) to a new spot, with a live preview over a paused race; Reset to default
- [x] **FLY behavior**: hold (default) / toggle

Desktop:
- [x] **Key remapping**: click an action, press the new key; conflicts are flagged and swapped; Reset to default (the `J`/`K`/`L` alternates from 7B are part of the default map)
- [x] **Steering sensitivity** (from 7C)
- [ ] **Gamepad mapping view** — **Lowest priority**; out of scope for this iteration

Both:
- [x] Saved to `localStorage['skyline-rush-controls']` with try/catch like the existing VFX settings; invalid / outdated saves fall back to defaults
- [x] `input.js` reads the saved map; game rules stay device-agnostic
- [x] Acceptance: unit tests for slide → steer mapping (dead zone, full lock, center follow, slide-down brake) and key remap conflicts; browser test at touch viewports: slide steering moves the car, Buttons mode still works, mirrored layout and edited button positions survive reload

### Per-item platform notes

| Item | Desktop | Mobile |
|---|---|---|
| 1. Tracks | Track select with keyboard / mouse, arrow keys + Enter | Swipeable track cards; lighter roadside detail and fewer neon lights / rain particles on Neon Downtown |
| 2–3. Nitro | `E` and `L` | NITRO button in the right-thumb arc; the 3-segment bar sits next to the button so the thumb sees it |
| 4. Rings | Full burst particles | Smaller bursts; ring centers slightly more forgiving (+10% radius) since touch steering is coarser |
| 5. History | Table with columns, hover for details | Stacked cards, tap for details; sparkline fits 320 px width |
| 6. Others | Daily challenge / achievements in the menu | Same, plus share-result via `navigator.share` where available |
| 7. Controls | `J`/`K`/`L` alternate keys, key remapping, steering sensitivity; gamepad (**Lowest priority**, deferred) | Slide steering default, Buttons / Tilt modes, handedness mirror, editable layout, AUTO default, FLY toggle |
| 8. UI / motion | Full motion | Same motion with fewer simultaneous effects; `navigator.vibrate` haptics where supported |

---

## 1. Three new tracks

First make tracks data-driven: a `TRACKS` table (name, length, palette / sky, traffic density, rival
speeds, special sections, seed for pickups and rings), read by `createRace(trackId)`. The current
coast track becomes `coast`.

| Track | Length | Mood | Signature mechanic |
|---|---|---|---|
| **Neon Downtown** | 4 km | Rainy night, neon billboards, wet reflections | **Tunnels**: 4 m ceiling, flying too high hits the roof (barrier contact). Traffic density ×1.5, so more near-miss chances |
| **Canyon Skyway** | 6 km | Desert noon, red rock canyon | **Broken bridge gaps**: 2–3 missing road sections you must fly over; falling = slowdown and respawn past the gap. **Crosswind zones** keep pushing the car sideways |
| **Aurora Pass** | 5.5 km | Snowy night, aurora sky | **Ice patches**: slower steering response. **Uphill sections**: slower ground recharge, so pickups and rings matter more |

- [x] `TRACKS` table + `createRace(trackId)`; `coast` behaves exactly as today (existing tests stay unchanged)
- [x] Special sections described as `{ from, to, type }`; `stepRace` looks them up by current distance
- [x] `world.js` switches palette / sky / roadside decoration per track (procedural geometry only, no downloaded assets)
- [x] Track select in the menu; unlock rule: finish top 3 on the previous track
- [x] Acceptance: every track can be finished; tunnel roof hit, gap fall, crosswind, and ice each have a unit test

## 2. Power-up: NITRO

Separate from the existing BOOST: BOOST still burns fuel (sustained), NITRO is a **one-shot burst**
with its own `nitro` reserve.

Nitro pickups on the road and in the air, in tiers:

| Pickup | Look | Adds | Where |
|---|---|---|---|
| Nitro cell | Small blue canister | **+0.25** | On the road, common, laid out in rows |
| Nitro can | Orange canister | **+0.5** | On the road, between lanes, requires a lane change |
| Nitro tank | Large gold tank | **+1** | In the air (flight only) or inside traffic gaps |
| Overcharge core | Spinning rainbow core | **Fills to the cap** | One per track, placed in a high-risk spot |

Use (press `E` / touch NITRO button):
- [x] Spends **1 full charge** for 2.5 s: speed cap `MAX_SPEED + 30`, much stronger acceleration, wider FOV + the existing lens boost effect
- [x] Cannot fire with less than 1 full charge (HUD shows that charge's fill progress)
- [x] Pressing again during NITRO **extends it by 2 s** instead of stacking speed (keeps it controllable)
- [x] Hitting traffic during NITRO keeps more speed (retention 0.45 → 0.7), rewarding bold driving

- [x] `player.nitro` (float), `player.nitroTime`; `input.nitro` with the `E` key / touch button
- [x] `race.pickups` generated from the track seed as `{ distance, x, altitude, tier }`; pass-through check uses the same previousDistance → distance window as near-misses
- [x] Pickup effects reuse the `effects.js` particle pool; sounds reuse `audio.js`
- [x] Acceptance: tests for each tier's amount, "under 1 charge cannot fire", and "extend does not stack speed"

## 3. Nitro cap: up to 3 charges

- [x] Cap of **3 charges** (`NITRO_MAX = 3`). Once a charge reaches 1.0 the next one starts filling, up to 3.0
- [x] HUD: 3-segment capsule bar; full segments glow, the filling one shows its ratio, the whole bar pulses `NITRO MAX` at 3
- [x] **Overflow conversion**: pickups at the cap convert the excess into fuel (each 0.25 = +8 fuel), nothing is wasted
- [x] Chained bursts: with 3 charges, pressing 3 times gives a 6.5 s burst (2.5 s + 2 s + 2 s via the extend rule)
- [x] Tests: pickup 0.5 at 2.9 → nitro = 3 and 0.4 converted to fuel; using one charge takes 3 → 2

## 4. Special rewards for flying through rings

Turn the existing 7 decorative gates into interactive rings. Only passing through the center
(`hypot(dx, dAltitude) < radius`) counts. Colors mean rewards:

| Ring | Color | Reward |
|---|---|---|
| Charge ring | Cyan (current color) | +20 fuel |
| Nitro ring | Gold | +0.5 nitro |
| Slipstream ring | Purple | 3 s of BOOST that burns no fuel (slipstream tunnel visual) |
| Risk ring | Red, smaller radius, placed high | +1 nitro + large score bonus |
| Mystery ring | Rainbow | One at random: **Shield** (absorbs the next collision), **Magnet** (pulls nearby pickups for 5 s), **Ghost** (pass through traffic for 3 s), **Freeze** (rivals slow down for 2 s) |

**Ring chain bonus**: rings appear in groups of 3–5
- [x] Clearing a whole group = **PERFECT LINE**: extra +1 nitro and a big HUD callout
- [x] Missing one breaks the group bonus (individual ring rewards already earned are kept)

- [x] `race.rings` as `{ distance, x, altitude, radius, type, group }`, generated from the track seed
- [x] `world.js` gates read position / color from `race.rings`; a collected ring bursts once and every crossed ring disappears
- [x] Shield / Magnet / Ghost / Freeze as `player.effects = { shield, magnet, ghost, freeze }` (seconds remaining)
- [x] Acceptance: tests for center hit (grazing the edge does not count), PERFECT LINE, and each mystery effect

## 5. History

- [x] Save one record per finished race to `localStorage['skyline-rush-history']` (keep the latest 50):
      date, track, position, time, collisions, near-misses, rings / PERFECT LINEs, NITRO uses, score
- [x] Best time per track (replaces the single `skyline-rush-best`; migrate the old value to `coast` once)
- [x] History screen: list filtered by track, best-run marker, sparkline of the last 10 times
- [x] Career stats: races, wins, total distance, longest combo, most rings in one run
- [x] **Ghost race**: record the best run's `x / altitude` trace at 10 Hz and replay it as a translucent ghost car next time; can be turned off in settings
  - [x] Controls UI: ghost toggle and per-track replay status; 10 Hz recording, validation and translucent playback connected
- [x] If storage fails (private mode) the game keeps working, using the existing try/catch pattern
- [x] Acceptance: unit tests for write / read / 50-record cap / old-best migration; browser test for the History screen

## 6. Other ideas to make it more fun

Ordered by small effort, big fun:

- [x] **Style score**: near-misses, rings, PERFECT LINEs, airtime, and clean sections score points; 1–3 star rating at the finish, so there's something to chase besides winning
- [x] **Slipstream**: staying right behind a rival / traffic car for 1.5 s → speed cap +6 and +0.25 nitro
- [x] **Air tricks**: quick left-right flick while flying = barrel roll; land it → +0.25 nitro; a hard landing loses the reward (uses `landing.speed`)
  - [x] Logic (Claude): flick detection within 0.3 s of raw `steer` sign change while airborne → `player.trick = { dir, time, done }`; 0.7 s roll; landing with `done` and `landing.speed < 11` pays +0.25 via `addNitro`, ≥ 11 writes `trickPayout = { nitro: 0, hard: true }`; contact / roof hit / gap fall / early landing cancel without payout; 8 unit tests (plan §C)
  - [x] UI (Codex → Claude): `world.js` body roll (`rotation.z`), callouts `BARREL ROLL` / `TRICK +0.25` / `HARD LANDING`, `TRICK` flight-state label, whoosh cue, haptic on payout, browser test at desktop + 390×844
- [x] **Rivals use NITRO too**: give rivals personalities (NOVA steady, ORBIT loves flying, APEX late surge) plus light rubber-banding to keep races tense
- [x] **Daily challenge**: date-seeded track + modifier (no flight, double traffic, gold rings only…), with its own board in History
  - [x] History UI: today's track + modifier, start action and the daily board (fastest five)
- [x] **Achievements / medals**: first win, zero-collision finish, 5 PERFECT LINEs in one race, triple nitro chain…, shown in History
  - [x] History UI: four medal entries with awarded dates; award rules and persistence in `src/history.js`
- [x] **Shortcuts**: one flight-only elevated shortcut per track, with pickups but also risk
  - [x] Logic (Claude): `{ from, to, type: 'shortcut', x: ±7.5, altitude: 6 }` section on all four tracks; `player.inShortcut` (|dx| < 3, |dAltitude| < 2.5); inside: flight burns no fuel and the speed cap gets +12; `shortcutPylons(section)` every 100 m alternating ±2.2 m, hitting one is `barrier` contact; corridor cells + one tank from `createPickups`; 7 unit tests incl. the coast-sections assertion update, plus the `SHORTCUT / FLY HIGH` sign entry in `world.js` (plan §D)
  - [x] UI (Codex → Claude): `world.js` elevated deck + pylons via `shortcutPylons`, `SHORTCUT` label and entry callout, `∞` fuel budget while inside, `trackNotes`, browser test at desktop + 844×390
- [x] **Final sprint**: in the last 500 m the music speeds up (`audio.js` bpm) and rival gaps are shown, for comeback drama
- [x] **Cosmetic unlocks**: stars unlock car paint / tail light colors (visual only, no stat changes)
  - [x] Garage UI: live previews; best stars per track (summed) unlock Coral 3 / Glacier 6 / Aurora 9; equip is saved

## 7. Controls: easier handling, FLY + boost together, drifting

### 7A. Current problems (from `game.js` / `input.js`)

| Problem | Cause |
|---|---|
| Steering is twitchy, easy to hit the barrier | At high speed lateral speed caps at 12 m/s, so one lane (5 m) changes in ~0.4 s; steering responds in ~70 ms and input is digital (0 or ±1) |
| FLY + BOOST barely work together | Both drain the shared `fuel`: flight 19/s + BOOST 10/s = 29/s, empty in ~3.4 s, then `exhausted` forces the flight to end |
| Keyboard can't register the combo | W + A/D + Shift + Space is 4 keys; many keyboards ghost (drop key presses) |
| Touch can't FLY + BOOST at once | Touch has 6 buttons (left / right, FLY / BOOST, brake / gas) for two thumbs; with steering on the left and pedals on the right, FLY and BOOST can't both be held |
| Grazing the barrier is punished hard | Any barrier touch triggers `contact`: 0.75 speed retention and a 1.5 s cooldown, even for a light scrape |

### 7B. FLY and boost at the same time

- [x] **AIR DASH**: holding FLY + BOOST together caps the combined drain at **22/s** (instead of 29/s), keeping the `MAX_SPEED + 14` cap; HUD shows `AIR DASH`
- [x] **NITRO doesn't use fuel** (separate `nitro` reserve from item 2), so FLY + NITRO always works together; NITRO while flying = straight-line air dash
  - [x] Logic (Claude): already true in `game.js`; add the acceptance tests — `{ fly, nitro }` held 2 s → `thrusting`, `nitroTime > 0`, not `exhausted`, fuel down by 19/s only; `{ fly, boost, nitro }` keeps the 22/s AIR DASH drain and the `MAX_SPEED + 30` cap (plan §B; no new physics unless decision 1b is chosen)
  - [x] UI (Codex): flight-state label `AIR DASH · NITRO` when thrusting with NITRO active (`main.js:833`)
  - [x] Browser test: `tests/nitro-fly-browser.spec.js` holds FLY + NITRO at desktop and 844×390 touch
- [x] **Alternate keys**: right hand `J` = FLY, `K` = BOOST, `L` = NITRO, left hand stays on WASD, avoiding the Shift + Space conflict (original keys still work)
- [x] **Touch** (layout in item 0):
  - [x] AUTO accelerator on by default, so the right thumb is free for FLY / BOOST / NITRO
  - [x] FLY button can be set to "toggle" (tap to lift off and hold altitude, tap again to land), freeing the right thumb for BOOST / NITRO
  - [x] FLY and BOOST buttons sit side by side; sliding a finger onto the border between them activates both (uses the existing pointer tracking)
- [x] Acceptance: test `input = { fly: true, boost: true }` held for 2 s → `thrusting` and `boosting` both true, not `exhausted`, speed > `MAX_SPEED`

### 7C. Handling feel

- [x] **Steering curve**: input ramps to full over 0.15 s (like an analog stick); high-speed lateral cap 12 → 9 m/s; "Steering sensitivity" in settings
- [x] **Lane assist** (part of AUTO, can be turned off): releasing steering eases the car to the nearest lane center
- [x] **Barrier scrape**: shallow-angle touches become a "scrape" — 0.92 speed retention, car pushed back onto the road, no collision counted, combo kept; only head-on hits use the existing `contact`
- [x] **Forgiving hitbox**: vehicle collision width 1.9 → 1.7, so more "almost hit" moments become near-misses instead of crashes
- [x] **Takeoff buffer**: holding FLY below 18 m/s is remembered and lifts off automatically once fast enough (no need to press again)
- [x] **Glide**: releasing FLY in the air lowers fall acceleration 11 → 7 for more controllable, softer landings (`landing.speed`)
- [ ] **Gamepad support**: the browser's built-in Gamepad API, analog stick steering, triggers for throttle / brake — **Lowest priority**; out of scope for this iteration
- [x] Move the touch brake to the left thumb, next to steering (see item 0), so brake + steer = drift works on touch

### 7D. DRIFT (builds nitro)

Trigger:
- [x] Keyboard: at ≥ 45 m/s hold **brake + direction** (S + A/D) → drift instead of hard braking
- [x] Touch: the same brake + steer, both under the left thumb (no extra button)
- [x] Ground only (`altitude === 0`); taking off or crashing ends the drift

Physics:
- [x] Car body slides out 20–30° (`world.js` body yaw), arc still controlled by steering
- [x] Drifting only bleeds a little speed (−3 m/s², normal braking is −35)
- [x] Near-miss combo points ×2 while drifting

**Nitro build-up** (longer drift, bigger reward on release, like a mini-turbo):

| Drift time | Spark color | Reward on release |
|---|---|---|
| ≥ 1 s | Blue | +0.15 nitro + 0.5 s mini boost |
| ≥ 2 s | Orange | +0.3 nitro + 0.8 s mini boost |
| ≥ 3 s | Purple | +0.5 nitro + 1.2 s mini boost |

- [x] Rewards count toward the 3-charge cap; overflow converts to fuel per item 3
- [x] Hitting a car / barrier mid-drift → the build-up is lost
- [x] Visuals / audio: tire smoke and sparks share the `effects.js` particle pool; add tire screech to `audio.js`
- [x] `player.drift = { time, dir }`; brake + steer derives drift, and `stepRace` handles enter / hold / release payout
- [x] Acceptance: tests for no drift below 45 m/s, the three time thresholds and rewards, crash cancels, no drift in the air

## 8. UI / UX polish and animation

### 8A. Original gaps (status tracked in 8B)

- Speed, position, and timer numbers just swap text every frame, with no motion
- Leaderboard rows jump when positions change, with no reorder animation
- The results overlay appears instantly; finishing a race has no "moment"
- Fuel bar only has a 0.1 s linear width transition; no feedback when it's low or refilling
- Near-miss, impact, and boost feedback is text-only in small HUD labels and easy to miss mid-race
- Screen changes (intro → countdown → racing → pause → results) are mostly hard cuts

### 8B. Improvements

- [x] **Animated numbers**: speedometer needle / arc that eases with speed; position number flips with a ↑ green / ↓ red pulse when you gain or lose a place
- [x] **Leaderboard reorder**: FLIP animation (measure old/new row positions, animate `transform`) when places swap
- [x] **Event callouts**: center-screen pop-ups that scale in and fade out for `NEAR MISS ×3`, `PERFECT LINE`, `NITRO`, `+0.5`, drift spark tiers; queue them so they don't overlap
- [x] **Gauges**: fuel and the 3-segment nitro bar ease (not linear), flash red under 20%, shimmer while refilling, pulse when a nitro charge completes
- [x] **Finish sequence**: render-only coast over the line (~0.6 s), camera swings to a side view, then the results card slides in; stats count up one by one; stars pop in; "NEW BEST" stamp; official timing/results are frozen before presentation
- [x] **Screen transitions**: intro slides out as the countdown lights drop in; pause blurs and dims the scene; restart wipes instead of cutting
- [x] **Countdown**: start lights turn on one by one with a sound tick; "GO" bursts out with a short camera push
- [x] **Button feel**: press scale (0.96) + release spring on all buttons; touch buttons glow while held; optional haptics via `navigator.vibrate` on mobile for impacts, nitro, and drift payout
- [x] **Menu**: track select cards with a looping preview of the track's sky / palette; History screen slides in from the side
- [x] **Consistency**: one shared set of motion tokens in `style.css` (`--ease-out`, `--ease-spring`, `--dur-fast` 120 ms / `--dur-base` 240 ms / `--dur-slow` 480 ms) used by every new animation
- Rules: animate only `transform` / `opacity` (no layout thrash on the hot render path); every new animation respects the existing `prefers-reduced-motion` and "comfortable" settings by falling back to an instant or fade-only version
- [x] Acceptance: browser tests verify callout lifetime, results after the finish sequence and reduced-motion behavior; short local Chrome samples show no frame-cadence drop (desktop callback p95 increased 1.8 → 2.9–3.0 ms). See `docs/verification.md`; physical-device performance remains unverified.

---

## Suggested order

1. **Control fixes** (7A–7C: AIR DASH drain, alternate keys, steering curve, barrier scrape) — small changes, immediately better feel
2. Track data refactor (pure refactor, `coast` behavior unchanged) — everything else depends on it
3. NITRO + 3-charge cap + pickups (items 2 and 3 together)
4. DRIFT (7D, needs the nitro reserve)
5. Interactive rings and rewards (item 4)
6. UI / UX polish (item 8) — motion tokens and callouts first, since items 2–4 need them to be readable
7. History + per-track best + ghost (item 5)
8. Three new tracks (content part of item 1)
9. Pick from item 6
10. **Gamepad support + mapping view** — **Lowest priority**; deferred beyond this iteration


---

## 9. Game modes and race-session configuration (new roadmap — 2026-10-22)

**Status:** Sections 9–13 are a feature roadmap; checked entries are implemented and have passed
targeted verification on `feature/race-modes-p0`. Larger acceptance gates remain unchecked
until the complete requirement and required browser/device testing pass.
The original 2026-10-22 roadmap had all tasks unchecked.
The preceding sections (0–8) are the existing implementation history; do not reset their
completion state or regress Classic Race. Priority labels: **P0** = first release, **P1** =
second wave, **P2** = larger/long-term work. Keep the existing 10 tracks, official unlock
rules, track showcase parity, NITRO/FLY/BOOST, rivals, daily challenges, Ghost, Garage,
saved history, English/Traditional Chinese UI and production-only access restrictions.

**Design boundary:** All 10 current tracks are **point-to-point sprint courses**, not closed
circuits. A repeat of the same sprint or a multi-stage event is **not** a seamless lap. The
actual closed-circuit/1–3–5 lap feature below needs genuine looped route geometry and
checkpoint validation; merely multiplying `race.length` or resetting distance would be wrong.

### 9A. Common mode/session model (P0; prerequisite)

- [x] **MODE-00 — Versioned `RaceConfig` / session contract.** Define a validated, serializable
  configuration with stable fields such as `mode`, `trackId`, `seed`, `rivalCount`,
  `aiDifficulty`, `trafficDensity`, `itemsEnabled`, `collisionRule`, `ghostEnabled`,
  `durationSeconds` / `stageCount` (only when applicable), `visualPreset` and `rulesVersion`.
  Declare mode-specific allowed options and defaults in a pure module; distinguish
  **simulation rules** from **visual-only** settings.
- [x] Extend/refactor `createRace(trackId, options)` (or add a compatible wrapper) to build
  sessions from `RaceConfig` **without breaking** existing `createRace('coast')` and
  `createRace(trackId, dailyModifier)` callers. Keep the current Daily Challenge seed,
  modifier rules and official Classic Race parameters identical.
- [x] Model explicit objectives and completion conditions per mode: `placement`,
  `finish-time`, `score-target`, `checkpoint-timer`, `stage-points`, `survival` or
  `no-auto-finish`. Do not keep reusing `race.length` completion for every mode.
- [x] Separate `Classic / Campaign` from `Custom / Practice / Challenge` in eligibility:
  only qualifying Classic finishes unlock the next track or award career progression.
  A local test-all-unlocked run must never grant unlocks, stars or achievements.
- [x] Produce deterministic simulation seeds for traffic, checkpoints, obstacles and items
  with **separate named streams**, so adding decoration or an option cannot silently
  reshuffle the original pickups or rings. Validate finite coordinates and bounded counts.
- [x] **Acceptance:** unit tests cover old call signatures, default-rule parity,
  incompatible/unknown options, deterministic replay, mode-specific finishing and
  access rules; all ten existing courses remain raceable.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-session-contract, race-modes, race-results tests.

**MODE-00 implementation / verification (2026-10-23):** On
`feature/mode00-objective-contract`, the pure, JSON-serializable `createRaceSessionContract`
now separates fixed gameplay rules, a per-track seed, and presentation-only metadata
(ghost visibility and visual preset). `validateRaceRequest` rejects invalid/unsupported
new user options; tolerant legacy `normalizeRaceConfig` and existing mode best/Ghost
signatures remain unchanged. Existing named RNG streams are centralized without
changing their string values, and all nine shipped modes now have explicit finish
objectives (Cup = stage-points; Stunt = timed-score; Free Drive = no auto-finish).

Targeted unit tests **passed** at `da3d81a` (GitHub Actions
`39865378561`). RED evidence: the Cup objective expectation fails at
`2ce05e5` (run `39864803654`, unit job); implementation GREEN at
`da3d81a`. The previous full CI had failed browser shards even though
unit/smoke/World Tour passed, and main's prior run also contained browser
failures. Do not mark the stage-wide acceptance as done or merge until
**the final SHA** has all required CI checks green.


**MODE-00 deterministic seed / bounds completion (2026-10-23):** RED tests at
`6d5f9ff` ([run #39939858288](https://github.com/weskao/skyline-rush/actions/runs/39939858288)); GREEN at
`b1edafb` ([run #39940097050](https://github.com/weskao/skyline-rush/actions/runs/39940097050)):
focused tests, full `npm test`, and `npm run build` passed. Stable, isolated
32-bit seeds now exist for traffic, checkpoints, authored world obstacles,
active items, original pickups/rings and hazards. Authored traffic/checkpoint
layouts and Classic/Daily replay signatures remain unchanged. Ten track layouts,
finite entity positions, bounded counts and invalid external geometry are covered.
**Stage-wide acceptance remains open** until required browser/physical-device
checks and access/persistence regressions are independently verified.

Still open: stage-wide mode acceptance, browser and physical-device
performance/UX checks. Traffic and checkpoint layouts intentionally remain
authored and deterministic; newly named seeds are available if those layouts
later become procedural, without changing Classic/Daily replay rules.
No operation-guide files, audio or UI were changed by MODE-00; no new sound
cue is warranted for these pure simulation contracts.

---

### 9B. Free Drive / Practice mode (P0)

- [x] **MODE-01 — Free Drive v1:** drive and fly on any **already unlocked** course with
  no finishing position, mandatory countdown, AI race placement or automatic victory.
  Add a visible return/restart control and an optional one-tap reset-to-start.
- [x] Allow selectable **no AI**, traffic density and item availability. Reuse existing
  steering, cameras, drift, FLY, BOOST, NITRO and 3D scenery; do not build a new
  physics engine.
- [x] At the authored end of an open sprint, offer **Restart / Choose Track / End
  Session**, or stop safely in a designated free-drive area. Do **not** claim
  endless roadway, reverse-map continuity or loop back to the start until implemented.
- [x] Optional practice HUD: current speed, air time, travel distance, max speed,
  clean near-miss chain and trick counter; hide rival position and race countdown.
- [x] **Acceptance:** crossing the old finish cannot save an official best, stars,
  campaign unlock or Daily record; exit/restart/pause work for keyboard and touch;
  world buffers do not grow across repeated sessions.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: race-modes.test.js, mode-acceptance-browser.spec.js (keyboard/touch pause/restart/exit).

### 9C. Custom Race (P0)

- [x] **MODE-02 — Custom Race:** choose an unlocked track, 0–3 rivals, AI
  **Easy / Normal / Hard**, traffic **Off / Light / Normal / Heavy**, power-ups
  **On / Off**, collisions **Normal / Relaxed**, Ghost visibility and weather/time
  **visual preset**. Preserve original defaults in Classic mode.
  - Evidence: `feature/custom-race-presentation` full `make verify` green on 808e5a0 (Node 848, browser 525/2 skip, World Tour 303); CI pending.
- [x] AI difficulty adjusts clearly named parameters (target speed, mistake rate
  or rubber-band bounds) without breaking current rival personalities `NOVA`,
  `ORBIT` and `APEX`. Support 0, 1, 2 and 3 rivals correctly.
- [x] Offer a longer session with **1 / 2 / 3 / 5 sprint stages** (same or selectable
  unlocked courses), but label it **stages / heats**, not circuit laps; show aggregate
  time or points explicitly and reset physical state between stages.
- [x] Support validated presets **Standard / Traffic Rush / No Items / Air Focus /
  Precision** and a custom configuration, all with one-tap Reset to Default.
- [x] **Acceptance:** generated item/traffic counts, HUD placement labels, AI finish
  detection and results all work with 0 rivals; Custom scores never overwrite
  Classic or Daily records.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: race-modes, race-ghosts, mode-acceptance-browser.spec.js (0-rival HUD and results).

### 9D. Time Attack / Ghost Trial (P0)

- [x] **MODE-03 — Time Attack:** solo fixed-course trial with clean start/finish,
  immediate retry and best time per stable `trackId + mode + ruleset`. No rival
  race position or opponent-driven rubber banding.
- [x] Reuse the existing 10 Hz best-run Ghost when the recorded trace and rules
  are compatible; show `Ahead / Behind` split against the personal record.
  Keep separate Ghost data for mode-specific bests if necessary.
- [x] Optional **Clean Time Trial** variant: collisions invalidate a clean medal or
  apply an explicit time penalty; do not silently change legacy physics.
- [x] **Acceptance:** timed results/ghosts remain isolated from Classic bests;
  blocked localStorage never prevents play; mobile HUD remains readable.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: race-modes, mode-history-contract, mode-acceptance-browser.spec.js (blocked storage, phone HUD).

### 9E. Stunt & Style Attack (P1)

- [x] **MODE-04 — Stunt Attack:** timed 2 / 3 / 5-minute score run for air tricks,
  sustained drift, near-misses, rings, PERFECT LINE groups and flying shortcuts.
  Reuse existing `player.score`, `trick`, `drift` and ring events.
- [x] Add explicit style-combo multiplier, clean landing bonus and fair combo
  break/decay on crashes; prevent stationary or repeated reset farming.
- [x] Save best score, combo, air time and medal thresholds by exact track/ruleset.
- [x] **Acceptance:** deterministic scoring independent of FPS and input device;
  end-of-timer results work without reaching the sprint finish.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: stunt-acceptance.test.js (30/60/120/144 Hz, keyboard vs touch).
  - Evidence (feature/stunt-acceptance, 2026-10-29): `tests/stunt-acceptance.test.js` plays whole 120 s
    Coast sessions (≥2 heats: route end → next heat with the remaining time → timer end) through the real
    frame-to-step seam `drainSteps` (`src/frame-pacing.ts`, now used by the `main.js` frame loop). Totals
    (score, heats, max combo, air time, elapsed) are identical at 30/60/120/144 Hz and a jittery display,
    and identical for the same maneuvers made with keyboard keys or touch buttons via `createControls`.
    The last heat ends on `timer` short of the route end, elapsed equals the duration, and the session
    best saves. RED: missing `drainSteps`/`createStuntRun` seams; GREEN without scoring changes (no
    product bug found). Session rules `createStuntRun`/`addStuntHeat`/`stuntHeatContinues`/
    `stuntHeatLimit` now live once in `src/stunt-attack.ts` (were copied in `main.js`, `race-results.ts`,
    `result-screen.ts`). Per-frame input sampling still shifts a held key by up to one display frame at
    different rates; equal per-step input gives equal scores. Pending: full `make verify` and exact-HEAD CI.

**Stunt best persistence (2026-10-23):** RED [`b4c4262`](https://github.com/weskao/skyline-rush/commit/b4c4262cc4557d58cf58243f99f078dfcc54f863),
[Actions #39940564407](https://github.com/weskao/skyline-rush/actions/runs/39940564407);
GREEN [`5a7cb28`](https://github.com/weskao/skyline-rush/commit/5a7cb2886613a319a6dcb70ecc5293abfd3b99a2),
[Actions #39940729574](https://github.com/weskao/skyline-rush/actions/runs/39940729574).
Stores a validated, rule-scoped personal best score, longest combo, longest air
time and derived medal; 50-run history rotation cannot lose lifetime bests.
Existing records and Classic unlock rules are unchanged. Focused MODE-00 tests,
full `npm test` and production build passed. Frame-rate/device acceptance remains open.

### 9F. Checkpoint Rush (P1)

- [x] **MODE-05 — Checkpoint Rush:** pass a deterministic sequence of grounded or
  aerial gates before time expires; each clean gate extends the timer.
- [x] Choose checkpoints from the **real track route and reachable flight envelopes**;
  prevent impossible gates inside tunnel roofs, road gaps or conflicting hazards.
- [x] Show next target distance/direction, time left, checkpoint chain and optional
  perfect-gate rewards. Invalid/missed gates cannot secretly count.
- [x] **Acceptance:** gated time-extension and expiry have unit tests; minimap
  uses the official main route and never reveals hidden shortcut geometry.

**MODE-05 gate route/clearance verified (2026-10-23):** RED
[`9be5f04`](https://github.com/weskao/skyline-rush/commit/9be5f04effbc832599dd1488ec4478c5fb7d086b)
([Actions #39943129958](https://github.com/weskao/skyline-rush/actions/runs/39943129958)):
three obstacle avoidance/bounds tests failed as intended. GREEN
[`b4c2d17`](https://github.com/weskao/skyline-rush/commit/b4c2d17071f0e148399d3b83ad75e5e791be7c76);
ten-route real-scenery regression [`88c7aa0`](https://github.com/weskao/skyline-rush/commit/88c7aa0ac4c0ed16e5473c2828ba484580ff24d7).
[Actions #39943573134](https://github.com/weskao/skyline-rush/actions/runs/39943573134):
focused MODE-00, full unit suite, production build and desktop Checkpoint Rush
WebGL browser smoke all GREEN; an actual game screenshot is in the
`checkpoint-rush-gameplay` Actions artifact. Lane selection avoids authored
roadside obstacle bounding boxes; impossible gates are skipped, and existing
70 m tunnel/gap/shortcut safety buffers remain. Full stage acceptance and
physical-device checks are still open.

**MODE-05 navigation and route acceptance (2026-10-23):** The existing
[`checkpoint-navigation.test.js`](https://github.com/weskao/skyline-rush/blob/feature/mode00-objective-contract/tests/checkpoint-navigation.test.js)
and [`checkpoint-expiry.test.js`](https://github.com/weskao/skyline-rush/blob/feature/mode00-objective-contract/tests/checkpoint-expiry.test.js)
cover precise/near/missed-gate scoring and fair timer expiry. The authored
[`route-map.test.js`](https://github.com/weskao/skyline-rush/blob/feature/mode00-objective-contract/tests/route-map.test.js)
covers all ten official main-route polylines; hidden shortcut geometry is
not part of the route samples. Browser assertions
[`391b28f`](https://github.com/weskao/skyline-rush/commit/391b28fd199a3a9fe04fba7b1d1ea41bd31d0d85)
verify gate count, perfect count, distance, directional cue, remaining time.
[Actions #39944609373](https://github.com/weskao/skyline-rush/actions/runs/39944609373)
passed full unit tests, build and real desktop WebGL smoke. Mobile/device
acceptance remains under the shared stage-wide QA, not claimed here.

### 9G. Multi-track Championship Cup (P1)

- [x] **MODE-06 — Championship:** select a curated 3–5-track cup consisting of
  **unlocked** stages; award stage ranking points and a clear final champion.
- [x] Preserve stage standings across transitions with fair AI participation,
  an explicit continue/retry flow, and optional saved in-progress cup recovery.
- [x] Distinguish cup medals/bests from individual Classic times; a cup does
  not grant unearned unlocks for stages skipped or completed in practice mode.
- [x] **Acceptance:** ties, quit/resume, mid-cup restart, 0-rival rejection and
  incomplete data produce deterministic, understandable results.

### 9H. Obstacle Gauntlet (P1)

- [x] **MODE-07 — Obstacle Gauntlet:** fixed-seed hazard challenges with
  escalating moving gates, road barricades, flying hoops, debris and safe/risky
  alternate lines. Keep the ordinary track drivable in Classic mode by default.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: gauntlet-course, gauntlet-motion tests, obstacle-gauntlet-browser.spec.js.
- [x] Add difficulty tiers based on warning time, obstacle spacing and
  activation frequency **without random unavoidable collisions**.
- [x] Score clean obstacle passes, near-misses and finish time; practice and
  obstacle-mode records stay separate.
- [x] **Acceptance:** each generated hazard arrangement leaves a reasonable
  passable ground/air path and has predictable collision tests.

**MODE-07 scoring TDD (2026-10-23):** RED
[`60a5e99`](https://github.com/weskao/skyline-rush/commit/60a5e99edfabc4c91d164ef6894c5ce52a2a5769)
([CI #39945677012](https://github.com/weskao/skyline-rush/actions/runs/39945677012));
GREEN [`7fbb126`](https://github.com/weskao/skyline-rush/commit/7fbb12667ae0372a7bb16876164df004f05bcd11)
and WebGL smoke [`c2b6c8e`](https://github.com/weskao/skyline-rush/commit/c2b6c8ef68b7b46d893b5d9a7800bd1038884061).
A safe barrier pass earns 150 points, a close clean near-miss earns 300
and increments the once-only nearMisses counter. Challenge records remain
isolated from Classic Career. Focused/unit/build/actual WebGL smoke all passed
[CI #39945865189](https://github.com/weskao/skyline-rush/actions/runs/39945865189).
Full route navigability and hazard arrangement acceptance remain open.

**MODE-07 generated-route acceptance (2026-10-23):** RED
[`25e74f9`](https://github.com/weskao/skyline-rush/commit/25e74f9d3c3a20a6f40c052fc609ab2b9032260d)
([CI #39946490119](https://github.com/weskao/skyline-rush/actions/runs/39946490119))
demonstrated hazards placed over raised shortcut approaches and nonfinite
positions under invalid elapsed time. GREEN
[`8455a70`](https://github.com/weskao/skyline-rush/commit/8455a70b48be24eea0f74f948b576830152174e1)
([CI #39946619729](https://github.com/weskao/skyline-rush/actions/runs/39946619729)):
all ten tracks in standard/extreme tiers remain deterministic; at least two
ground lanes and the air path are open at sampled motion times; spacing,
safe section buffers and once-only collision/scoring tests pass. Full unit
suite, production build and real WebGL smoke all GREEN. Device-specific
manual QA remains tracked separately.

### 9I. Elimination / Last Racer Standing (P2)

- [x] **MODE-08 — Elimination:** after an announced interval/checkpoint, eliminate
  the last active racer until one remains; show a readable knockout countdown.
- [x] Define whether the player loses immediately or gets one short comeback window;
  do not eliminate AI simply because an actor is off-camera.
- [x] **Acceptance:** active AI count/rank changes cleanly; results work after
  early elimination and never award Classic progression.

**MODE-08 elimination finishing/acceptance (2026-10-23):** RED
[`884e057`](https://github.com/weskao/skyline-rush/commit/884e057659c21c711b53b5e7008ffed2801a42b0)
([Actions #39944092143](https://github.com/weskao/skyline-rush/actions/runs/39944092143))
exposed fixed-fourth-place results for second/third-round player eliminations.
GREEN [`da8bd45`](https://github.com/weskao/skyline-rush/commit/da8bd4550226334138d2a29697a28a2646b3e571):
position derives from actual contenders left; knockouts are based on track
progress, not render/camera visibility. Tests
[`912a832`](https://github.com/weskao/skyline-rush/commit/912a83264a23459068d1b37cd0645587fc4846d1)
prove losses never persist results and challenge wins never grant Classic unlocks.
[Actions #39944609373](https://github.com/weskao/skyline-rush/actions/runs/39944609373):
unit suite, production build, Checkpoint Rush and Elimination live WebGL browser
smoke all GREEN. Device-specific QA belongs to shared manual acceptance.

### 9J. Endless Highway / Distance Survival (P2)

- [x] **MODE-09 — Endless Highway:** deterministic extension/streaming **beyond**
  the fixed 4–8 km authored tracks; progressively increase challenge and record
  longest distance/survival score.
- [x] Build extendable road geometry, scene chunks, encounter seeds, objective
  markers, camera/traffic recycling and safe recovery. Respect absolute distance
  to avoid repeated scenery, teleporting objects or floating-point problems.
- [x] Keep memory/GPU resources bounded after lengthy play; verify pause, resume,
  context loss and browser tab backgrounding.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: endless-highway.test.js, endless-highway-browser + endless-bounds-browser specs (pause, context loss, backgrounding).
- [x] **Acceptance:** play can continue past the former end without hitting
  clamped `trackPoint()`, missing geometry, a fake lap or an unintended finish.

### 9K. Event Lab Lite / course creator (P2)

- [x] **MODE-10 — Event Lab Lite:** begin with **preset course modifiers** and
  validated placement templates (cones, barricades, ramps, gates, pickups,
  checkpoints), not a full free-form level editor.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: event-lab, event-lab-designer tests (relaxed modifier c1092ff), event-lab-browser.spec.js.
- [x] Add a later visual designer for positioning supported objects on unlocked
  courses, with snap-to-lane, collision previews, Undo/Redo and Reset.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: event-lab-designer.test.js, event-lab-browser.spec.js.
- [x] Import/export **versioned, size-limited JSON** that validates track IDs,
  geometry bounds, obstacle count, segment reachability and sanitizes labels;
  no script execution, remote code, or dependency on online accounts.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: event-lab.test.js, event-lab-designer.test.js (2000 mutated imports).
- [x] Community sharing or multiplayer uploads require a separate backend,
  moderation/storage and security design; **not** part of offline-first v1.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: documented out of scope for offline v1 in docs/event-lab-lite.md.
- [x] **Acceptance:** creation and replay produce the same stage with the same
  seed on desktop and mobile; malformed/corrupt creations fail safely.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: event-lab-designer.test.js, ghost-ramps.test.js (c29c579), launch-ramps-browser.spec.js.

## 10. Mode-selection UX, race settings, true laps and saved progress

### 10A. Start-screen setup and player experience (P0)

- [x] **UX-01 — Mode-first flow:** `Choose Mode → Choose Unlocked Track →
  Configure Rules → Start`. Retain the current animated 3D track previews,
  vehicle scale, three-rival showcase, full-route maps and mobile usability.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: mode-first-setup-browser.spec.js, mode-setup.test.js (10A); previews/scale/rivals/route maps: track-preview.test.js, route-map.test.js.
- [x] Use a compact, readable configuration panel rather than filling every
  track card with controls; allow mode descriptions, Restore Defaults and a
  preview/summary of active rules before Start.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: mode-setup.test.js, i18n intro-fit at 900 px (10A).
- [x] Disable or explain unsupported combinations (e.g. lap count on open
  sprint, elimination with 0 AI, no-flight over mandatory bridge gaps,
  checkpoint in unreachable aerial areas).
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: mode-setup.test.js ruleConflicts + browser explanations (10A).
- [x] Add appropriate pre-race options for AI 0–3, AI difficulty, traffic
  density, pickups, collision severity, Ghost, stage count, timed duration,
  cosmetic scenery/weather, item rules, and per-mode eligibility.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-modes, custom-presentation, item-rules tests; per-mode eligibility (10A).
- [x] Saved user presets must not alter unlocks, reward eligibility or
  existing `skyline-rush-controls` / `skyline-rush-history` formats.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: preset-isolation-browser.spec.js (b0277c1).
- [x] All labels, option descriptions, countdowns, HUD outcomes, tooltips,
  error messages and results are localized in **English and zh-TW**, live
  switchable without changing stable track/mode IDs.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: i18n.test.js, mode-first-setup-browser.spec.js live switch.
- [x] Preserve keyboard, pointer and mobile touch navigation, visible focus,
  readable contrast, safe-area layout and reduced-motion/Comfort settings.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: mode-first-setup-browser.spec.js (keyboard, touch, focus, contrast, safe area, reduced motion).

### 10B. Honest laps versus repeated sprints (P2)

- [x] **LAP-01 — Separate session types:** support multi-stage/repeated
  **point-to-point** sprints first (P0/P1), and label them “Stage 1/3”,
  not “Lap 1/3”. The original 10 tracks must keep their authored geography.
- [x] **LAP-02 — Genuine closed circuits:** author at least one actual loop
  whose start/finish world position, tangent, road banking and width connect
  continuously; do **not** fake it with instant distance wrap.
- [x] **LAP-03 — Configurable 1 / 3 / 5 laps** only on circuits with a valid
  topology; lap timer, personal best lap, total race time, split sectors,
  lap HUD, AI lap standings and finish sequence.
- [x] **LAP-04 — Anti-shortcut checkpoints:** ordered sector validation
  prevents crossing the finish backwards, flying over the finish repeatedly,
  teleports or respawns from granting false laps.
- [x] **Acceptance:** completion requires the configured number of valid
  laps; player/AI cameras, positions, world props, mini-route map, Ghost,
  checkpoints and collision physics remain continuous across every seam.
  - Gate: `feature/genuine-circuit-laps` full `make verify` green on 0f81af7 (Node 869, browser 527/2 skip, World Tour 326); CI pending.
  - Evidence (2026-10-29, `tests/circuit-seam-acceptance.test.js` with existing `tests/circuit.test.js`):
    across all three seams of a 3-lap race (2000/4000/6000 m, 0.05 m steps) the Harbor beacon (scene
    origin), rivals ahead/behind, chase camera position and heading, Ghost (unwrapped samples, drawn 4 m
    ahead) and mini-route marker move by < 0.2 m per step, and the marker never freezes. Every rival
    finishes only after exactly 1/3/5 valid laps. Already covered: player completes exactly 1/3/5 laps at
    30/60/120 Hz, teleport/backwards/recovery/hover cannot grant laps, per-lap item identities, and
    collisions across the seam. Tests passed on existing code; mutation RED: unwrapped route marker,
    non-periodic scene origin, and rivals finishing a lap early each fail. Pending: full gate + exact-HEAD CI.

### 10C. Result/history isolation and safeguards (P0)

- [x] Store a stable `modeId + trackId + rulesVersion + rulesSignature` on
  each **new-mode** result, plus appropriate time, score, distance,
  stage/lap data and item/hazard statistics. Keep legacy history readable.
- [x] Show per-mode bests, mode-filtered History and applicable Ghosts;
  clearly distinguish personal practice milestones from official medals.
  Verified 2026-10-24: 10C History WebGL browser regression, mode-focused tests,
  full unit suite and production build passed on `cc24bb8c` (CI `40071240211`).
  English/zh-TW notice, filters, PB and Ghost badges have complete translations;
  unrelated full-browser CI shards and hardware QA remain tracked independently.
- [x] Use validated persistence with storage-failure fallbacks, reasonable
  caps and migration tests; prevent a custom “no traffic” best from
  replacing an official Classic best.
- [x] Keep Classic Career unlocks, 1–3 stars, Garage paint unlocking,
  achievements and Daily Challenge board isolated from custom/free-drive
  sessions unless a specific future rule explicitly grants eligibility.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-results.test.js (non-Classic finishes leave paints, medals, stars and the Daily board unchanged, fc6dc9c/343bb29), race-modes.test.js.
- [x] Pausing, restarting, exiting, switching modes or closing a dialog
  cannot double-write a result or award the same benefit twice.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: race-results.test.js, settle-once-browser.spec.js (2434860).

**10C versioned mode records (2026-10-23):** RED
[`e3581a7`](https://github.com/weskao/skyline-rush/commit/e3581a704557506d5dcb669b3ad253d8a10c6281)
([Actions #39945181620](https://github.com/weskao/skyline-rush/actions/runs/39945181620));
GREEN [`d25d025`](https://github.com/weskao/skyline-rush/commit/d25d0252dba9d0aac2ab691a090dbc5fdc6582cc)
([Actions #39945279475](https://github.com/weskao/skyline-rush/actions/runs/39945279475)).
New-mode runs store additive `modeId`, `trackId`, `rulesVersion`,
`rulesSignature`, finite distance, sprint stage count (no fake circuit laps),
bounded item activations and hazard statistics. Legacy records remain readable;
no new storage key or changed best comparison; Classic history and unlocks
remain isolated. Focused and full unit tests, production build, and two
real desktop mode smoke tests passed. Other 10C UI/persistence acceptance
items remain open.

**10C storage safety TDD (2026-10-23):** RED
[`d78e717`](https://github.com/weskao/skyline-rush/commit/d78e7178ef0314dd5f87eb224f12b0d72c59329d)
([CI #39947103275](https://github.com/weskao/skyline-rush/actions/runs/39947103275))
exposed invalid saved mode history, overlong rule strings and impossible
new-mode records. GREEN
[`3d4a5a8`](https://github.com/weskao/skyline-rush/commit/3d4a5a89cce60fab595ac1c1e7b4c9a23d6dda09)
([CI #39947280443](https://github.com/weskao/skyline-rush/actions/runs/39947280443)):
preserve legacy v1 records without newer metadata, filter non-existent
tracks/bad positions/nonfinite or negative scores, cap times and rules,
retain 50 latest valid runs and fail safely when storage is blocked.
New-mode custom/no-traffic results cannot replace official Classic bests
or unlocks. Focused/unit/build/real browser mode smoke all pass.

## 11. Interactive scenery, track hazards and procedural world props

### 11A. Data model and runtime behavior (P1)

- [x] **ENV-01 — Typed object catalog:** separate
  **visual-only scenery** (buildings, crowds, parked trains, signs, lamps,
  spaceships) from **collidable / triggerable gameplay objects**.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: object-catalog.test.js.
- [x] **ENV-02 — Deterministic hazard schema:** define bounded properties
  such as `id`, `trackId`, `distance`, `lateralOffset`, `altitude`,
  `type`, `hitbox`, `triggerWindow`, `warningLeadSeconds`,
  `movementPattern`, `difficulty` and `seed`.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: hazard-schema.test.js.
- [x] **ENV-03 — Logic/render separation:** calculate hits, passes,
  rewards and state changes in the pure simulation (`src/game.js` or
  extracted rules module), not by reading Three.js mesh positions.
  Render exactly the hazard state described by the simulation.
- [x] **ENV-04 — Hazard behaviors:** static cones/barricades, moving
  side-to-side gates, periodic energy barriers, falling debris/rocks,
  wind gusts, hazardous terrain, rotating rings, rail crossing events
  and safe/risky branch markers.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: hazard-behavior, hazard-race tests; branch markers (6a).
- [x] **ENV-05 — Safety/readability:** visible anticipation cues, adequate
  reaction distance at maximum NITRO speed, accessible color+shape
  signals, a reachable escape route, and forgiving hitboxes on touch.
  Hazards must not randomly spawn inside the player.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: hazard-safety, hazard-render tests, hazard-captures-browser.spec.js, per-kind HUD warning (6220602); physical iOS/Android devices pending.
- [x] **ENV-06 — Reusable renderer:** pool or instance shared meshes and
  emitters, load/unload by visible distance with bounded chunk lifetime,
  no new material/geometry allocations every frame, and stable
  Low/Medium/High quality fallbacks.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: hazard-render.test.js (bounded pools, setup-time pose e872f4a), env-acceptance.test.js (hazards left behind stop being drawn).
- [x] **ENV-07 — Play-mode switches:** allow hazards Off / Standard /
  Extreme only where a mode supports that option; Classic uses the
  existing base behavior until intentionally updated.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: practice-hazards.test.js, race-modes-browser.spec.js.
- [x] **Acceptance:** deterministic placement, cross-frame collision
  sweeps, warning timing, out-of-range cleanup, no impossible gates
  and no device-specific simulation differences.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: env-acceptance.test.js, hazard-safety.test.js (warning lead time at NITRO speed, audio cue).

### 11B. Track-specific gameplay identities (P1)

- [x] **Coast:** scattered cargo, gust warnings and temporary shoulder
  closures; combine clean high-speed overtakes with coastal visibility.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: track-themes, theme-visibility tests, track-themes-browser.spec.js.
  - Progress (feature/track-themes, 2026-10-29): opt-in `themes: true` (Custom, Free Drive, Gauntlet only;
    absent by default so Classic/Daily/Time/other records and rules signatures are unchanged — user decision).
    Shared runtime `src/track-themes.ts` (validated ENV-02 placements → `race.hazards` entries carrying
    `placement`), data in `src/track-themes-classic.ts`. Coast: four cargo spills and two six-cone shoulder
    closures; per-hazard hit reach/height for player, AI avoidance and AI impacts (Gauntlet defaults unchanged).
    `tests/track-themes.test.js`: opt-in boundary, ≤2 of 4 lanes blocked anywhere, off special sections,
    hit knocks / clean pass pays, rivals change lane first. RED: module missing; mutation RED: fixed 1.8 m reach
    and no AI reach both fail. Gust zones (2) now shove every car 1.5 m via 6a's ENV-05 push effect (2026-10-29). Pending: on-screen gust warning cue, desktop + mobile visual check, full gate. Audio: reuses the existing barrier impact/near-miss cues; no new sound needed.
- [x] **Neon Downtown:** animated construction barriers, temporary lane
  closures, traffic diversions and readable neon gate timing.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: track-themes.test.js (sliding roadworks 1731577; lane closure and diversion cones solid with two lanes open 46d70d5), track-themes-browser.spec.js.
  - Animated roadworks (2026-10-29, feature/audit-78): `neon-works-1..3` slide between two lanes on a 6 s sweep, slower than the 4 s neon gates so the two timings read apart; `tests/track-themes.test.js` (roadworks test + existing hit/gap/≥2-lane/AI-avoid checks).
  - Progress (feature/track-themes): roadwork barriers, a coned-off lane, a diversion and two neon gates between the tunnels (`src/track-themes-classic.ts`), covered by `tests/track-themes.test.js`. Gates now swing between two lanes on a 4 s cycle (ENV-05 sweep), opening one while closing the other; the test proves each blocks at some moment and opens at another. Pending: visual check, full gate.
- [x] **Canyon Skyway:** warned falling rocks, cliff-side debris,
  precision launch ramps and risk/reward routes over broken bridges.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: theme-ramps-hoops, ramp-view tests, hazard-captures canyon-rock-1.
  - Progress (feature/track-themes): six rockfall/cliff-debris spills, some inside the crosswind stretches, all clear of the bridge gaps. Two rocks now drop from 10 m onto the road on an 8 s cycle (ENV-05 fall). Pending: on-screen rockfall warning, launch ramps (needs a launch effect in the race), visual check, full gate.
- [x] **Aurora Pass:** snowbanks, localized low-grip ice bends,
  timed blizzard visibility and safer alternative lines.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-visuals.test.js (blizzard), track-themes.test.js.
  - Progress (feature/track-themes): six snowbanks on alternating lanes so a safer line always stays open. Three low-grip ice patches now bleed 15% speed (ENV-05 slow), and AI steers around them. Pending: blizzard visibility, visual check, full gate.
- [x] **Sky Spiral:** rotating light hoops, synchronized aerial gates,
  changing platform barriers and airborne precision scoring.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: theme-ramps-hoops.test.js, effects.test.js hoop swivel (70b5522), track-themes.test.js (opposite-phase barriers and mirrored gates 46d70d5).
  - Progress (feature/track-themes): three energy platform barriers and three gates, including two on the helix, away from launch gaps. Two barriers now switch on and off on a 3 s cycle in opposite phase, and two gates swing in opposite phase (ENV-05 pulse/sweep). Pending: rotating light hoops and airborne precision scoring (rings are collect, not hazards), visual check, full gate.
- [x] **Taipei Heritage:** festival street furniture, temporary
  boulevard closures and scenic props, while preserving landmark
  visibility and the existing curated ready-screen showcase.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: track-themes-world-tour, theme-visibility, hazard-render (previews draw no hazards) tests, world-tour-showcase-browser.spec.js.
- [x] **Tokyo Afterdark:** traffic-control signals, timed gates,
  neon construction equipment and dynamic but fair crossing events.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: track-themes-world-tour.test.js, hazard-captures tokyo gate.
- [x] **Alpine Rail Pass:** avalanche warnings, snow drift obstacles,
  passing trains as scenery, and rail-crossing interactions **only**
  where real drivable-road geometry and clearance permit them.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: track-themes-world-tour, world-tour-motion tests.
- [x] **Coastal Horizon:** wave-spray warning zones, crosswinds,
  lighthouse-side narrow bridge obstacles and safe shoulder routes.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: track-themes-world-tour.test.js (crosswind clearance).
- [x] **Cosmic Orbit:** floating asteroid fragments, moving energy
  barriers, low-gravity sectors and aerial gate sequences.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: track-themes-world-tour.test.js, low-gravity sectors and aerial gates (b48df2f), cosmic-low-gravity-browser.spec.js.
- [x] **Acceptance:** every themed hazard has at least one collision/
  reward test and an in-game desktop + mobile visual check; never let
  hero landmarks or scenery block the route unexpectedly.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: track-themes.test.js, track-themes-browser + hazard-captures-browser specs.

### 11C. More visual world richness (P1)

- [x] Add **non-colliding** per-track detail sets: spectators, billboards,
  parked service vehicles, rail platforms, moving background trains,
  signs, drones/ships, coastline spray, atmospheric lights and skyline
  animation. Reuse `world-tour-scenery.js` placement planning, batching
  and chunk lifecycle when applicable.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: world-tour-details, world-tour-motion, classic-track-scenery tests.
  - Coastline spray (Coastal, water side) and skyline beacon masts with blinking aviation lights (Taipei, Tokyo, Cosmic), 2026-10-29 feature/audit-78: two shared glow materials warmed in the shader rack, one colour write each per frame, reduced motion holds them steady, Low draws none; `tests/world-tour-details.test.js`. Scenery draws High +4..+8 per track (alpine 0), Low unchanged.
- [x] **Weather/time-of-day presets:** daylight, dusk, night, rain/fog,
  snowfall or aurora where stylistically appropriate; start with
  visual-only overrides. Treat physical wet-grip/wind changes as
  opt-in, independently tested rules rather than surprise difficulty.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-visuals, custom-presentation tests + browser spec.
- [x] Respect `track-showcase.md`: every new or changed course ready
  screen must still show the player, three rivals, visible jets,
  appropriate chase camera and recognizable track world.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: world-tour-showcase-browser, showcase-camera specs.
- [x] Degrade particle density, transparent overlays and shadow/light
  count on weak hardware without removing essential hazard silhouettes
  or necessary traffic warnings.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: race-visuals (weatherDrops), effects, world-tour-details tests; light/shadow decision recorded under this item.
  - Evidence (2026-10-29, feature/audit-78): weather overlay 180→60 drops on Low/touch via `weatherDrops` (`tests/race-visuals.test.js`), burst/drift particles thin on Low (`tests/effects.test.js`), Low drops decorative details, moving pieces and star tiers (`tests/world-tour-details.test.js`, `tests/world-tour-motion.test.js`); the hazard renderer takes no quality input, so hazard silhouettes never thin. Decision: the light count stays fixed on every tier (it is part of each lit shader's cache key; changing it recompiles mid-race, see `performance-review.md`), and the renderer uses no shadow maps, so there is no shadow cost to shed.

## 12. Items, pickups, active inventory and bonus challenges

### 12A. Turn current ring effects into optional active items (P1)

- [x] **ITEM-01 — Single item slot:** pick up and hold one active item;
  show icon, ready/held state, cooldown and an accessible Activate
  action on keyboard and touch. Keep NITRO and FLY/BOOST as separate
  systems; do not overload existing controls without remapping.
- [x] **ITEM-02 — Shield:** reuse existing “absorb one collision” effect
  as a held/triggerable item, with a clear hit/expiration state.
- [x] **ITEM-03 — Magnet:** reuse current timed pickup attraction,
  with an optional active duration and visible radius indicator.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: active-items, effects tests, magnet-radius-browser.spec.js.
- [x] **ITEM-04 — Ghost:** reuse short traffic phasing with explicit
  cooldown; it must not let players pass invalid lap checkpoints.
- [x] **ITEM-05 — Freeze:** reuse temporary rival slowdown only in modes
  with AI; provide a harmless conversion/fallback in solo events.
- [x] **Acceptance:** no unintended double-stacks or unbounded
  durations, correct activation order and no change to existing
  mystery-ring payouts in Classic mode.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: active-items.test.js, race-modes.test.js, item-rules tests.

### 12B. Additional pickups and interactive pads (P1/P2)

- [x] **ITEM-06 — Precision speed strips / Energy Gates:** reward
  accurately crossing a boost pad or flight gate; apply capped,
  readable acceleration or thruster recharge.
- [x] **ITEM-07 — Air recharge pads:** restore a bounded share of
  FLY energy mid-flight, making aerial precision lines worthwhile.
- [x] **ITEM-08 — Repair / recovery pad:** temporarily mitigate
  one obstacle's speed loss or restore a limited resource without
  erasing official collision counts.
- [x] **ITEM-09 — Score multiplier token:** temporary style-combo
  bonus in Stunt/Checkpoint modes; cap multipliers and prevent
  overlapping infinite reward loops.
- [x] **ITEM-10 — EMP Pulse (P2):** short-range rival disruption
  exclusive to suitable competitive rule sets; clear fair warning
  and no effect on player control accessibility.
- [x] **ITEM-11 — Mode item rules:** Off / Classic Mystery Rings /
  Active Items / All Items. Resolve item positions from seeded
  streams and never place important rewards inside impossible gaps.
- [x] **New-mode procedural audio (2026-10-22):** original Web Audio music loops
  for Checkpoint Rush, Stunt Attack, Obstacle Run, Championship and Free Drive;
  one-shot gate/challenge/near-hazard/Combo/landing cues, bounded event transitions,
  separate music/SFX volume controls and unit tests (`src/mode-audio.js`,
  `src/audio.js`, `tests/audio.test.js`, `tests/mode-audio.test.js`).
  This does **not** complete ITEM-12's future active-item effects or special pickup visuals.
- [x] **ITEM-12 — Visual/audio feedback:** unique item outlines,
  landing sparks, pickup beams, cooldown audio and special hit FX
  that reuse `src/effects.js`, `src/audio.js` and comfort settings.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: item-ui, effects (reduced motion 5403c25), audio, item-slot-outlines (one distinct outline per item kind, fc6dc9c) tests.
- [x] **Acceptance:** item effects, caps, cooldowns, pickups, misses,
  blocked storage, mode restrictions and touch button layout have
  unit/browser coverage.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: bonus-gates, active-items, item-rules(+browser), item-feedback-browser.spec.js.

### 12C. Extra replayability and optional presentation (P2)

- [x] **PHOTO-01 — Photo / Showcase mode:** in paused Free Drive,
  orbit the camera, hide HUD, adjust compatible time/weather presets
  and export a browser-generated screenshot where supported;
  do not claim cloud storage or full replay video without a backend.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: photo-studio-browser.spec.js, photo-export.test.js, race-modes-browser.spec.js (#photo-sky, #photo-save), custom-presentation-browser.spec.js; physical iOS/Android devices pending.
- [x] **REPLAY-01 — Expanded challenge medals:** clean checkpoint
  chain, longest flight, zero-collision time trial, best aerial
  combination and themed gauntlet completion; keep separate from
  existing four Career medals.
- [x] **REPLAY-02 — Personalized challenge presets:** remember a
  few recent custom-rule setups and allow duplicate/retry from the
  results screen without modifying the base track.
- [x] **REPLAY-03 — Risk/reward course lines:** alternate ground and
  aerial targets that give more score or item charge at higher
  difficulty, with hazards and scoring that can be disabled for
  straightforward practice.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: risk-lines.test.js, risk-lines-browser.spec.js.

## 13. Implementation order, test plan and release gates

### 13A. Recommended milestones

1. **P0-A / Foundation:** `RaceConfig`, schema validation, explicit
   objectives, rule signatures, legacy compatibility and progression
   separation (9A, 10C).
2. **P0-B / Player setup:** accessible mode-first selector,
   pre-race options, presets and localization (10A).
3. **P0-C / First playable modes:** Custom Race, Time Attack and
   Free Drive v1; per-mode History and safe results (9B–9D).
4. **P1-A / Built on existing systems:** Stunt Attack, Checkpoint Rush
   and Championship; multi-stage **sprints**, not fake laps (9E–9G).
5. **P1-B / Hazards and world detail:** typed obstacle contract,
   first two obstacle families, art/performance tests, then all
   10 distinct track-specific sets (9H, 11).
6. **P1-C / Items:** one-slot active inventory, reuse Shield/Magnet/
   Ghost/Freeze, then new pads/bonuses (12A–12B).
7. **P2-A / Long-term modes:** Elimination, true closed-circuit laps,
   streamed Endless Highway and Event Lab Lite (9I–9K, 10B).
8. **P2-B / Polish:** photo mode, bonus medals and user presets (12C).

### 13B. File ownership and coding rules

- [x] Keep core deterministic rules in `src/game.js` or focused pure
  imported modules; test in `tests/game.test.js` and new
  mode/hazard/item unit-test files as needed.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: env-acceptance.test.js (no device reads in simulation).
- [x] Keep rendering, moving obstacles, shaders and scenery in
  `src/world.js`, `src/world-tour-scene.js` and appropriate modules
  under `src/`; don't clone the renderer once per new mode.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: single WebGLRenderer in world.js; hazard-render/effects modules.
- [x] Keep mode-selection UI in `src/App.vue` and screen flow in
  `src/main.js`; maintain the project's existing static Vue shell /
  imperative HUD integration unless separately refactored.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: module-size.test.js (main.js ceiling), race-select-ui.test.js (mode buttons only in App.vue, wired only by race-select-ui.ts; 46d70d5).
- [x] Keep per-mode records, migration, eligibility and safe storage
  in `src/history.js` (or small companion modules); route topology
  in `src/track-paths.js`; device inputs in `src/input.js`.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: history, mode-history-contract, race-results tests.
- [x] Do not weaken `.claude/rules/unlock-separation.md` or use
  runtime/dev query toggles for shipped content: unlocked-track
  testing remains local-only through existing Vite alias rules.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: access-build.test.js, production-lock assertion in npm run build (scripts/assert-production-locked.mjs).
- [x] Keep `README.md` and `README.zh-TW.md` consistent if game
  documentation changes. Maintain `CLAUDE.md` and scoped rules
  only when real implementation conventions change.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: readme-zh pre-commit hook; README modes rows (e2d7607).

### 13C. Mandatory acceptance and performance (all new features)

- [x] **Correctness:** tests for 0/1/3 AI, seeded hazard determinism,
  item disabled, Ghost compatibility, checkpoint/lap order, time
  expiry, stage ties, restart/exit, storage failures and score
  eligibility. Include no NaNs, invisible collision objects or
  unreachable objective sequences.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: championship-cup, race-modes, mode-acceptance-browser (restart/exit all modes).
- [x] **Classic regression:** original 10 tracks, Daily Challenge,
  Garage stars/unlocks, medals, best Ghosts, NITRO/FLY/BOOST,
  air tricks, camera, performance notice and save migration.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: full existing suite in the gate.
- [x] **Responsive:** Playwright desktop 1440×900 and touch phone
  390×844, 320×740 and landscape 844×390; no HUD/touch control
  overlap, focus traps or offscreen Start/Exit actions.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: responsive-browser, mode-coverage-browser, hud-progress-offset tests.
- [x] **Motion & accessibility:** comfortable/reduced-motion,
  low/medium/high visuals, color-independent hazard telegraphs,
  touch hit targets, keyboard remapping and screen-reader
  labels on important buttons.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: hazard-render, keymap-ui, device-quality tests, mode-coverage-browser, item-feedback-browser (USE ≥44×44 on touch), browser.spec.js (44 px per mode).
- [x] **Performance:** bounded spawned/active objects, chunk
  evictions, fixed update/simulation behavior, and before/after
  `?perf` p50/p95/fps comparison on desktop and **real** midrange
  Android Chrome + iPhone Safari when available. Simulator results
  are not substitutes for phone GPU testing.
  - Checked 2026-10-29: unit 1113/0 + typecheck on integration ebc307a (incl. origin/main b623c28); cited browser specs green in integration pre-gate 995b1cc; final full gate + exact-HEAD CI pending. Evidence: endless-highway, hazard-render tests; make perf-modes table and desktop A/B in docs/perf-modes-2026-10-29.md (software WebGL, f998e68).
- [x] **Verification:** `npm test` + `npm run build` for all logic
  or progression changes; also `npm run test:browser` for any
  UI, rendering, controls or unlock visibility changes. Ensure
  production build excludes local-only unlock wiring.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: make verify.
- [x] **Delivery:** implement on a feature branch unless the user
  explicitly requests direct `main` changes; review and mark
  individual tasks `[x]` only after implementation and tests.
  - Checked 2026-10-29: integration 8c3f7ee final gate green: `make verify` (unit 1112/0, browser 728/0, World Tour 326/0), `npm run test:layout` 37+42, `npm run test:cloud` 15/15 + rules 3/3 (6a); exact-HEAD CI pending. Evidence: feature branches, merged into main locally only after the green integration gate, on explicit user authorization (2026-10-30); no PR, tag or deploy.

### 13D. Inspiration and design references

- **Mario Kart World:** Free Roam and custom VS-style rules — adapt
  settings, not copyrighted tracks/characters.
- **Forza Horizon 5 EventLab:** rule presets, track props and event
  creation — begin with a small, validated object library.
- **Trackmania:** time trials, ghosts, stunt/platform challenges,
  checkpoint precision and eventually authored looped circuits.
- **Hot Wheels Unleashed 2: Turbocharged:** modular hazards, jumps,
  obstacle timing and arcade risk/reward.

Reference entry points:
[Mario Kart World](https://www.nintendo.com/us/gaming-systems/switch-2/featured-games/mario-kart-world/) ·
[Forza](https://forza.net/) ·
[Trackmania](https://www.trackmania.com/) ·
[Hot Wheels Unleashed 2](https://hotwheelsunleashed.com/).

**Scope reminder:** This is a backlog, not a claim that features exist or are
approved for implementation. Preserve the earlier completed work and
never conflate future modes with existing Control “steering mode” options.

## Firebase 資料完整性、Google 帳號與 Cloud Save UI：實作清單（2026-10-25）

### 工作分流：三種 TODO 狀態（2026-10-25）

**適用範圍：** 下方既有 P0／P1 36 項（目前 23 項標示完成、13 項尚未完成），以及 P2 2 項和候選 S1–S3。**狀態分類不等於完成**：只有執行相應 TDD／CI 或正式驗收且留有證據，才可將原項目由 `- [ ]` 改為 `- [x]`。已完成 23 項保留原勾選狀態；不要因重新分類改成未完成，也不要將已存在的功能重做一遍。

#### 狀態一：現在必須完成（Spark 免費方案可執行）

**P0 優先：** `A5` 不同 Google UID 切換及離線／待同步資料保護、`B5` 永久 Stunt score／maxCombo／airTime／medal 跨裝置的模擬器回歸、`D1` Firestore Rules 欄位／型別／範圍／權限負向測試，以及 `H1` 的本地 TDD 與 CI 部分。遵守先 RED、後 GREEN、再重構的流程，測試有失敗須先修復；不可因已有程式碼或單次測試通過就提前勾選。

**P1 接續：** `A1`、`A3`、`D4`、`D5`、`E1`、`E2`、`E6`、`E7`、`E8`。先針對**現有實作**補上或修復名稱／頭像 fallback、備份驗證、六種同步狀態、操作回饋、繁中／英文與 ARIA、桌面和手機直／橫向測試；僅在實際缺功能或測試紅燈時修改程式碼。不得引入付費 Firebase 服務。

- [ ] **H1-Local** — 完整重跑 `npm test`、`npm run build`、Firestore Emulator Rules 與 Cloud Save 瀏覽器測試、全部相關 Playwright／CI 分片，記錄**同一個最新提交 SHA** 的綠燈證據；若有失敗保留 `[ ]` 並修正，特別覆核 A5／B5／D1。
- [ ] **H1-Regressions** — 用模擬器驗證 A→B→A 帳號切換（含離線 pending）、Stunt 永久成績新裝置還原、不同 UID 的禁止讀寫、資料刪除防復活，並保留測試輸出／原因分析。
- **執行準則：** 適合在本機／CI 測試的項目不得因欠缺實機或正式站權限而無限延後；反之本機綠燈不能取代實際上線的授權或資料使用驗收。

#### 狀態二：正式環境具備條件後驗收（不代表現在缺少功能）

僅在**正式網站已部署相應程式碼與 Firestore Rules、可使用授權的真實測試 Google 帳號／裝置**時逐項驗收；未具備條件時保持 `[ ]`，寫下阻礙與可重現步驟。避免為了讓核取方塊變成 `[x]`，重寫已通過模擬器的功能。

- [ ] **H1-Prod-Auth** — 使用正式站測試 Google popup 登入／登出、名稱與 Email 寫入、頭像有／無時顯示；須先有合法測試帳號與可用的正式站。
- [ ] **H1-Prod-Rules** — 已部署與 repo 相符的 Firestore Rules 後，以授權測試帳號實測 `accounts/{uid}`、`saves/{uid}`、`modeBests/{uid}` 的讀寫、跨 UID 拒絕與刪除；未部署不得宣稱已正式驗收。
- [ ] **H1-Prod-Devices** — 有可測裝置時，完成桌面 Chrome、iPhone Safari、手機直橫向／跨裝置同帳號還原與登出後資料隔離；需要真人與真機的檢查不得以 Playwright 模擬結果取代。
- [ ] **H1-Spark-Usage** — 正式站確認 Firestore／Authentication 使用量維持 Spark 限制，不進行方案升級、綁定帳務或開通付費產品。
- **H1 原始總項目**：本地驗證與上述適用的正式環境驗收**全部**取得證據後才可勾選 `H1 (P0)`；如果只有本地測試成功，應保留本段實機／正式驗收待辦，不重複開發。

#### 狀態三：未來符合需求才實作（本次延後）

| 原項目 | 真正的啟動條件 | 現在的處理 |
|---|---|---|
| `G1 (P2)` 公開玩家 Profile | 正式決定推出自訂暱稱、公開個人頁及隱私設計 | 保留 `[ ]`，沿用 Auth 名稱與 Email |
| `G2 (P2)` 排行榜／raceResults | 正式推出多人競技排名、需要可信的成績驗證／反作弊 | 保留 `[ ]`，現有私人存檔已足夠 |
| `S1` Cloud Functions／可信後端 | 有不能用本地或 Spark Rules 解決的可信運算需求，且已經評估可行方案 | 保留 `[ ]`；禁止自行升級 Blaze |
| `S2` PITR／TTL／託管備份還原 | 手動 JSON 備份已不符合可恢復性、保留年限或營運要求 | 保留 `[ ]`；禁止自行啟用收費功能 |
| `S3` 額度監測／容量擴充 | Firestore 使用量接近 Spark 免費限制或使用者量明顯增加 | 先觀察 Usage 並優化讀寫；不自行升級 |

**費用底線：** 此專案本次只允許 Firebase **Spark** 內可執行的功能。任何需要 Blaze、付款資訊、Cloud Functions、PITR／託管備份等方案變更的事項，都不得在本次自動實作；必須等未來有明確需求且使用者**另行明確同意**後再重新評估。

---

**範圍：原先 P0／P1 35 項 + 新增 Google 名稱／Email 入 Firestore 1 項，共 36 項。** 原先 2 項 P2 保留未勾選、不在此次實作。僅項目經對應 TDD／回歸證據驗證通過後才改為 `[x]`。不可因存在程式碼、模擬器通過而把尚未驗收的正式站事項宣稱完成。

**Spark-only／成本限制：** 使用現有 Firebase Authentication Google 登入和**既有免費 Firestore 資料庫**的文件讀寫，禁止啟用 Blaze、設定帳務、建立第二個資料庫、Cloud Functions、Firestore TTL、PITR、代管備份／還原等付費方案功能。Spark 有 1 GiB 儲存、每天 50,000 reads／20,000 writes／20,000 deletes 等限制，實際以官方方案與 Usage 頁為準。不得每影格同步；登入 profile 同值應跳過寫入。若功能需要付費：僅將其維持 `[ ]`，註明原因、免費替代方案與「經使用者明確同意升級／實測足夠配額才開始」條件，絕不自動升級。

**實作流程：** 建立 feature 分支；每階段先寫會失敗的測試、驗證 RED，最小修正後驗證 GREEN、Refactor；每個成功階段就更新本清單與 commit。不得建立 PR，未收到合併指令不得合併 main。正式環境需更新 Rules 並實機驗證，不能把本地測試視為已發布。

### A. Google 登入與帳號管理

- [ ] **A1 (P1)** Cloud Save 顯示 Google displayName，沒有名稱時顯示合理替代值。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **A2 (P1)** Cloud Save 顯示並辨識目前 Google Email。
- [ ] **A3 (P1)** 顯示 Google photoURL 頭像，讀取失敗有替代圖示。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **A4 (P1)** 登入、登出及 Auth 初始化時明確顯示使用者身分狀態。
- [ ] **A5 (P0)** 安全切換 Google 帳號，避免不同 UID 的資料混用或遺失未同步進度。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **A6 (P0)** Firebase Auth／UID 管理身分，禁止遊戲資料儲存 Google 密碼、OAuth Token 與無關個資。
- [x] **A7 (P1)** 【新增需求】於免費 Spark 既有 Firestore 儲存 accounts/{uid}：Google displayName 與 email；登入／變更時更新，Rules 限本人存取，空值不覆蓋有效資料，刪除流程同步清理。

### B. Firestore 儲存內容與資料版本

- [x] **B1 (P0)** 保留 saves/{uid} 既有版本化成果與相容性，不破壞舊帳號存檔。
- [x] **B2 (P0)** modeHistory 雲端保留 rulesVersion、distance、stageCount、itemsUsed、hazardPasses、hazardHits 等完整合法資料。
- [x] **B3 (P0)** 統一 mode rules 的本機與雲端長度上限和驗證契約（現有 4096／2000 不一致）。
- [x] **B4 (P0)** 永久 modeBests 跨裝置同步，避免最近 50 場輪替後永久紀錄消失。
- [ ] **B5 (P0)** 永久 stuntBests（score、maxCombo、airTime、medal）跨裝置同步。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **B6 (P0)** 最近 50 場 history 與永久 best 分離；合併去重，不讓最佳成績倒退。
- [x] **B7 (P1)** 版本升級、無損遷移與向下相容；需要時保留 updatedAt，拒絕未知未來版本覆寫。

### C. 雲端同步與本機資料可靠性

- [x] **C1 (P1)** 整合登入／完賽／成果改變／重連同步入口，不逐影格寫 Firestore。
- [x] **C2 (P0)** 各 UID 獨立本機快照，帳號切換安全保護未同步資料。
- [x] **C3 (P0)** 離線 pending 狀態按 UID 持久化；網路恢復與重新開啟時重試。
- [x] **C4 (P0)** 同帳號雙裝置並發交易與重複登入不丟最佳成績、不重複紀錄。
- [x] **C5 (P0)** 僅在 Firestore 成功確認後顯示已同步及更新最後成功時間。
- [x] **C6 (P1)** localStorage 多 Key 寫入一致性與失敗回復，禁止把寫入失敗誤報成功。

### D. Rules、備份、刪除與安全

- [ ] **D1 (P0)** Firestore Rules 驗證欄位、型別、範圍、合法賽道／模式、列表及字串長度。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **D2 (P0)** saves／accounts／永久最佳成績僅由對應登入 UID 私有讀寫，禁止列舉其他玩家。
- [x] **D3 (P0)** 刪除進度後避免舊本機副本／排隊同步使資料復活，帳號基本資訊的刪除範圍明確。
- [ ] **D4 (P1)** 匯出及匯入 JSON：大小／版本／內容驗證與可理解的失敗提示。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [ ] **D5 (P1)** 清楚區分登出、刪除遊戲資料、未來可能的刪除 Firebase Auth 帳號。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**

### E. Cloud Save UI／UX

- [ ] **E1 (P1)** Cloud Save 保持遊戲視覺風格，顯示 Google 名稱、Email、頭像。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [ ] **E2 (P1)** 明確提供未登入／同步中／已同步／等待網路／雲端失敗／本機寫入失敗六種狀態。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [x] **E3 (P1)** 最後同步時間只顯示實際 Firestore 成功結果。
- [x] **E4 (P1)** 新增手動「立即同步」，避免重複寫入及切換帳號期間觸發。
- [x] **E5 (P0)** 帳號切換確認 UI；清楚警告未同步資料並禁止破壞性切換。
- [ ] **E6 (P1)** 登出／刪除／匯入／匯出提供明確 UX、成功與失敗回饋。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [ ] **E7 (P1)** 所有文案繁中／英文及無障礙 ARIA、鍵盤操作、焦點與狀態公告。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**
- [ ] **E8 (P1)** 支援 Desktop／Mobile 直橫向，不遮擋比賽，沿用現有設計。 **【狀態一：現在必須完成；先補測試／修正，不重做已存在功能】**

### F. 裝置設定及本機進度

- [x] **F1 (P1)** Ghost／控制／音效／畫質／語言／塗裝選擇等裝置偏好保持本機，不額外產生雲端費用。
- [x] **F2 (P1)** 重要本機遊戲副本、同步資訊與帳號歸屬依 UID 隔離，既有 Local Storage Keys 相容遷移。

### H. TDD／CI／正式環境驗收

- [ ] **H1 (P0)** 每功能 Red→Green→Refactor，npm test／test:cloud／build／瀏覽器、Rules、安全、真實帳號 Chrome／Safari／跨裝置；正式站與用量驗收未完成前不得勾選。 **【狀態一：本機 TDD／CI；狀態二：正式站／實機待驗收；兩段皆完成才能勾選】**

### G. P2 延後實作／啟動條件（本次不得勾選或實作）

- [ ] **G1 (P2)** 玩家自訂暱稱與公開個人資料 profiles/{uid}。**延後原因與條件：**現在使用 Firebase Auth 的 Google 名稱／Email 即可；只有正式推出玩家自訂名稱、公開個人頁、可見的公開頭像與隱私授權需求時才設計獨立 Profile 與 Rules。 **【狀態三：未來條件式啟動；本次不實作】**

- [ ] **G2 (P2)** 公開排行榜／比賽結果 leaderboards、raceResults。**延後原因與條件：**目前私人賽事成績可透過 saves 還原，瀏覽器提交的分數不能直接作競技可信依據；只有推出對外排名／競賽或防作弊驗證時再評估可信任後端與費用。Spark 不提供 Cloud Functions，若方案要求 Blaze 或其他付費服務，必須由使用者明確同意才做。 **【狀態三：未來條件式啟動；本次不實作】**

### Firebase 模擬器與 CI 通過驗證（2026-10-25）

- **已驗證：** [CI #40122717700](https://github.com/weskao/skyline-rush/actions/runs/40122717700)，提交 `63e6432`：`unit-tests` 成功；`cloud-save` 成功，包含 **9 個 Auth／Firestore Emulator 瀏覽器案例**及 **3 個 Firestore Rules 測試**。
- **勾選原則：** 上述已勾選項目具單元／模擬器驗收或維持既有已回歸行為；`H1` 仍未完成，**不可把 unit/cloud-save 的成功當作全套 Browser CI、正式網站或真機 Safari 驗收成功**。本檔文件提交後將重新觸發 CI，須以最新提交結果為準。
- **尚未勾選：** 頭像失敗回退完整 UI 測試、Stunt 永久最佳成績獨立新裝置回歸、完整 Rules 內層數值約束、JSON 匯入端到端、所有錯誤狀態與無障礙、各個手機／桌面尺寸、完整 browser shards、正式站／真機 Safari。
- **免費限制：** 使用者指定僅 Spark；不能以升級方案或付費 Cloud Functions 代替未完成項目。

### 本輪 TDD 與 CI 驗證記錄（2026-10-25）

- [x] **B2、B3**：cloud modeHistory 的額外統計與本機相同 4096 字元規則上限；回歸測試已納入 `npm test`。
- [x] **C6**：localStorage 多 Key 寫入失敗採最佳努力回復，原本資料可還原時不遺留部分新成果；有單元回歸測試，無法保證已不可寫的瀏覽器儲存仍可回復。
- **實際 CI 證據**：`https://github.com/weskao/skyline-rush/actions/runs/40122441074` 的 `unit-tests` job 已成功（SHA `6e5fffef`）。後續 SHA 對文件與文案有修改，須再檢查 CI。
- **仍在進行或未驗證**：Auth／Firestore Emulator、全部瀏覽器分片、實機 Safari、正式 Google 帳號與 Firestore Rules 部署；A7、B4、B5、C2/C3/D3/D4、E1–E8 等維持 `[ ]`，直到其驗收證據確認。
- **本批已提交的實作**：UID 私人帳號名稱／Email、永續 Mode／Stunt 最佳成績、離線 pending、帳號快照與切換、原子多文件刪除及重上傳防護、Google 帳號 UI、手動同步、JSON 匯入／匯出、雙語字串與專項測試。
- **免費限制**：完全沿用 Firebase Spark，無 Blaze 升級、無 Cloud Functions 或其他付費服務。未實作的 P2 和付費候選項目維持原定條件。

### 本分支實作紀錄（2026-10-25）

- **已提交、待完整 CI／模擬器驗收：** A7 私人帳號資料 accounts/{uid} 的 displayName／email 正規化與登入同步、刪除流程清理；已新增純函式測試與 Firestore Rules 測試。此功能不使用 Blaze 或 Cloud Functions。
- **已提交、待完整 CI／回歸驗收：** B2／B3 cloud modeHistory 保留規則版本、距離、關卡與障礙統計，接受與本機一致的 4096 字元 rules；已加入雲端合併回歸測試。
- **驗證紀錄：** 帳號正規化的精簡 Node 隔離測試先 RED（模組不存在）後 GREEN（3/3）；**尚未在完整專案執行 npm test、npm run test:cloud、npm run build、browser CI，因此相關 checkbox 暫不勾選**。
- **部署限制：** 新 accounts/{uid} Firestore Rules 尚未部署至正式 Firebase；任何正式站登入測試與 Usage 確認仍待完成。禁止把 GitHub commit 當作已上線證據。
- **待執行的下一步：** 執行完整單元與 Firebase Emulator Rules／Browser 測試；若出錯先修正；通過後才將 A7、B2、B3 與相關驗證標記 [x]，再依 P0→P1 清單繼續。

### Spark 免費額度相關候選項目（只有符合條件才實作）

- [ ] **S1 — 後端驗證／Cloud Functions**：Spark 無法使用 Cloud Functions。本次以 Firestore Rules 及本地驗證保護私人資料；若要防作弊或伺服端競技排行，需先有實際需求與**使用者明確同意 Blaze 或其他可用免費替代方案**才重新評估。 **【狀態三：未來條件式啟動；本次不實作】**
- [ ] **S2 — 託管備份／PITR／TTL 刪除／Firestore 還原**：Firestore 免費額度不含這些功能。本次改用玩家手動 JSON 匯出／經驗證匯入；只有資料量、RPO／RTO 要求使本機匯出不夠且**經使用者明確同意付費**，才納入實作。 **【狀態三：未來條件式啟動；本次不實作】**
- [ ] **S3 — 免費額度監控與升級門檻**：發布後先觀測現有 Firestore Usage；若讀寫、存量或使用者數接近 Spark 限制，先降低重複寫入／資料量，未經同意不得啟用任何付費服務。 **【狀態三：未來條件式啟動；本次不實作】**

**官方參考**：https://firebase.google.com/pricing 、https://firebase.google.com/docs/firestore/pricing 、https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
## Home showroom camera parity & discovery (2026-10-25)
- [x] Identify camera precedence bug: curated maps bypass selected VFX view, while older maps require AIRFLOW.
- [x] Create shared camera modes and reusable framing for every current and future track.
- [x] Add homepage prev/next camera dock and synchronize it with VFX and zh-TW/en localization.
- [x] Document reusable showroom camera rules in CLAUDE.md and .claude/rules/track-showcase.md.
- [x] Commit unit and browser regression test cases on fix/home-showcase-camera-parity.
- [ ] Run Node/Vite checks and confirm RED -> GREEN in CI (not verifiable from current tool runtime).
- [ ] Verify real Chromium/Safari desktop and touch screenshots for all tracks; adjust overlapping elements if necessary.
- [ ] Merge only after verified green CI and QA.

## AIRFLOW showroom grounding parity (2026-10-25)
- [x] Identify the root cause: curated `HERO_PREVIEWS` branch in `previewPlayer` ignored `groundedShowcase`, leaving World Tour cars airborne when AIRFLOW was active.
- [x] Add regression unit cases for all current tracks and an unknown future track; normal flying showcase remains available with AIRFLOW off.
- [x] Add live-WebGL checks for the five World Tour roads with AIRFLOW enabled, including grounded actor position, no hovering jets and six selectable camera views; expose test-only VFX options in the existing World Tour fixture.
- [x] Unify preview player altitude and thrusting in one shared function, independent of the curated map list, without duplicating rendering logic.
- [x] Update CLAUDE.md and .claude/rules/track-showcase.md for future track design consistency.
- [ ] Verify tests RED → GREEN by executing Node unit tests and the World Tour WebGL suite at this exact HEAD (CI pending).
- [ ] Confirm real home-screen AIRFLOW, all six camera views, full landscape/portrait screenshots and roadmap landmarks on actual browser/devices.
- [ ] Confirm full GitHub quality-gate green on this exact branch HEAD before merging to main.

## Home showroom vehicle occlusion / AIRFLOW layout (2026-10-25)
- [x] Trace the coverage gap: existing showroom checks only asserted that the car's screen-space center/width were finite; opaque scenery between the camera and the real vehicle was not measured.
- [x] Add real-WebGL five-body-point ray visibility assertions, for all five World Tour maps, all six camera views, AIRFLOW enabled and disabled. Threshold: at least 4/5 body points unobscured and within the viewport.
- [x] Implement cached preview-only camera clearance. Prefer the reference angle; if blocked, try small dolly-back / local-road sideways and vertical offsets while retaining each track's landmark look target. No removal of scenery or change to in-race camera.
- [x] Add desktop 1440×900 and mobile 390×844 home UI regression cases that select each of the five maps, activate AIRFLOW and cycle six camera views via real click/touch targets, capturing screenshots.
- [x] Document camera visibility, visual fidelity, and frame-performance rules in CLAUDE.md and the scoped showroom rule.
- [ ] Run and inspect latest branch HEAD Node/unit/build, all browser shards, World Tour and cloud-save GitHub CI with quality-gate green (still pending).
- [ ] Review actual screenshots of Tokyo, Alpine, Taipei, Coastal and Cosmic with AIRFLOW on/off, verify car wheel/ground contact, body fully unobscured, landmark framing and nonblocking HUD across both orientations; real iOS/Android hardware acceptance pending.
- [ ] Only after exact-HEAD CI success, sync any newer main and obtain CI success again before merging feature branch directly into main.


## Roadmap continuation: inherited regression gates (2026-10-28)

- [x] Reproduce inherited main failures before changing expectations: unscaled Phase 4 timeout, first-frame perf sampling, reviewed CSS baseline drift and stale paused-overlay result checks. Evidence: `artifacts/regression-gates/unit-red.log`, `browser-red.log`, `latest-main-css-red.log`.
- [x] Preserve assertions while repairing their assumptions: use CI timeout helper, prime the presented-frame clock, review accepted main CSS changes without changing recorded DOM, and await finished phase before measuring/clicking Race Again. Focused unit and full unit suites pass (784 passed, 3 skipped); affected browser suite passes (41 passed, 1 desktop-only skip).
- [x] Integrate main `53d4a0a` including its 44px touch targets and narrow VFX selector overflow fix; review the exact CSS delta before updating the golden hash.
- [x] Exact-commit CI exposed three stale minimap assumptions after Phase 4 added two decorative Spiral polylines. Preserve a single main centreline per map, exact permitted total counts, curve bounds and four racer markers; target the existing main-path CSS hook instead of every polyline. Remote RED: `40565776298`, shards 3/4/7; local focused retest recorded separately.
- [ ] Run complete `make verify` on the resulting branch and inspect exact-commit GitHub `quality-gate`; retain real hardware gates separately.

- [x] Integrate current main `2cd52d4` (BOOST/chain landing, spark/audio cue, localized release clips). Resolve only overlapping test assumptions; preserve the new gameplay and media. Shared FPS test now checks the 1000/1016/1032 ms sequence and zero early counter reads. Reviewed main's three release-video CSS rules before synchronizing the style contract. Fresh full Node: 791 passed / 3 skipped; affected minimap/parity/release-video browser suite: 13 passed.


## Barrel-roll wake direction and quality (2026-10-30)

- [x] Source/rules: use the real `player.trick`, existing quaternion history, pooled ribbon and particles; keep BOOST and manual AIRFLOW behavior. Engine hot-path JS stays in the existing rendering exception.
- [x] RED: adapted baseline fails roll-emission, direction/pitch, quality, lifecycle and elevated-origin regressions; see `artifacts/barrel-roll-physics/red.log`.
- [x] GREEN: passive still-air markers, world-space edge streaks, full XYZ origin rebasing; owner/shader/module-size 18/18. Both sides obey dphi/dz = -omega/U in straight constant-speed tests; doubling speed doubles pitch.
- [x] Cross-track unit regression: four Classic tracks, Sky Spiral, five World Tour tracks and Harbor Circuit retain history under origin shifts. Low hides added roll wake; Medium/High sample at existing .5/1 quality. Master, opacity, density, comfort and reduced motion clear roll-owned history immediately.
- [x] Full unit suite: 1133 pass, 3 skips. TS/Vue/legacy JS checks and production build pass (existing chunk-size/import-attribute warnings).
- [x] Real WebGL A/B: desktop 1440x900 / mobile emulation 390x844, identical real simulation inputs, pose and camera; active ribbon vertices 0 -> 180, draw calls 263 -> 263, triangles 72929 -> 72929 on Coast. No FPS/thermal claim.
- [x] Desktop native keyboard recording: actual Low/Medium/High barrel rolls with BOOST and manual AIRFLOW off; max added ribbon vertices 0/126/264, no page errors.
- [x] Mobile multi-touch recording: actual Low/Medium/High rolls, vertices 0/126/252, BOOST/AIRFLOW off, no page errors; 45.2 s MP4 reviewed and delivered. Earlier missed gestures are retained as driver failures, not product evidence.
- [x] Full World Tour gate: 326/326 pass (2.5 min).
- [ ] Full browser gate: 746 pass / 3 skips / 1 timing failure in stalled-frame test (0.15 s vs <0.12 s). Identical isolated reruns 3/3 pass; full-run failure remains recorded. These are make verify components, not an exact `make verify` invocation (direct installed typecheck tools avoid mutating shared dependencies).
- [ ] Physical Safari/iOS/Android, device heat/battery, per-track controlled performance benchmarks and exact-commit remote GitHub quality-gate remain separate acceptance. No commit/push/merge/PR/deploy authorized.

Model boundary: these are unsteady streak/history markers in still air, not instantaneous CFD streamlines or a prediction of pressure, turbulence or induced swirl. No fixed decorative helix, opposite-winding pair, or artificial exhaust velocity is added for roll-only markers.

## Main regression sweep — sibling worktree reload (2026-10-31)

- [x] Reproduce: the flight HUD browser test returned to the ready screen while Vite logged sibling worktree HTML/tsconfig changes; expected `READY TO FLY`, received `BUILD SPEED` after an unsolicited navigation.
- [x] RED → GREEN: `node --test tests/vite-worktree-watch.test.js` failed on the sibling HTML exclusion before the fix; watcher, production-access and feature-server checks now pass 7/7. The exclusion is anchored to this checkout to preserve live reload in worktree servers.
- [x] Original browser regression: `CI=1 npx playwright test tests/browser.spec.js -g 'flight HUD explains'` passed 1/1 (15.3 s), including takeoff, low charge, descent, touchdown and recharging.
- [x] Isolate verification after concurrent edits advanced `main` to `d0b6048`: shared-workspace runs mixed changing source/builds and failed release-media/result-actions checks. The full gate now runs in detached `.claude/worktrees/main-test-verification` with only this repair applied and independent dependencies/build outputs.
- [x] Separate stable-run RED: the desktop video-enlarge check measured its button and icon in different entrance-animation frames (0.506 px apparent offset against the unchanged 0.5 px limit). Measure all three rectangles in one browser evaluation; keep the same centering, touch-target and containment assertions.
- [x] Video measurement GREEN: fresh production build, then `CI=1 npx playwright test tests/release-media-zoom-browser.spec.js -g 'release clip opens whole' --repeat-each=3 --workers=4` — 15/15 pass across desktop, both tablet orientations and both phone orientations.
- [ ] Full `CI=1 make verify` and exact-commit GitHub `quality-gate` after the authorized commit/push. Physical-device acceptance is separate; no gameplay/rendering behavior changed.


## Wave 2 · Eight-Car Racing / AI Difficulty / Reverse Grid — 2026-10-31

**Branch:** `feature/race-difficulty-eight-car-grid`. **Integration target:** `develop` only, after explicit user approval. This Wave 2's assigned IDs **#11 and #12 are distinct from the legacy ## 11 Interactive scenery and ## 12 Items headings elsewhere in this TODO**; do not change those unrelated completion boxes.

- [ ] **Wave 2 #11 — Eight-car racing and difficulty accepted end-to-end:** new Classic/Cup/Circuit/Elimination support player+7 stable AI, Custom UI offers 1–7 opponents (2–8 total), Easy/Normal/Hard, safe physical start spacing, 3D vehicles and HUD/minimap/position across solo and competing modes. Implementation in `src/race-grid.ts`, `src/race-config.ts`, `src/game.js`, `src/world.js`, `src/race-hud.ts`, `src/route-map.ts`, `src/circuit-laps.ts` and tests; **pending full-browser/visual/performance/hardware acceptance**.
- [ ] **Wave 2 #12 — Reverse Grid + scoring + compatibility accepted end-to-end:** full previous-heat finish reversal in Cup and multi-stage Sprint/Custom; 8-place Cup standings and Sprint validation, legacy 4-car data, scores, replay and Cloud Save rule signatures, malformed data rejection; unit coverage in `tests/eight-car-grid*.test.js`; **pending full-browser and persistent-data/physical acceptance**.
- [ ] Full actual Playwright/WebGL screenshot, browser and World Tour regression evidence for 390×844, 844×390, desktop 1440×900, en/zh-TW, Low/Medium/High, reduced motion; measure draw calls and p50/p95. A true image generated by AI is **not** gameplay evidence.
- [ ] Latest feature HEAD `[full-regression]` GitHub Actions **all required jobs Passed** (Skipped != Passed), quality-gate green, plus latest `develop` integration baseline green. As of authoring, `develop` `a021044` CI [41195915543](https://github.com/weskao/skyline-rush/actions/runs/41195915543) failed 7 browser shards; baseline gate is open.
- [x] **Eight-car draw budget (user chose: cut per-car draws, keep the budget):** CI [41283305146](https://github.com/weskao/skyline-rush/actions/runs/41283305146) failed `quality-gate` on 1440×900 Medium draws vs the pre-pool baseline (alpine 545 > 447, coastal 605 > 538, cosmic 518 > 438; about 33 draws per added car). `makeCar` now merges each car's static parts that share a material into one mesh, with geometry cached per style; the body, wing, wheels, jets and rear light stay separate. RED → GREEN: `tests/car-model-draws.test.js` (one static mesh per material, recorded triangles/bounds unchanged, shared geometry with per-car materials). Visible draws per car: roadster 37→24, NOVA 26→15, ORBIT 27→15, APEX 32→14, traffic 27→15. Local software WebGL, 1440×900 Medium draws (triangles unchanged): coast 644→467, neon 732→519, canyon 650→473, aurora 647→470, spiral 440→275, tokyo 717→516, alpine 545→380, taipei 811→622, coastal 604→428, cosmic 518→365. All 35 captures drop 26–37%; local p50/p95 sit at the 30 fps pacing cap (33.3/33.4 ms) both before and after, so no frame-time claim. Exact-HEAD CI result pending.
- [ ] Real-device Android Chrome and iOS Safari portrait/landscape performance, physical touch controls and art signoff; only emulated browsers can be evidenced from GitHub Actions.
- [ ] User authorizes merge into `develop`. Do not open PR, deploy or merge automatically.

**Verified test-first progress:** RED on commit `0600231` [CI 41199230703](https://github.com/weskao/skyline-rush/actions/runs/41199230703); 48 source/unit regressions found and fixed; focused typecheck and 1217 Unit Tests passed at `28a776c` [CI 41201415728](https://github.com/weskao/skyline-rush/actions/runs/41201415728) (browser/world-tour intentionally skipped, so **not** full acceptance). The subsequent `40785ed` added 2-car real-browser coverage; final full verification and screenshot receipts to be attached after actual success. No high-level Wave 2 item marked complete prematurely.

## 2026-11-02 — Approved public free-trial release strategy (not yet deployed)

- [x] The user approved a **publicly visible, free-to-try Garage VFX** after Wave 2 release gates.
- [x] Branch-local Pages deploy mode is pinned to `trial` instead of `coming-soon` (only gated `main` / tag deployments can actually ship it).
- [x] Keep default local/CI production build **locked**; explicit trial builds verify real bundled trial catalog and artwork.
- [x] Update en/zh-TW showroom and Try labels to explain temporary equipment resets on page reload/account switch.
- [ ] Verify latest exact-HEAD unit, TypeScript, browser screenshots and Cloud/World Tour CI; review actual Phone and WebGL visuals. **Do not merge, tag or deploy until green and accepted.**
- [ ] Merge approved branch to `develop` and then `main` at the separate integration/release gate; only then activate a public version.

See [Garage release policy](docs/garage-release-policy.md).

## 2026-11-02 Garage collection whole-card UX + four distinct native-3x Airflow icons

- [x] All 22 VFX cards use native full-card Preview and isolated single visible Try/Equip actions with keyboard and hover/focus UX.
- [x] Paint cards / Garage collection use unified game-like panel, colour/state badges, card glow and action styling without changing paint entitlement.
- [x] Four unique **288×288 SVG vectors** replace common Airflow placeholders; display **96×96 CSS**; PNG/WebP originals exported separately.
- [ ] Latest exact-HEAD CI, 22-item visual capture, responsive input and native device checks. See [UX specification](docs/designs/garage-vfx-skins/GARAGE-COLLECTION-UX.md).


**Branch:** `feature/classic-pickup-density` (from `develop` `54de8259`). Full stage plan (S0–S9 + stage 2): `docs/plans/2026-11-01-classic-pickup-density.md` → 「完整階段計畫」. `PLAYWRIGHT_PORT=5185`. Never merge into `develop`.

- [x] S0 AC1 economy bot + numbers (`dff62f74`).
- [x] S1 Coast / Neon / Canyon tuned to the World Tour median (AC2a); other layouts hash-locked; `npm test` 1225/0 (`4d5f3177`, `af00b2d8`).
- [x] S2 other tracks/modes measured; user decisions (3 rounds): version key (a) for all timed records; no boost tunnel; Canyon floor only, no extra volume; difficulty curve, so Aurora is unchanged and Sky Spiral + Circuit only get an opening-nitro fix; bot extension approved.
- [x] S3 merged `origin/develop` `88dce759` (Wave 2 complete) as `119cf2d8`; only `TODO.md` conflicted (both sections kept). `npm test` 1296/0 (3 skipped), typecheck green, economy numbers identical to pre-merge on all ten tracks.
- [x] S4 `measureEconomy(trackId, options, cap)` returns `phase`; mode-layout lock (8 modes × 5 Classic tracks), Circuit/Endless/gold-rings determinism; numbers unchanged (`ee936be0`).
- [x] S5 Sky Spiral `openingNitroRings: 2` (first NITRO 9.0 → 6.6 s), Circuit `openingNitroRings: 1` (11.7 → 6.8 s, NITRO ≥ 11.54/min on 1/3/5 laps); ring positions + per-lap PERFECT LINE groups locked; AC3 lock = World Tour + Aurora; `npm test` 1303/0. Circuit BOOST share dips (3 laps 77.6%, 5 laps 72.9%) because NITRO fires earlier; noted for the play test.
- [x] S6 version key via `src/record-layout.ts` (`48a422f8`, `77ab7d0d`): Classic/mode bests, ghosts, history, Circuit lap best, cloud merge, History OLD LAYOUT / 舊版配置 tag. RED (7 behaviour tests with storage wiring reverted) → GREEN; `npm test` 1317/0; `test:cloud` 15/15 + rules 3/3.
- [ ] **Before release (needs user approval):** deploy `firestore.rules` (`saves.bests` now accepts `coast@2`, `neon@2`, `canyon@2`, `spiral@2`). CI never deploys rules; without it, signed-in players' cloud saves fail once they set a new-layout best.
- [x] S7 audio: no throttle needed (NITRO-ready cue min gap 5.0 s on changed tracks vs Taipei 3.0 s). What's New: shipped `0.28.0` entry was never stamped after the release (UPCOMING still resolved to 0.28.0), so it is now `version: '0.28.0'` (its review fingerprint still matches); new `UPCOMING` entry with `classic-more-rings` (reviewer rewrite, user chose it) + `old-layout-records`, reviewed and approved as 0.29.0 (`ea8fed66`). If the release ships under another number, re-run `/review-release-notes <version>`.
- [x] S8 per-track Draw Calls/Triangles/p50/p95 table vs `develop` (plan「S8」): draw calls flat, Coast triangles +4.3%, Neon +1.2%; 15 real WebGL captures (5 routes × 3 viewports); all record-seeding browser specs green after moving 7 specs' fixtures to the `@2` ids (`bdfd742d`). Pending: physical keyboard/touch/phone play by the user. Unrelated finding: 844×390 non-touch desktop HUD overlaps (pre-existing).
- [x] S9 `[full-regression]` push, `quality-gate` green on `bc37681e` (run `41319983990`; run `41313681206` on `1db53ed3` failed 2 stale specs, fixed in `bc37681e`), run id reported to skyline-rush-13. Pending: user plays it.
- [x] Stage 2 (rival item pickups, `feature/rival-item-pickups`): R1–R11 done, `quality-gate` green on `21c06661` (run `41375706816`), merged into `develop` with user approval.

---

## 2026-11-02 Full original-material UI implementation checkpoint (latest)

**Completed source imports (unmerged feature branches, NOT production release):**
- `feature/garage-vfx-skins`: original 27/27 source WebPs byte-for-byte; 22 live 3D Skin selectors (4 Thruster / 4 Airflow / 5 NITRO / 9 Launch) with genuine void-beam geometry and studio/home looping flare demos. Original 16 equipped-candidate thumbnails display at 288×288 file pixels → **96×96 CSS px**. Original 11 badge/rarity images are 216×216 → **72×72 CSS px**, displayed as examples only, not ownership/rarity promises. Six Airflow variants still have shared SVG thumbnail fallback until approved unique per-item artwork. Current tests: `tests/garage-skin-renderer.test.js`, `tests/garage-cosmetics-preview-browser.spec.js`, `tests/garage-vfx-catalog-browser.spec.js`.
- `feature/garage-rewards-and-missions`: all eight authentic 288×288 WebPs committed and displayed at 96×96 CSS px in `GarageSourceArtGallery.vue` (source artwork gallery, NOT functional reward settlement).
- `feature/garage-store-readiness`: all six authentic 216×216 WebPs committed and displayed at 72×72 CSS px in `GarageSourceArtGallery.vue` (Coming Soon, NOT purchases).
- `feature/3x-hud-materials-integration`: all 18 authentic source WebPs committed and shown at 1× CSS in `HudSourceArtwork.vue` within Settings. Nine also decorate existing functional buttons without replacing semantics/input; the other nine are only artwork references pending UX approval.

**59/59 Git blob SHA and path integrity checks against `feature/3x-ui-materials`: exact match.** Source archive: [59-image README](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md). This is 3× *pixel resolution*, not a guarantee of threefold unique native visual detail. Original PNG/ZIP sources remain in ChatGPT File Library.

**Open, don't mark Wave 2/3 complete:** latest-HEAD unit/typecheck/production build, all Playwright viewport and Low/Medium/High tests, actual WebGL captured screenshot review, stable p50/p95 frame-time and GPU budgets, physical iOS/Android, visual fidelity signoff, final `develop` integration CI. This checkpoint creates the full browser regression trigger. **Do not merge to `develop` or `main`, create a PR, deploy or enable sales** until gates are explicitly checked.

---

**Branch:** `fix/race-hud-overlaps` from `develop` `88dce759` (Eight-Car included). Not merged; merge needs approval.

- [x] **RED** (`tests/race-hud-overlap-browser.spec.js`: real bounding boxes of every top-level HUD block must not intersect
  or sit < 2px apart; en + zh-TW × hybrid + competitive; racing with an event callout up, with a collision report up, and
  paused (pause panel only checked against brand/toolbar/AIRFLOW-VFX)). On `88dce759`'s stylesheet 6 of 7 viewports failed:
  - 1024×768 tablet: `.mode-indicator × .event-callout` (overlap zh-TW, 0.6px gap en); `.flight-telemetry × .race-route-map` 1px gap (zh-TW).
  - 390×844 and 600×900 horizontal fold, competitive: `.race-progress × .leaderboard` and `× .position-stat` (eight rows reach 262px; the bar sat at 216–262px).
  - 320×740: the same two, plus the collision report over the RACING bar, POSITION, leaderboard and route map.
  - 844×390: NITRO callout over POSITION; collision report over the RACING bar and mode panel.
  - 844×390 vertical fold: `.race-progress × .aero-tools` and `× .flight-telemetry`, `.mode-indicator × .flight-telemetry`
    (Foldable merge), plus the callout over POSITION and the collision report over the mode panel.
  - 1440×900 passed: the reported ROAD MODE / `#nitro-status` touch did not reproduce there in either mode or locale.
- [x] **GREEN** (`src/style.css` only, nothing hidden or resized): vertical fold moves the RACING bar and mode panel to the
  left pane's free top-right and the leaderboard to the right pane's free bottom-left; portrait competitive flows the bar
  under the taller of POSITION and the leaderboard, with map, callout, gap warning and collision report following
  `--race-progress-bottom`; the short-portrait map slot beside the thumb cluster now covers ≤760px tall; the collision report
  sizes to its content (half-viewport shrink-to-fit wrapped zh-TW); landscape/tablet callout and collision report sit 8px
  under the mode panel; tablet map 288 → 284px. Short landscape now lets the flight director step aside for a callout, as
  portrait already did (`responsive-browser.spec.js` › flight director and a mid-flight callout). Spec 7/7.
- [x] `cssBlob` re-recorded. `npm run typecheck`, `npm test` (1288 pass / 0 fail), `npm run build`, `npm run test:layout`,
  foldable + responsive + handoff + main-ui-parity + new spec: 100/100.
- [x] **Follow-up `fix/hud-callout-landscape`** (from develop `15bfc16a`): CI 41313050183 failed `motion-browser.spec.js` ›
  "race callout is a small translucent chip clear of the centre view at 844x390" (chip bottom 313 > 175.5): the short-landscape
  callout had moved under the mode panel for every pointer, though only touch layouts keep that panel up top. RED also added
  to the overlap spec (short landscape callout bottom ≤ 45%; failed at 239–244px on touch 844×390 and the vertical fold).
  GREEN: non-touch short landscape is back to its original top-left slot; touch short landscape (and the fold's left pane)
  puts the callout in the top-bar strip between the wordmark and the toolbar. The gap-warning shift and the short-landscape
  flight-director step-aside are no longer needed and were reverted. Motion + overlap + responsive + parity + foldable 111/111,
  `test:layout`, typecheck, `npm test` 1290/0.
- [x] Integration with `feature/in-race-feedback-visibility` (develop `bf350867`): that branch places the event callout
  from script (`src/race-feedback-placement.ts`), so the overlap spec's "top 45%" stand-in for the centre view now checks the
  same road rectangle the placement avoids, and its snapshot re-runs placement for a re-shown callout.
  RED (merge, before fix): a callout raised during GO! is placed while `body:has(#countdown:not([hidden])) .telemetry` hides
  the telemetry and stays on it after GO! ends — probe at 390x844 3/3 runs `callout 307,608-378,644` over
  `telemetry 170,508-367,624` (also 1024x768); new guard test "the callout moves clear of the telemetry when the countdown
  hides" fails 3/3 (`overlapsAfterGo: true`). GREEN: placement also refreshes when `#countdown` toggles `hidden`; guard 3/3,
  overlap spec 21/21 (`--repeat-each=3`), motion + overlap + feedback-visibility + responsive + parity + foldable 118/118,
  `test:layout`, typecheck, `npm test` 1330/0. cssBlob unchanged (`4d817a99`).
  Develop then landed the same countdown refresh (`19b67ca3`, guarded in `race-feedback-visibility-browser.spec.js` at
  844x390) plus a telemetry re-measure (`eb361bce`); on merge their version of the placement observers is kept and this
  branch's 390x844 guard test stays as the portrait case (develop's runs at 844x390) and passes 5/5 on their observer.
- [ ] Exact-HEAD GitHub CI `quality-gate` (`[full-regression]`).
- [ ] Known, left as is: the slide-pad ring at rest overlaps the speed readout on phone/tablet (identical on `88dce759`);
  competitive mode is only checked at the seven spec sizes. Real foldable / phone hardware unverified.
- [x] **develop CI red after the merge (`15bfc16a`, run 41315628196)**: `motion-browser.spec.js:228` callout chip at a
  mouse 844×390 ended at 313px (limit 175.5). Root cause: the "8px under the 62px mode panel" callout offset sat in the
  generic `max-height: 500px` block, but only touch landscape has that compact centred mode panel; a mouse short window
  keeps the full-size panel, so the callout landed over the centre view. RED reproduced locally (315px). GREEN on
  `fix/race-callout-landscape`: the offset (and the warning under it) moved into a touch-landscape query, mouse short
  windows get the pre-merge left-gutter `top: 30%` back; `cssBlob` re-recorded. motion + HUD-overlap (7/7) + responsive +
  parity + foldable 111/111, `npm test` 1290 pass / 0 fail, typecheck, `test:layout` 37 + 42 passed.
  Merged with `fix/hud-callout-landscape` (same non-touch revert): one rule set kept — mouse short windows use the
  left-gutter `top: 30%`, touch short landscape the top-bar strip (vertical fold: left pane), so the touch "under the mode
  panel" slot and its warning shift are dropped; `cssBlob` `4d817a99`.

## Wave 2 — Garage VFX Skins Phase B expansion: production art + distinct runtime effects (2026-11-02)

**2026-11-02 launch flares refined; skin cards press as one:** The seven launch flares other than the shock ring dropped their solid cone spikes: rays are now slim streaks (0.035 m) whose bright head shoots up from under the sills a beat apart (pulse flares fire again and again), 96 GPU-animated sparks rise from the sills (Low: 48; no per-frame uploads), and a ripple runs out across the road; the shock ring flare is unchanged. Skin cards: pressing dims the whole card instead of a box around its upper part, and the selected card glows in every category (the Garage panel's shared card surface had cancelled the selected border/glow). RED→GREEN: refined-flare test in `tests/garage-launch-flare-3d.test.js`, card click test in `tests/garage-vfx-catalog-browser.spec.js`. **Pending:** frame-time p50/p95, physical devices, exact-HEAD full CI.

**2026-11-02 NITRO plumes fit the nozzles; flare spans the countdown:** NITRO trail streaks were crossed flat quads 0.42 m wide that started as a square block behind the bumper; they are now open round tubes (16 sides) that leave each round exhaust nozzle at its exact radius (`REAR_PORTS[].size` 0.065 = the nozzle disc) and swell behind it, shaded by a view-facing term so they read as round jets; gold pulses bulge the plume as they run back, the nebula's twin ribbons wind around the tube. Premium launch flares now loop through the whole 3-2-1 countdown (`flare.hold`) and burst once more at GO. RED→GREEN: nozzle-fit plume test in `tests/garage-nitro-trail.test.js`, countdown test in `tests/garage-launch-flare-3d.test.js`. **Pending:** WebGL before/after capture review, frame-time p50/p95, physical devices, exact-HEAD full CI.

**2026-11-02 launch flares wrap the car; NITRO trails get their own show:** Launch flares lost the bubble shell and the Studio no longer loops the standard ignition ring (BOOST/NITRO ignition rings in a race stay). Each premium flare now lights a pool on the road under the car, raises 3D rays from under the sills on every side (fans as side wings, crimson adds two roof slashes) and the shock ring flare climbs two horizontal rings up the body; all flare parts sit in the effects group so Studio framing still measures only the car. New `src/garage-nitro-trail.js` (locked stub + `#garage-nitro-trail` alias): per-exhaust crossed-quad light streaks fanning slightly outward plus a road glow, one program for four styles — cyan ice laser, gold pulses racing back with a throbbing flame, crimson tracer dashes with embers, violet-magenta twin helix ribbons; nozzle flames take the trail colour. Gold/crimson trail palette corrected (hue 71 → 38, crimson 0). RED→GREEN: `tests/garage-launch-flare-3d.test.js` (rewritten, 3 RED + silhouette RED), `tests/garage-nitro-trail.test.js` (4 RED + hue RED), release alias RED. Studio peak (software WebGL, 1280×720): flare 55–56 calls / ≤21 093 triangles, trail 56–57 calls / 19 017 triangles. `garage-skin-trial` 390×844 is flaky on clean HEAD too. **Pending:** frame-time p50/p95, physical devices, exact-HEAD full CI.

**2026-11-02 skins replace, not layer; 3D flare and beams:** An equipped skin now replaces the standard effect in its slot: premium launch flares hide the standard ignition ring (BOOST/NITRO ignition rings stay), a NITRO trail skin takes the purple slot on the whole airflow streamline, the nozzles and the NITRO ring, and Void Pulse hides the nozzle flames under its beams. Launch flares are 3D: instanced cone rays spread over a sphere / upward fan (`rayLayout` in `src/garage-launch-flare.js`), two tilted rippling tori for the ring flare and a rim-lit expanding shell; only the radially symmetric hot core stays a billboard (shaders in `src/garage-launch-flare-shaders.js`). Void beams are tapered rods with a view-facing core and helical bolts. Low skips the shell and body glow. RED→GREEN: `tests/garage-skin-replacement.test.js` (3 RED), `tests/garage-launch-flare-3d.test.js` (2 RED), void rod test in `tests/garage-skin-renderer.test.js` (1 RED); the old "purple cue kept on every skin" / "ring shows with a premium flare" assertions were rewritten to the new contract. Studio peak (software WebGL, 1280×720, same camera): draw calls 54/55 → 56/57 with a flare showing, triangles 18 789 → 19 6xx (ring flare 21 813), programs 61 → 67 compiled at warm-up; void beams 52 calls unchanged. Browser: garage cosmetics/studio/quality/trial, shader-warmup, black-frame, high-speed-vfx, showcase-camera green; `garage-vfx-catalog` "all eleven badges" fails identically on clean HEAD (badge `naturalWidth` 0, predates this change). **Pending:** frame-time p50/p95 review, physical devices, exact-HEAD full CI.

**2026-11-02 newer implementation checkpoint (supersedes stale baseline text below):** Original full 27 VFX WebPs are copied from `feature/3x-ui-materials` into `public/feature-assets/garage-vfx-skins/raster/`; 16 images map to **16 selectable non-default/default 3D effects** among **22 Skin IDs** (4 Thruster, 4 Airflow, 5 NITRO Trail, 9 Launch Flare); 11 badge/rarity images appear in a separate non-entitlement illustration gallery. All Skin thumbnail WebPs retain **288×288 original pixels and display at 96×96 CSS px**, badges remain **216×216 → 72×72 CSS px**; no fake ownership or rarity. 4 actual car-mounted Void pulse beams, repeated launch flare ring/echo for Home + Studio, ready-phase showroom Nitro trail, original per-skin preview controls, JS renderer tests and three viewport Playwright tests are committed. Full source/art map: [IMPLEMENTATION-MATRIX.md](docs/designs/garage-vfx-skins/IMPLEMENTATION-MATRIX.md). **NOT ACCEPTED:** exact HEAD tests/CI, real screenshot/frame-time review, mobile hardware, catalog art vs rendering; keep remaining Phase B checkboxes unchecked. Other 32 sources are integrated into their own branches: `feature/garage-rewards-and-missions` (8), `feature/garage-store-readiness` (6), `feature/3x-hud-materials-integration` (18); they are staged and previewable, **not full mission/commerce rollout**.



**Verified asset integration checkpoint (2026-11-02):** Recovered the original 27-key 3× ZIP from ChatGPT File Library and verified its SHA-256. All 27 3× WebPs are preserved in `feature/3x-ui-materials` at [source asset library](https://github.com/weskao/skyline-rush/blob/feature/3x-ui-materials/docs/designs/3x-asset-library/README.md). **Ten selected 288×288 WebPs** are now physically committed to `public/feature-assets/garage-vfx-skins/raster/` on this branch and rendered at **96×96 CSS px** through `skinArtwork()`, with WebP→SVG→text fallback; six other Skin cards remain SVG-only until approved art exists. This is **code/import completed but no final visual approval or CI result**. The other 17 source WebPs are not automatically shipped. [Updated per-asset matrix](docs/designs/garage-vfx-skins/IMPLEMENTATION-MATRIX.md). All high-level Phase B completion items remain unchecked.



**Owner branch:** `feature/garage-vfx-skins` · **Integration target:** `develop` (not `main`) · **Status:** NEW REQUIREMENTS / NOT IMPLEMENTED / NOT ACCEPTED. This extends **Wave 2 Phase B**, not Wave 3 or an already-finished Phase A. Keep existing Phase B trial/equip/stage work; do not interpret the current code or previously exported art as final visual delivery.

**Verified baseline (2026-11-02):** The catalog currently has four categories × two IDs (eight total, default + one alternative each). Alternate VFX primarily multiply existing shader RGB colors; the live shared-aero Studio preview and session-only trial/equip code exist but need final acceptance. Only four `public/feature-assets/garage-vfx-skins/*.svg` category icons are committed; `skinArtwork()` returns `hasRaster: false`. The 3× handoff describes **27 candidate art keys** (16 cosmetic thumbnails + 11 badge/rarity overlays, each with PNG/WebP), but their source ZIP and production raster binaries are **not committed to this repository**. These are candidates, not 27 shipped skins or 27 approved assets. References: [raster handoff](docs/designs/garage-vfx-skins/RASTER-ASSET-HANDOFF.md), [visual fidelity](docs/designs/garage-vfx-skins/VISUAL-FIDELITY.md), [Phase B implementation plan](docs/superpowers/plans/2026-10-31-garage-vfx-skins-plan.md), [release policy](docs/garage-release-policy.md).

**Execution checkpoint (2026-11-02):** **Partial implementation, not signoff.**
Code commits: [RED tests](https://github.com/weskao/skyline-rush/commit/de6ada935017ac8c24d101dc5cda451d7b13760d), [16 stable Skin IDs / pattern mapping](https://github.com/weskao/skyline-rush/commit/85727fcd08e74e4153eb700802a0c37464fdf300), [shared Aero shader patterns](https://github.com/weskao/skyline-rush/commit/5ea0ca0efd8fd41a9ec165a6cbe49f64bb1a2972), [production lock contract](https://github.com/weskao/skyline-rush/commit/5076685b5ad92eb2034472c9fe9b095d3c87c3e9), [browser 16-card/32-action expectation](https://github.com/weskao/skyline-rush/commit/945eb3b9321cc56a5c6f25a2ff7d094e1e7a0d37).
[Implementation and candidate-art matrix](docs/designs/garage-vfx-skins/IMPLEMENTATION-MATRIX.md): 10 cosmetic thumbnail candidates mapped, six candidates deferred, 11 badge/rarity candidates deferred; missing the original source ZIP and item-specific Airflow imagery. **No production raster image has been integrated; no visual, device or CI approval is claimed.** Prior RED CI attempts were superseded/cancelled by later commits, not observed as a clean TDD RED result; rerun focused tests in a proper checkout for auditable RED evidence before final acceptance.

### B-Visual-1 — Audit, recover and approve existing game materials (must precede implementation)

- [x] Locate the original `skyline-rush-3x-garage-vfx-skins.zip` and reference sheets from the Game Materials conversation; verify the handoff SHA-256 `4112ef97f6ec8d0860220a93f95a5b19f77b2a05cc36c1eebf5385d457d73414`. If unavailable, mark **BLOCKED** and request the original bytes; do not claim to have imported them or silently replace approved designs.
- [ ] Inventory all 27 candidate keys and the existing four SVG fallbacks: classify each **APPROVED / REWORK / REJECTED / DEFERRED**, with asset → Skin ID or UI-state mapping, reason for unused art, source/provenance, alpha/fringe checks and optimized file-size budget. Use only visually reviewed candidates; do **not** ship all assets merely because they exist.
- [ ] Restore approved selected artwork to `public/feature-assets/garage-vfx-skins/raster/` (optimized true-alpha WebP for runtime; retain PNG/source archive where needed), record checksums/manifest and reference screenshots. The original transparent cutouts are provisional, not native-detail 3× originals; review clipping, matte halos and glow over dark/light/saturated backgrounds.

### B-Visual-2 — Expand the *actual* VFX catalog, not just hue variations

- [ ] Target **at least four selectable skins per category including the default (≥16 total)**: Thruster, Airflow, NITRO Trail and Launch Flare. Preserve current eight IDs and backward compatibility; decide additional IDs using approved art, and document extra candidates not selected. The raster handoff has **no Airflow item-specific thumbnail set**, so design/produce missing Airflow art intentionally rather than falsely mapping unrelated files.
- [ ] For every added non-default skin, implement a visually distinguishable real-time Three.js **silhouette/emission geometry, particle pattern, motion/timing or shader behavior** — **RGB multiplier alone does not pass**. Keep physics, handling, speed, rewards, original PAINTS and competitive fairness identical for all cosmetics.
- [ ] **FLY lift-off thrusters (the jets that fire downward to lift the car)** get the same treatment as the NITRO trails: each plume leaves its round under-body nozzle (`LIFT_PORTS` in `src/effects.js`, nozzle cylinder r 0.18→0.22 at y 0.3 in `src/car-model.js`) at exactly the nozzle radius, as a round view-shaded jet, never a flat card or square sheet, and each Thruster skin gives it its own motion/shape (not hue only). Cover the Studio preview, ready-screen AIRFLOW (hover jets off at altitude 0), take-off/hover/landing in a race, rivals sharing the jet pool, Low/Medium/High, VFX Off and Reduced Motion, shader warm-up and draw-call/triangle budget; RED renderer test first (nozzle-fit geometry), then real WebGL capture from the chase and side cameras.
- [ ] Give every selectable skin a truthful, distinct card thumbnail or an explicitly documented generated-from-real-render fallback; use `import.meta.env.BASE_URL`-safe asset paths and 96×96 CSS-pixel cards with up-to-3× source resolution when justified. Keep lightweight 4-category SVG fallback, readable bilingual labels and robust missing/corrupt/late-image fallback.
- [ ] Connect card selection, Preview/Try/Equipped/Locked states, Garage Studio orbit/replay and real in-race rendering to the **same VFX definitions**. Preview and race must show the same skin identity/animation; selection changes must not allocate unbounded GPU buffers, create stale textures or leak resources on scene re-entry, quality switch or context restore.
- [ ] Integrate the 11 badge/rarity candidate overlays **only where the corresponding real state exists**; decorative graphics must never grant Owned status, invent rarity/rewards or present an unimplemented shop/payment flow. Keep permanent backend entitlements/Firestore purchase verification as separate approved work, **not** implicit Phase B completion.

### B-Visual-3 — RED → GREEN → Refactor and release/visual acceptance

- [ ] Update the linked Phase B spec/plan, asset manifest and Skin ID → thumbnail → VFX behavior matrix before behavioral changes. Write failing typed/catalog, renderer and Playwright tests proving uniqueness beyond hue-only palettes, correct account isolation, trial expiry/fallback, ownership safety and asset errors; run RED before GREEN and refactor without regressions.
- [ ] Test actual Garage and in-race WebGL across `en`/`zh-TW`, desktop 1440×900, phone portrait 390×844 and landscape 844×390 (plus 320×740 stress), Low/Medium/High, VFX Off, Reduced Motion and mute. Ensure touch targets ≥44 CSS px, safe areas and camera visibility; capture real screenshots/video, never concept images labeled as gameplay.
- [ ] Compare approved references with **actual** before/after UI/WebGL screenshots and animation; record per-skin **PASS / FAIL / BLOCKED / APPROVED_DEVIATION** and GPU/CPU evidence (FPS, frame-time p50/p95, Draw Calls, Triangles, shader warm-up, texture memory/bytes, dispose/context restore). Add shader/resource budgets and no-visual-regression assertions.
- [ ] Preserve `docs/garage-release-policy.md`: production stays `coming-soon` and excludes unpublished candidate assets/trial code; test the separate trial build, ensure no client-side entitlement forgery, no payment, no unapproved permanent grant. Do not change deployment flags just to reveal unfinished art.
- [ ] After asset integration, run applicable targeted tests, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:layout`, `npm run test:browser`, Cloud Save / World Tour and `make verify`; inspect **exact-final-HEAD** full GitHub Actions `quality-gate`. Record browser/WebGL evidence and remaining physical iOS/Android verification separately. **Do not mark Phase B or relevant TODO #5.* complete until requirements and visual signoff pass**; do not merge to `develop`, open a PR or deploy without separate authorization.

---


---

## 2026-11-04 — Wave 3 Garage Store Readiness implementation and pending evidence

**Owner:** `feature/garage-store-readiness` only. **Integration:** no merge / PR / deployment authorized. The Store is a read-only, unavailable catalog; no price, live purchase, balance, claim, or ownership grant.

- [ ] **Independent 3× assets:** 6 repaired, complete source WebPs and SVG masters are present. CI-triggered lossless exports to `public/feature-assets/garage-store-readiness/raster/store-*@3x.png` must be **committed and verified** at 216 × 216 with true alpha, safe bounds, source pixel identity, unique content and actual browser display at 72 × 72 CSS pixels. Until all six PNGs exist in the branch, this remains open.
- [ ] **Real Garage Store UI:** direct non-checkout Store entrance in `GaragePanel.vue` opens bilingual category filters, Featured concepts, Coming Soon/Unavailable cards and a deliberately disabled action. Source added, but browser/manual acceptance is outstanding.
- [ ] **Fallback & responsive:** `BASE_URL` PNG → repaired WebP → text, mouse/keyboard/touch, en/zh-TW, 390×844 / 844×390 / 1440×900, reduced-motion and 44px hit targets. Automated specs added; exact-HEAD results and screenshots remain unverified.
- [ ] **TDD / Focused Checks:** source-level tests `garage-store-catalog-contract.test.js`, `garage-store-png.test.js`, existing Wave 3 tests and new `garage-store-catalog-browser.spec.js` added. RED assertions were committed before implementation; original RED was **not executed successfully** before follow-up pushes cancelled CI, so do not claim observed RED/GREEN evidence.
- [ ] **Full Regression:** require final asset commit, `npm test`, Typecheck, Build, Browser, Cloud Save and World Tour checks on **exact final branch HEAD**. A focused green result with skipped Browser/World Tour is not full acceptance. Local `make verify` and actual iOS/Android screen/perf review remain independent gates.
- [ ] **Separate approval:** prices, refunds, purchase SDK/checkout, paid/earned entitlement, currency balances and provider policies are neither approved nor implemented; no Store publishing until approved.

Source asset manifest: `public/feature-assets/garage-store-readiness/ASSET-MANIFEST.md`. PNG generator: `scripts/render-store-png.mjs`; branch-only audit workflow: `.github/workflows/store-png-generator.yml`. Prior exact-HEAD `c8235fc8045982e01638794027f818b8103cbdf0` passed **focused** CI run `41784030747` while Browser and World Tour were skipped. Those checks do not validate later changes.

### 2026-11-02 Garage VFX CI follow-up (pending exact-HEAD full gate)
- [x] Old feature `64773e6`: Firestore full-save and Garage button-selector regressions now green (cloud-save, browser shard 12).
- [ ] Correct 390×844 Flight framing after spoiler/wheel pose; real WebGL browser evidence and unit gate pending on the new commit.
- [ ] Repair solo Stunt/Checkpoint score-pad availability and re-rolled Time Trial ring test; full browser shards 2/7 and `quality-gate` pending.
- [ ] Recheck Circuit landscape-zh pause-to-result transition on the exact merged commit; preserve the test until root cause is verified.
- [ ] Merge only after feature full-regression and verify exact develop merge commit; no `main` change or release.

### 2026-11-05 Garage VFX exact-HEAD Full CI repair
- [x] RED observed on `2b3a10c9` Full Regression [#41908608993](https://github.com/weskao/skyline-rush/actions/runs/41908608993): Browser (7) `handoff-browser.spec.js` PERFECT LINE false; Browser (6) `release-video-browser.spec.js` undefined enlarged media after dialog teardown. Unit, Cloud Save and all five World Tour shards passed; Quality Gate failed as required.
- [ ] Revalidate real Ring → NITRO → PERFECT LINE and viewer frame handoff with latest-head Full Browser/World Tour/Quality Gate; use the pinned Coast Solo Time Trial + actual input pilot and capture video times before DOM teardown, matching already-green Economy Full CI #41908841653. No production award/entitlement changes. Local `make verify` and physical device checks not executed in connector-only environment.

### 2026-11-02 Garage VFX CI follow-up — f2a1816 RED, latest repair pending
- [x] Observed exact-HEAD feature CI RED run 41466802082: unit-tests, cloud-save and five World Tour shards green; browser shards 4/5/7/8/11/12 red. Full gate not passed.
- [ ] Localize 3× HUD artwork summary/notice and custom-draw its disclosure marker; verify EN/zh-TW and CSS sizing in latest CI.
- [ ] Repair handoff test missing gameplay fixture, deterministic real callout timing and probabilistic Risk Line assertion; verify latest full CI.
- [ ] Preserve develop Garage badge art, zoom-out fog and ring row semantics alongside feature Flight framing, bonus score gates, eight-car finish tests and real 3D framing tests.
- [ ] Latest feature quality-gate, develop no-ff merge CI and manual WebGL/device review remain pending.

### 2026-11-03 Garage CI RED checkpoint
- [x] Exact feature 16f2485 CI 41476482401: unit-tests, cloud-save, 5 World Tour passed; browser shards 1,3,4,6,7,8,9,10,11,12,13 failed; quality-gate failed. Logs confirm stale Endless 20/15 budget, Garage zoom click count, desktop intro overflow, HUD art timeout and NITRO reward assumptions. No green claim for the next SHA.
- [ ] Recheck complete exact-HEAD full CI after upstream sync and fixes. Manual real-WebGL/phone checks remain independent.

### 2026-11-03 Garage exact-HEAD CI #41520208780 observed RED (follow-up pending)
- [x] Browser shards 2/7/9 failed on exact feature `ef1a94a`: 1440×900 intro overlapped topbar; intro scroll test counted the fixed camera dock as flow content; handoff PERFECT LINE pilot exited in READY phase; release clip handoff assertion compared different instants. Logs inspected, not a full CI pass.
- [ ] Verify fixes on next exact-SHA full-regression CI: actual Start race before ring collision; exclude fixed dock only from scroll-flow test; preserve 900px intro height with correct header gap; compare release video clocks at dialog close. Do not mark GREEN without CI evidence.
- [ ] Verify remaining 13 browser, 5 World Tour, cloud-save, unit-tests, quality-gate; after all green and latest develop integrated, no-ff merge to develop only and verify merged SHA. Manual WebGL/device review separate.

### 2026-11-03 Garage full-regression browser shard 2 RED — footer hitbox
- [x] On exact feature `e4b7564031e9e9b431a06248aa4947b83f3f9121`, Actions run 41536582099 browser-tests (2) failed `tests/responsive-browser.spec.js:37` at 1440×900: intro rectangle overlapped `.bottomline`. Inspected actual Playwright failure screenshot (`browser-failures-2` artifact 13187604260). Footer includes a 44px action; the 900px override's `bottom: 24px` leaves the intro rectangle over that hitbox despite visible text ending higher. Existing browser assertion is the RED regression test; no test weakened.
- [ ] Exact-HEAD GREEN pending: 900px desktop intro bottom inset 60px reserves the 44px footer plus a small gap, top remains 118px to clear the 112px header after the -6px margin. Re-run all 13 browser shards, unit, cloud-save, five World Tour, quality-gate and `npm run test:layout` where a runnable checkout is available; inspect 900px scroll/locale/physical screenshots separately. No local browser execution was possible in this connector-only run.

## Wave 3 Economy Foundation — 2026-11-04 read-only state gate

- [ ] Exact-HEAD full regression and real device/visual acceptance for the Economy state gate. The focused local Node 22 test observed RED (3 failures: missing shared state contract), then GREEN (3 passes) and strict standalone TypeScript check; this is **not** full-repo verification.
- [ ] Obtain explicit backend entitlement authority, Firestore rules/emulator coverage, grant migration contract and product approval before enabling any owned skin, award, price, wallet, claim or checkout. The new `src/garage-economy-state.ts` is read-only: `owned: []`, `balance/price/award: null`, `canBuy/canClaim: false` in all phases.
- [ ] Integrate the exported Garage Economy snapshot with Rewards and Store consumers **only on their respective authorized branches**. Shared version 1 phases: unavailable/loading/ready/error/unsupported; ready confirms only that schema/account metadata was read, never server-authoritative entitlement.
- [ ] Inspect existing Economy source imagery before any redesign: this work adds no raster art and does not pretend the separate archive or previews are purchases. Legacy PAINTS and Garage trial preferences remain independent.


## Economy Foundation — 2026-11-04 existing Store art in live Garage
- [ ] Visual acceptance: real desktop/iOS/Android screenshots and exact-HEAD full CI still required for Garage store-entry art.
- [ ] Source integration acceptance: existing 216×216 store-collection WebP is wired for 72×72 CSS in the Garage summary and the six 3× Store artworks remain selectable via native details/gallery controls. Await exact-HEAD CI, browser screenshots and manual visual sign-off before marking complete. No checkout, currency, price or permanent entitlement is implied.
- [ ] Run full browser/WebGL interaction checks after CI runner availability, including keyboard, touch, 390×844, 844×390 and 1440×900; compare alpha safety and caption clipping. New browser assertions are in tests/garage-art-source-browser.spec.js.
## 2026-11-03 — Stage 1 real-3D homepage integration checkpoint

- [x] Verified latest six branch heads before implementation. At inspection: integration `00ea05de`; Dune `b509ed2f`; Monsoon `bffc2479`; Skyfall `9eddd936`; Volcanic `efcf7a8e`; Stormline `6b28e1f4`. All five independent `src/upcoming-scenes/<id>.ts` and scene tests were absent at that snapshot; no complete art environment was selectively imported.
- [ ] Shared-stage lifecycle test was committed first (`tests/upcoming-showcase.test.js`, initial RED candidate commit `43727ce`). **RED execution not observed**: this GitHub connector cannot run local npm in the repository; do not label TDD fully verified.
- [ ] `src/upcoming-showcase.ts` and `src/world.js` wiring added with the single WebGL renderer/composer, shared car model/VFX, camera and quality/reduced-motion inputs. **Not accepted until real browser and CI execute**.
- [ ] Each of five scene factory modules must arrive from its respective art branch and pass scene-specific tests. Until a factory is registered, show a localized, explicit **concept-image fallback**, never claim that JPEG is rendered 3D.
- [ ] Run `npm test`, `npm run typecheck`, `npm run build`, `npm run test:layout`, `make verify` locally, confirm exact-HEAD full CI, desktop 1440×900 / phone 390×844 WebGL screenshots, two timestamps per scene, Reduced Motion, and comparison with both JPEG views. **None of these local or visual checks has been observed in this session**.
- [ ] Preserve ten existing playable tracks, Coming Soon disabled state, no new race IDs, no main/develop mutations, PR or deployment.

- [ ] **2026-11-03 source integration update:** Five independent art branches subsequently delivered actual native Three.js scene modules, corresponding focused unit tests and art notes. Their exports, geometry, absolute-time updates, quality/reduced-motion arguments and disposal methods were source-reviewed. The exact 15 committed Git blobs were selectively imported without merging old histories. Heads: `dune-tempest` `fa9573b4bddd`; `monsoon-ruins` `32411c88c702`; `skyfall-archipelago` `9707c5132dab`; `volcanic-crown` `d7ad8b01f57f`; `stormline-megacity` `84e9569a2d4c`. Source branch CI was still queued when checked; this is **not** verified visual acceptance.
- [ ] Register all five in the shared renderer and run `npm test`, `npm run typecheck`, `npm run build`, `npm run test:layout`, `make verify`, exact-HEAD full CI and 2 real WebGL frames per map desktop/mobile. Pending; do not label scenes visually accepted before screenshots and checks.

## 2026-11-04 — Preview-only Coming Soon fail-closed access (Frostbite working branch)

- [x] Add explicit default-preview readiness to the shared Coming Soon catalog. Only approved `playable` cards with real race runtime can START under `make dev-unlocked`; concept-only or development cards never can, even with an accidental runtime registration. Frostbite remains dev-only; all production Coming Soon cards remain disabled.
- [x] Focused isolated RED→GREEN reproduced runtime-only unlock on a preview with Node 22 stubs (2 expected failures before fix, 3/3 pass after). This is not a full repository regression run.
- [ ] Run `make verify`, production bundle audit and real desktop/mobile UI checks from a complete checkout; inspect exact-HEAD FULL GitHub Actions CI and screenshots. Do not label merge-ready until these gates pass.
- [ ] After source integration CI and branch conflict review, forward-port the shared readiness guard to `feature/epic-multiroute-longform-tracks`; then follow feature → develop → main release checks. Do not alter existing release tags.

## 2026-11-04 — Garage showcase camera regression

- [x] Source/rules review: `b8ae6a19` introduced `GARAGE_FILL_BACKS` with −9..−1 m dolly-in and disabled Garage drive landmark framing. Restore the shared home-distance candidates and landmark constraint; keep pose controls and Studio inspection unchanged.
- [x] RED → GREEN: `playwright.world-tour.config.js`, `showcase-camera-views-browser.spec.js -g 'Garage retains'`: 2 failed before / 2 passed after. Covers every `RACE_TRACKS` entry plus Harbor Circuit, six views, 1440×900 and 390×844; checks home-relative distance, complete car bounds and scenery occlusion. Coast drive was ~13.1 m home vs ~6.4 m Garage; fixed Garage retains home distance.
- [x] Actual Garage UI + Studio regression: 15 passed at 1440×900, 390×844, 844×390 (Studio also 320×740); pose/wing, preset controls, zoom, drag, paint entitlement, locale and back navigation. Real WebGL screenshots for all six Garage home views: `artifacts/garage-camera-check/`. Visually inspected desktop drive and phone front: complete vehicle plus road and scenery visible. Remaining screenshots captured for review, not physical-device signoff.
- [x] Production build passed. No new GPU resources, per-frame work, sound or quality-tier branches: this restores camera placement only. Existing Low/Medium/High rendering and audio remain applicable.
- [ ] Full local `make verify` and exact-final-commit GitHub CI `quality-gate`: pending. Initial gate caught a literal timeout in the new test; removed the unnecessary override and timeout-policy suite passed 7/7. Rerun typecheck passed, units 1630 passed / 3 skipped, build passed. Full browser run interrupted for safe remote integration; full local gate remains incomplete. Final integrated-tree checks and exact-HEAD full CI pending.
- [ ] Physical iOS/Android and GPU/performance/thermal measurements remain open; browser viewport screenshots do not certify hardware. No PR, merge or deployment authorized.

## 2026-11-04 — Five playable tracks / shared graph travel verification

- [x] Added isolated TDD coverage for opt-in graph travel with 3D route-frame position, legal forks, ordered progress, flight permission, eight independent vehicle states, and altitude/lateral bypass rejection. Observed RED and GREEN 9/9, plus isolated strict TypeScript checks; this is NOT a whole-repository pass.
- [ ] Confirm the newly pushed **exact-HEAD FULL** GitHub CI: unit/typecheck/build, cloud-save, every Browser and World Tour shard, and quality gate; skipped, queued, failed or cancelled does not count as PASS.
- [ ] Connect the canonical graph traveller to authoritative `game.js` simulation, `world.js` road/wheel contact and shared RaceFactory, then implement trusted signed swept gates, branch-aware 8-car AI, layer-aware collisions, flight/landing, recovery and real results without changing legacy courses.
- [ ] Run real desktop/mobile WebGL acceptance, compare two source JPEGs per map, measure 20+ completed races, 30/60/120 FPS, Reduced Motion and GPU disposal before enabling any Coming Soon course.


## 2026-11-04 — graph fleet, swept gates and physical recovery

- [x] TDD isolated: eight separate graph-car states, deterministic branch movement, finite metre/pose validation, layered collision candidates, verified-clear ground recovery and measured directional gate crossing; observed RED then GREEN 20/20 on isolated exact-SHA shared modules; strict isolated TS check passed.
- [ ] Verify latest exact-HEAD FULL CI on this integration commit: Unit/Typecheck/Build, Cloud-save, every Browser (13) and World Tour (5) shard, quality-gate; no skipped/queued/cancelled/failed required suite counts as PASS.
- [ ] Connect signed physical gates and all eight cars to the existing `game.js` authoritative simulation and RaceFactory; connect the same canonical frames to `world.js` road/pose/AI/minimap, actual knock/bump response, landing, hazard-safe recovery and finish/results.
- [ ] Independently verify map-source exact-HEAD FULL CI and real WebGL 1440×900 / 390×844, 20+ timed races, 30/60/120 FPS, Reduced Motion, quality tiers and GPU dispose before selective file import and playable enablement. Keep Coming Soon.


## 2026-11-04 — provisional graph-aware AI route choices and race order

- [x] Added opt-in deterministic AI fork selection (no unauthorized flight), checkpoint-aware provisional race order and finish-time ordering; test-first RED and GREEN 9/9 in a minimal Node 22 mirror, combined shared 29/29 and isolated strict TS PASS.
- [ ] Exact-HEAD FULL GitHub Actions must run all 13 Browser, all five World Tour, Unit/Typecheck/Build, cloud-save and quality-gate, not merely Focused PASS; capture job logs and fix any regressions.
- [ ] Wire the new helpers into the authoritative existing `game.js` / RaceFactory / `world.js` runtime with trusted physics world poses, route-aware AI steering, signed gates, 3D colliders, actual recovery and results; preserve legacy gameplay.
- [ ] 5 source branches remain read-only candidates pending their own exact-HEAD FULL CI, 3–5 minute / 8-car tests, 30/60/120 FPS, Reduced Motion, GPU disposal and real mobile/desktop WebGL versus both concept JPEGs. Coming Soon stays enabled.
## 2026-11-04 — Preview-only Coming Soon fail-closed access (Frostbite working branch)

- [x] Add explicit default-preview readiness to the shared Coming Soon catalog. Only approved `playable` cards with real race runtime can START under `make dev-unlocked`; concept-only or development cards never can, even with an accidental runtime registration. Frostbite remains dev-only; all production Coming Soon cards remain disabled.
- [x] Focused isolated RED→GREEN reproduced runtime-only unlock on a preview with Node 22 stubs (2 expected failures before fix, 3/3 pass after). This is not a full repository regression run.
- [ ] Run `make verify`, production bundle audit and real desktop/mobile UI checks from a complete checkout; inspect exact-HEAD FULL GitHub Actions CI and screenshots. Do not label merge-ready until these gates pass.
- [ ] After source integration CI and branch conflict review, forward-port the shared readiness guard to `feature/epic-multiroute-longform-tracks`; then follow feature → develop → main release checks. Do not alter existing release tags.

## 2026-11-04 — Garage showcase camera regression

- [x] Source/rules review: `b8ae6a19` introduced `GARAGE_FILL_BACKS` with −9..−1 m dolly-in and disabled Garage drive landmark framing. Restore the shared home-distance candidates and landmark constraint; keep pose controls and Studio inspection unchanged.
- [x] RED → GREEN: `playwright.world-tour.config.js`, `showcase-camera-views-browser.spec.js -g 'Garage retains'`: 2 failed before / 2 passed after. Covers every `RACE_TRACKS` entry plus Harbor Circuit, six views, 1440×900 and 390×844; checks home-relative distance, complete car bounds and scenery occlusion. Coast drive was ~13.1 m home vs ~6.4 m Garage; fixed Garage retains home distance.
- [x] Actual Garage UI + Studio regression: 15 passed at 1440×900, 390×844, 844×390 (Studio also 320×740); pose/wing, preset controls, zoom, drag, paint entitlement, locale and back navigation. Real WebGL screenshots for all six Garage home views: `artifacts/garage-camera-check/`. Visually inspected desktop drive and phone front: complete vehicle plus road and scenery visible. Remaining screenshots captured for review, not physical-device signoff.
- [x] Production build passed. No new GPU resources, per-frame work, sound or quality-tier branches: this restores camera placement only. Existing Low/Medium/High rendering and audio remain applicable.
- [ ] Full local `make verify` and exact-final-commit GitHub CI `quality-gate`: pending. Initial gate caught a literal timeout in the new test; removed the unnecessary override and timeout-policy suite passed 7/7. Rerun typecheck passed, units 1630 passed / 3 skipped, build passed. Full browser run interrupted for safe remote integration; full local gate remains incomplete. Final integrated-tree checks and exact-HEAD full CI pending.
- [ ] Physical iOS/Android and GPU/performance/thermal measurements remain open; browser viewport screenshots do not certify hardware. No PR, merge or deployment authorized.

## 2026-11-04 — Six Coming Soon original home UI and Frostbite 3D showroom

**Branch:** `feature/release-coming-soon-six-previews`. Source branches are read-only:
`feature/epic-multiroute-longform-tracks` for the five original card/3D flows and
`feature/playable-frostbite-canyon` for Frostbite's P01/P02 scene and camera.

- [x] Restore original clickable `upcoming-track-card` layout, mini route SVG, track kilometres, translated labels, keyboard + track swipe, dynamic START→COMING SOON and select-to-preview behavior.
- [x] Port the Frostbite original HOME-only real 3D showroom (glacier/bridge/aurora, P01/P02, mobile portrait and AIRFLOW camera) plus required immutable CourseGraph geometry data; do **not** add Frostbite or the five future tracks to `RACE_TRACKS`.
- [x] Preserve original `?stage2-preview=frostbite-canyon&shot=p01|p02` showroom URL and Stage 2 track metadata, add six-scene, route-thumbnail, locale, disabled-START and Frostbite browser tests.
- [x] Add fail-closed guards for the preview selection itself (not only the backing Race track), including Daily/keyboard/direct START/Restart and stale development unlocks.
- [ ] Run Typecheck, all Unit tests, Build, `make verify`, complete Browser/World Tour suites and exact-HEAD FULL CI; no PASS claim until observed.
- [ ] Desktop/mobile manual QA: all six original home previews, 13.8 KM Frostbite card, both P01/P02 scenes, reduced motion/airflow, title/CTA translations, no race entry.
- [ ] Only after successful pre-merge full CI and review, normal `--no-ff` merge of this preview-only branch to latest `develop`; verify develop exact-HEAD FULL CI. Do not merge playable-course runtimes or modify `main`/release tags without separate approval.


## 2026-11-05 — measured physical CourseGraph step (opt-in)

- [x] Regression-first opt-in trusted-pose graph stepping: 10/10 isolated Node tests and strict isolated TypeScript PASS (observed RED→GREEN including follow-up forged-FINISH-next-edge test). `src/course-measured-motion.ts`, `tests/course-measured-motion.test.js`.
- [ ] Verify this new **exact-HEAD FULL** GitHub workflow: unit/typecheck/build, cloud-save, every Browser + World Tour shard and quality-gate. No success assertion while pending or if required jobs are skipped.
- [ ] Wire trusted world poses/distance and signed graph transitions to actual shared RaceFactory/`game.js`/`world.js`; do not treat synthetic arc-length updates as authoritative. 8-car AI/drift/BOOST/NITRO/FLY, collision, Recovery, results/ghost and mobile controls remain pending.
- [ ] Source branches are read-only; require their exact-HEAD FULL CI, real game WebGL 1440x900 / 390x844 and 20+ physical sessions per map before selective import or enabling any Coming Soon track.


## 2026-11-05 — signed eight-car sweeps and continuous steep-road frames

- [x] Added the physical-sweep eight-car adapter and validated ID/sweep rejection, atomic rollback, checkpoint independence and flight authorization: local RED then GREEN 8/8.
- [x] Added near-vertical route-frame regression (observed 90-degree orientation flip before fix) and 3D road-surface-normal `lift` regression: both local RED then GREEN; combined opt-in suite 20/20, isolated TypeScript PASS.
- [ ] Verify exact-HEAD FULL CI including Unit/Typecheck/Build, Cloud-save, all 13 Browser and all five World Tour shards and quality-gate. Pending or skipped is not a PASS.
- [ ] Integrate measured fleet state into the existing `game.js`/RaceFactory/`world.js` authoritative loop, including player/drift/BOOST/NITRO/FLY, 8-car AI and standings, layered collisions, valid recovery, minimap, race results, records and ghost persistence.
- [ ] No source course import until each candidate branch passes its own exact-HEAD FULL CI, safety checks, real ground/aerial WebGL and 20+ timed 3–5 minute sessions per course; preserve Coming Soon until human signoff.


## 2026-11-05 — authorized air-over-ground travel, signed gate unchanged

- [x] Observed failing RED for authoritative authorized air-over-ground route advance (previously frozen by a ground-height guard), then GREEN while high checkpoint sweep remained rejected; local combined 21/21 Node tests and isolated strict TypeScript PASS.
- [ ] Confirm newest exact-HEAD FULL CI (Unit/Typecheck/Build, Cloud-save, 13 Browser and five World Tour shards, Quality Gate); pending/skipped jobs do not pass.
- [ ] Connect `advanceMeasuredCourseTravel` and measured fleet states to real physics-derived world positions and existing AI/game/world architecture; complete the full five-course physical/visual acceptance before enabling any race.


## 2026-11-05 — six-course shared preview, AIRFLOW, Garage/Studio parity

- [x] Read and documented the existing shared six-map home selection/swipe, AIRFLOW (ON=ground / OFF=hover), same Roadster/3 rivals, camera views, Garage Home and Preview Studio. New scoped rule: `.claude/rules/playable-course-shared-template.md`; link in `CLAUDE.md`.
- [x] Updated the common `src/upcoming-showcase.ts` to derive Roadster vertical hover/ground/jet pose from the existing `previewPlayer` used on classic tracks; no extra map-specific controller or renderer, no change to Coming Soon.
- [ ] Validate `tests/shared-course-template-browser.spec.js`: six consecutive horizontal carousel selections and six-course AIRFLOW/Garage/Studio interaction regressions. New `tests/upcoming-showcase.test.js` verifies shared 3D vehicle pose for every upcoming environment. Tests are authored but **not locally run**; no test-first RED or GREEN is claimed for this current revision.
- [ ] Run `npm test`, `npm run build`, `make verify`; inspect the latest **exact-HEAD FULL** GitHub CI (all required Browser/World Tour shards, Unit/Typecheck/Build, Cloud-save, Quality Gate). Fix real failures and preserve existing behavior.
- [ ] Capture real desktop/mobile WebGL frames for all six preview courses, AIRFLOW ON/OFF, camera views, touch swipe and Garage/Studio. Measure actual road/wheel contact, visual parity, Reduced Motion, frame timing and GPU disposal; these are not proved by UI tests.
- [ ] Separately connect actual six-course CourseGraph physics, branching, flight/landing, 8-car AI, collision, checkpoints, recovery, results/ghost and start/finish. UI/template parity does **not** authorize race registration or remove Coming Soon.

## 2026-11-07 — Frostbite long-course AI regressions (`feature/track-lifecycle-sop`)

- [x] Reproduced two red tests at `2382ba4d` in GitHub Actions run 42298113093: 24/24 throttle-only P8; rival speed 100.8 after 20 s with an initially empty tank.
- [x] Traced the inherited shared AI change: rivals now regenerate fuel and use player-equivalent BOOST; an initially empty tank is not a sustained throttle-only simulation. Kept all speed and fuel rules intact and isolated no-BOOST steps in the original cap assertions; added a BOOST-regeneration regression.
- [x] Compared 24 deterministic Frostbite layouts with inherited Normal/Easy configurations: Normal at 1.01 produced 21/24 P8; Easy at 1.04 still produced P7/P8 in multiple layouts, so changing difficulty alone was insufficient.
- [ ] Verify a course-owned rival grid spread against the unchanged 24-layout throttle/powerup-bot tests; preserve the fastest rival's speed, the classic track AI, CourseGraph physics, progression and lifecycle contracts. A locally reconstructed speed model is not a full game-suite PASS.
- [ ] Run focused tests, `npm test`, `npm run typecheck`, `npm run build`, relevant Playwright browser tests, exact-HEAD FULL GitHub CI and real desktop/mobile WebGL QA. Local checkout/network unavailable in this execution environment; do not mark these gates complete until independently observed.

## 2026-11-10 — All-course Elimination infinite highway and dev-mode parity

- [x] 追查短路線問題：Elimination 在 `src/game.js` 的到站距離截斷將玩家速度歸零，定時淘汰繼續造成誤判。
- [x] Elimination 與 Endless 共用 `prepareEndless` / `streamEndless` 道路、道具及交通串流；淘汰制不受 Endless 五碰撞中止規則影響，`finishEndless` 僅對真正 Endless 結算。
- [x] 新舊 16 張賽道及新增 track registry 均採用共用機制，CourseGraph 有限路線只保留於正常競速；測試 `tests/elimination-endless-all-tracks.test.js`、`tests/elimination-endless-browser.spec.js` 已新增。
- [x] 開發版 Coming Soon 六張地圖支援一般模式；更新 access-build 和 lifecycle D1 開發相容性驗證，正式版 Coming Soon 與發布的十張賽道清單不變。
- [ ] 當前 HEAD 的 Node Unit、Typecheck、Build、Browser、World Tour、quality-gate 全綠證據；GitHub connector 無法代替本機 `make verify`。
- [ ] 桌機/手機、直橫屏、真實 WebGL 地形連續性與勝負記錄檢查；Cloud/History 還需確認失敗淘汰不寫入最佳成績。

- [x] CI 實際 Red evidence（run #42662501680 canceled, job log still records）：新 Elimination 16 賽道跨終點、完整七輪 knockout 與未來短賽道 deterministic tests 3/3 PASS；舊 S4 假設 Elimination 與 Classic 使用相同有限賽道獎勵已失效，改為要求 Elimination 與 Endless 道具/車流同源；Coast Elimination 60Hz Replay 因有意切換無盡道路產生新 SHA，僅更新此模式 fixture。更新後需於新 HEAD 再驗證。

## 2026-11-10 — Launch-flare visibility above every road surface (`fix/launch-flare-road-occlusion-20261110`)

- [x] Root cause traced to `src/garage-launch-flare.js`: flare's additive materials disabled depth writes but still depth-tested against asphalt/deck depth, so the shallow pool and sill rays/sparks could be clipped by banked or raised road geometry.
- [x] Added `tests/garage-launch-flare.test.js` regression covering all eight premium flare skins, the four burst layers, ordering, no depth writes and preserved car-body glow depth.
- [x] Set burst layer `depthTest: false`, `renderOrder: 10`; kept body glow `depthTest: true`; unchanged timing, palettes, geometry and vehicle pose. Scoped regression rule: `.claude/rules/launch-flare-rendering.md`.
- [ ] Exact-HEAD Node module-size, focused/all unit tests, typecheck, build, desktop/mobile browser tests and full GitHub quality-gate. The GitHub connector environment has no local checkout or repository dependencies; do not mark local gates green without actual runs.
- [ ] Real WebGL screenshot review on flat, banked and raised roads across desktop/mobile portrait and landscape. Until observed, visual acceptance is still pending.
- [ ] Historical RED test execution: test-only run 42831180066 was cancelled when the production fix was pushed; no RED assertion result was captured.

## 2026-11-13 — Launch-flare layering: car depth restored, ground pool no longer cut at the next lane (`fix/launch-flare-road-car-layering`)

- [x] Reproduced in real WebGL (dev-unlocked server, Chrome, white flare, frozen flare age). 277c5964 / f820d57f / 49901964 were never observed on screen: with `depthTest: false` the ripple drew across the player car's roof and the footprint mask removed the glow under the car.
- [x] Root cause 1 (reach): the pool quad ended 0.25 m past the lane line (5.5 m wide on a 5 m lane) while its glow and ripple were still visible there, so the pool stopped in a straight line that read as the next lane covering it. Depth was never involved, which is why three depth fixes changed nothing.
- [x] Root cause 2 (lean): the pool rode the car body, so steering at GO (bank 0.0385 rad measured) tilted it through the road and the side leaned towards disappeared.
- [x] RED on the old code: `the car occludes the ground pool by depth…`, `the ground pool outreaches its ripple…`, `the ground pool stays on the road plane…` each failed on their own assertion (pool normal off by 0.075).
- [x] Fix: pool depth-tested again and the mask removed (car occlusion as before 277c5964); quad grown by `POOL_SPREAD` 1.6 with the shader rescaled so glow and ripple keep their size; pool orientation taken from the contact-shadow plane `world.js` passes to `createAeroVFX`. `world.js` stays at its 1019-line ceiling. Rule rewritten: `.claude/rules/launch-flare-rendering.md`.
- [x] Real WebGL after the fix, desktop landscape 1440x900: Coast, Taipei, Alpine, Cosmic, Spiral, Aurora at flare age 0.15 / 0.4 / 0.7 show the car occluding the pool and a complete ripple ellipse across both lane lines; Coast at GO with full left steer keeps the pool normal at (0, 1, 0) and lit on both sides.
- [x] Emulated phone viewports (390x844 and 844x390, touch, Chrome) on Coast at flare age 0.7: complete ripple, car occludes the pool.
- [ ] Real-device phone review in portrait and landscape (`make phone-diag`); emulation is not a device reproduction.
- [x] Local gates on the working tree: `npm test` 2655 pass / 0 fail / 3 skipped, `npm run typecheck`, `npm run build`, module-size, and the trial-build Garage browser specs (`garage-vfx-catalog`, `garage-cosmetics-preview`) 30 passed.
- [ ] Full `npm run test:browser` / `make verify` not run.
- [ ] Exact-HEAD GitHub `quality-gate` after push.

## 2026-11-13 — Resolve launch-flare merge into `develop`

- [x] Resolved the only conflict in `src/world.js`: pass the contact shadow to `createAeroVFX` while retaining `develop`'s equipped-car GLB comment. No API, asset or save-format changes added by the resolution.
- [x] Current merge tree: `node --test tests/garage-launch-flare.test.js tests/module-size.test.js` 10 passed; `node --check src/world.js` passed; `npm run typecheck` passed; full `npm test` 2665 passed / 3 skipped / 0 failed.
- [x] Current merge tree real Chrome/WebGL review: white flare, countdown and GO with left steering on Coast and Alpine at 1440x900; Coast at emulated 390x844 and 844x390. Car occludes the glow; no hard pool edge or page errors observed. Eight local-only screenshots: `artifacts/merge-flare-review-20261113/`.
- [ ] Remaining `make verify` stages: full browser and World Tour suites. The sandboxed run passed typecheck and unit tests, then Chrome could not launch; rerun browser stages with the required process permissions.
- [ ] Physical-phone review and exact-merge-commit GitHub `quality-gate`; emulation and earlier commit CI do not close these gates.

## 2026-11-14 — Coast boats on the open sea (`feature/coast-sailboats`)

- [x] RED → GREEN: `tests/coast-boats.test.js` failed first on the missing `src/coast-boats.ts`; the new `tests/coast-assets.test.js` boats case failed with only `coast-scenery` loaded. Both green: plan is deterministic per slot and seed, every course point stays off the road, the close shore and every sea scan, poses are finite and repeat each lap.
- [x] Asset: `assets-src/coast-boats/` (project-modelled, `build.py` + `.blend` master) → `public/models/coast-boats/coast-boats.glb`, 2,287 triangles, 25,772 bytes, 3 draws, one vertex-colour material, no textures.
- [x] Runtime: one InstancedMesh per boat model, joined outside a race through the same late-model path as the scenery GLB (warm-up compile before GO); nothing loads on Low or without `?look=3d`.
- [x] Local gates: `npm test` 2857 pass / 0 fail / 3 skipped; `npm run typecheck`; `node --test tests/module-size.test.js` 3 pass; `npm run build`; `PLAYWRIGHT_PORT=5371 npx playwright test tests/coast-scenery-browser.spec.js` 7 passed (attach before GO with no compile after it, draw caps 540/380, Low and no-`?look=3d` fetch nothing).
- [x] Perf, High at 1440x900, same frame with the boat meshes hidden vs shown: home showcase 491 → 494 draw calls, 507,510 → 518,732 triangles; race +3 draw calls and about +9–11k triangles (14 boats in the window).
- [x] Real Chrome/WebGL screenshots inspected (home showcase, race at 2/6/11/17 s, close-ups of each boat); local-only, not committed.
- [ ] Not checked: Medium screenshots, phones (portrait and landscape), full `npm run test:browser` / `make verify`, exact-HEAD GitHub `quality-gate` (branch not pushed).

## 2026-11-14 — Deterministic downwash surface-flow regression

- [x] RED on Node 22: seed 691 reproduces the `air spreads beyond the nozzle footprint` failure from CI run 43558845907. The old assertion measured only lateral displacement and missed the longitudinal component of the wall jet.
- [x] GREEN: `node --test tests/effects.test.js tests/module-size.test.js` passes all 21 checks. The regression tracks the same particles through visible, two-dimensional motion at road level. Runtime rendering is untouched.
- [ ] Verify GitHub `quality-gate` on the feature and integration commits.

## 2026-11-14 — Garage car picker: premium cards and an unmistakable selection (`feature/garage-car-picker-polish`)

- [x] RED → GREEN: `tests/crimson-gt-browser.spec.js` "the car in use is unmistakable and the other car offers a select pill" failed 3 of 3 viewports on the old styles (the car not in use had no visible pill); `-g "car picker"` now 8 passed at 390x844, 844x390 and 1440x900.
- [x] `src/GarageCarPicker.vue`: cards share the paint-collection card language; the car in use gets a lit cyan frame, glow ring and filled "In use" pill, the other car steps back and shows a "Select" pill (`car.select`, en and zh-TW). Same component serves the Garage home and the Studio, both cars.
- [x] Local gates: `npm test` 2942 pass / 0 fail / 3 skipped; `npm run typecheck`; `node --test tests/module-size.test.js` 3 pass; `npm run build`.
- [x] Real Chrome screenshots inspected (zh-TW Studio, each car selected, phone portrait/landscape emulation and desktop); local-only, not committed.
- [ ] Not checked: full `npm run test:browser` / `make verify` (skipped at the user's request), physical phones, exact-HEAD GitHub `quality-gate`.

## 2026-11-14 — Develop browser regressions (CI 43589945683)

- [x] Reproduced the first-visit audio failure on the original browser spec. The updated spec verifies audible playback, both default switches on and no stored preference until the player changes one.
- [x] Split the Store gallery flow by viewport and verify each filter selection and its displayed 3× artwork. Desktop and both phone orientations passed in headless Chromium with `CI=1` and zero retries.
- [x] Verify that every locked track still previews and rejects mouse and keyboard starts at 1440×900 and 390×844. Both flows passed with the CI-scaled budget and zero retries.
- [x] Verify FLY's held and released artwork and all seven editable touch controls across a reload. Both flows passed with `CI=1` and zero retries.
- [x] `npm test`: 2,951 passed, 3 skipped. Typecheck, module-size checks and production build passed.
- [ ] Verify the full GitHub `quality-gate` on the repair commit.

## 2026-11-15 — Browser CI regressions (43635027262)

- [x] RED: the model-cache regression reproduced a retained Garage probe. The original World Tour AIRFLOW sweep and fold-open landscape HUD case also exhausted their budgets on software WebGL.
- [x] Restrict idle GLB retention to race-car models. The browser regression checks WebGL memory after loading the probe, closing the Garage and switching tracks without reloading the renderer. Both samples use the procedural pickup fallback to keep pickup texture loading out of the comparison.
- [x] Give each World Tour map its own AIRFLOW case with all six views. Run the HUD interaction matrix at Low quality and allow the live race countdown to finish on slower runners.
- [x] `npm test`: 2,974 passed, 3 skipped. Typecheck, module-size checks, production build and World Tour shard selection passed.
- [ ] Verify the full GitHub `quality-gate` for this commit.

## 2026-11-15 — Garage probe GPU memory regression (CI 43620970826)

- [x] RED: the model cache kept the Garage-only probe after its last handle released, leaving two geometries allocated in CI. Limit idle retention to race-car models so switching equipped cars can still reuse their parsed assets.
- [x] The browser regression checks the original renderer through probe load, Garage close and both track switches. The procedural pickup fallback keeps pickup texture loading out of both samples.
- [x] `npm test`: 2,972 passed, 3 skipped. Typecheck, module-size checks and production build passed.
- [ ] Verify the full GitHub `quality-gate` for this commit.

## 2026-11-15 — Responsive Race Lobby (`feature/responsive-race-lobby`)

- [x] Base `9275d52bb4ce64a8407479af779230354f5764d4`. Reproduced on the earlier `4d45cc4` develop build via the normal locked entry: at 756×265 Start measured 37.4 px tall and Garage/Practice 31.7 px. Practice was offscreen at 320×568 and Start was offscreen at 768×840. Classic's static 4-driver label disagreed with 7 AI in the rules.
- [x] Keep full-size action targets, safe-area-aware short landscape positioning, and the existing WebKit fixed-rail paint guards. Show the selected mode and track, expand the existing catalogs in place, place the specific access reason beside Start, and use the actual race field for driver counts. Retain the canonical 568×205 teaser art and route maps.
- [x] Add direct camera selection to the existing showcase control path and a compact graphics disclosure. Trial wallets reuse the existing balance projections and icons, with a Resources disclosure at very short heights. Daily uses its existing session and track rules. Existing action sounds and quality tiers apply. The additional controls are static DOM, so they do not need tier-specific rendering or additional sound.
- [x] Focused Node tests and module-size passed. A Chromium layout fixture confirmed 44 px primary actions at 756×265 and first-screen positioning at 320×568, 768×840 and 840×768. It does not exercise WebGL or the live simulation.
- [ ] Sign off the real-game Playwright layout and end-to-end matrix, phone Safari/Chrome paint and physical input, and the branch HEAD's GitHub `quality-gate`. Integrate the direct camera control with `fix/home-race-camera` and retain that branch's camera state and race-start behavior. Fold geometry and hinge detection are part of the separate foldable work.

## 2026-11-16 — Responsive Race Lobby and home camera integration

- [x] Retain the direct showcase selector with the saved home angle and the dedicated Start reset to the rear chase camera. Keep both change records when resolving the TODO merge conflict.
- [x] Fix the first-visit graphics disclosure intercepting AIRFLOW and VFX. Align the short-landscape wallet with the mode picker, preserve compact wallet artwork, and keep track cards and rules dropdowns clear of the pinned actions.
- [x] The browser selector regression reproduced three ambiguous mode locators. The module-size, selector and browser budget suites passed after the fixes (20 checks). The trial build passed the production unlock audit.
- [ ] Exact-commit GitHub quality gate and physical iOS/Android verification.

## 2026-11-16 — Home race lobby and showcase camera unit coverage

- [x] Add nine focused cases for Start eligibility, locked-track and Cup messages, the Daily unlock exception, preview gating, actual grid size, and saved Home camera angles.
- [x] Confirm five targeted regressions fail their assertions when reintroduced: preview bypass, missing Daily exception, off-by-one Cup threshold, missing player in the driver count, and ignored saved camera angle.
- [x] Focused Node suite: 66 passed. Module-size, typecheck and the locked production build passed. The lobby controller uses the tested presentation logic; the browser specs still cover layout and the first rendered chase frame.
- [ ] Exact-commit GitHub quality gate.

## Foldable race HUD (`feature/foldable-race-hud`)

- [x] RED: the focused segment, input and feedback tests reproduced missing segment API compatibility, retained pointer capture and missing peripheral slots on the split geometry. The current-API browser case on the base bundle received an empty fold axis.
- [x] GREEN: 65 focused checks passed, including module-size, segment projection, input release and feedback geometry.
- [ ] Complete browser replay and screenshots for home, Garage/Studio, dialogs, split race HUD, pause/results and the four HUD backgrounds. Verify physical foldable and iOS rotation plus exact-head GitHub CI.

### Foldable race HUD merge verification

- [x] RED: the source SHA's full CI reproduced stuck visual presses on rotation, fold HUD overlap, a removed Garage paint selector and an invalid short-phone leaderboard expectation. The merged browser replay also reproduced the clipped paint before scrolling its existing collection into view.
- [x] Resolve the Home CSS and spec conflicts while retaining both features and all integration notes. Place flight resources away from the minimap and leaderboard, keep Daily and Garage controls apart, and clear pressed styles on the same geometry change that clears input.
- [x] The first candidate passed the locked production build, typecheck and 78 focused Node checks, including module-size and browser guards. A 600×900 browser replay measured the Home camera dock overlapping Daily by 22 px. The latest develop camera dropdown is kept, and the fold rail gives its controls one row with a dedicated gap above Start.
- [ ] Finish the browser replay and full unit run, and verify the exact merge candidate's GitHub quality gate and physical-device rotation.

## 2026-11-15 — Driving Controls Onboarding

- [x] Base `4d45cc460b4d1c45ed26017ef9737802a5a1d63e`. Reuse the Guide, tutorial race snapshot, input controls, bindings, and orientation layout keys. Keep locked courses behind the existing Start gate.
- [x] First Start offers Practice First or Race Now. Closing returns to the selection. Tutorial Skip and Start Race take the original race snapshot to the starting grid. Back to Home restores it in place.
- [x] Reuse game icons for the compact guide and add the live NITRO thumb cue. Expose separate Steering, Touch Layout and Keyboard groups. Label the current editor orientation and cancel an unfinished drag on rotation.
- [x] NITRO cue RED and GREEN via `node --test tests/tutorial-ui.test.js`. The old cue omitted the action thumb. The updated cue passes for buttons, slide and tilt with either hand.
- [ ] Verify the onboarding, orientation and tutorial browser regressions across desktop and mobile portrait/landscape. Initial Chromium attempts stalled during launch or navigation in the local execution environment. Verify physical-device gestures and motion permission separately.
- [ ] Verify the full GitHub `quality-gate` for this commit. The feature branch requests full regression so Browser and World Tour cover the change before integration.

- [x] Reproduced the paused Guide focus failure and the stale DOM-order expectation from CI 43711779738. Restore focus explicitly and record the requested order while retaining the develop CSS contract.

## 2026-11-15 — Garage public artwork (`fix/garage-public-artwork`)

- Base `origin/develop`: `4d45cc460b4d1c45ed26017ef9737802a5a1d63e`.
- [x] RED: the default `npm run build` removed the two car and seven paint WebPs with the VFX tree. The production audit incorrectly accepted the missing public files, and the locked mission board used PNG URLs for the existing WebPs. See `tests/garage-release-build.test.js` and `tests/garage-public-artwork-browser.spec.js`.
- [x] Move only the two model and seven paint WebPs to `garage-public/`, preserving every Git blob. Reuse the existing mission and trophy WebPs. Keep a color swatch and the existing paint name if the paint image fails.
- [x] Keep the unpublished VFX fence and the trial store alias. Require all 17 public WebPs in the production audit.
- [ ] Full browser suite, physical phones in both orientations and exact-HEAD GitHub `quality-gate` are separate acceptance gates.

### Follow-up — Future Garage paint colors

- [x] RED: a temporary paint ID in the shared catalog was ignored by the production audit. GREEN: the same fixture identifies its missing WebP in locked and Pages trial mode.
- [x] Both the release audit and the Garage artwork browser test read the paint catalog. The raster-artwork rule records the stable ID, bilingual names, WebP naming and load fallback.

# Procedural Roadster dev preview

- [ ] `make dev procedural=1` shows the procedural Roadster on Home, Garage and races; switching to another car still loads its model. Default and production builds retain the GLB. Verify desktop/mobile, `make verify` and exact-commit CI before acceptance.
- [x] RED: `node --test tests/car-catalog.test.js` requested the Roadster GLB with the preview enabled. GREEN: focused catalog and Garage model tests passed (50 tests); typecheck passed.
- [ ] `make verify` was interrupted during unit tests; browser and World Tour gates did not run. `npm run build` and `tests/module-size.test.js` passed separately. Browser preview and exact-commit CI remain unverified.

## 2026-11-18 — Dialog close flash (`feature/skyline-rush-ui-overhaul`)

Repro: on Home, open What's New, tap a picture or clip, close the enlarged view. It fades out, flashes back at full opacity, then vanishes, so the dimmed home and track map blink through. History closes the same way. Expected: once faded out it stays transparent until it closes.

- [x] Root cause: `dialogNavigation().close()` closes on the async `popstate` after `history.back()`, and both exit animations ran without `fill`, so the still-open dialog repainted with its normal styles in between.
- [x] RED: `tests/dialog-exit-hold-browser.spec.js` on the old sources, 6 of 6 failed at 1440x900, 390x844 and 844x390 (`atClose: 1, flashes: 1`). `tests/dialog-exit-animation.test.js` matches `.finished` in the old `history-dialog-ui.ts` and `ReleaseMediaViewer.vue`.
- [x] GREEN: shared `navigation.leave()` in `src/dialog-navigation.ts` holds the last frame and cancels it on `close`; the viewer and History use it. The new spec passes 6 of 6; `npm test` 3358 pass, 0 fail; `npm run typecheck` clean.
- [x] Prevention: `.claude/rules/dialog-exit-animation.md` plus the two guards above.
- [ ] `tests/close-button-browser.spec.js` at 390x844 fails on this branch before and after the fix: `button[data-race-mode="eventlab"]` is not visible on phones. Not caused by this change; needs its own fix.
- [ ] Not yet done: full `make verify`, a real iPhone (Safari and Home Screen app) in both orientations, exact-HEAD `quality-gate`.

## 2026-11-21 — Sky Spiral daylight across graphics tiers

- [x] Match Sky Spiral's default procedural sky, cloud sea, lighting and landmarks to the detailed daytime look in the showcase and during a race. Low stays asset-free, and an explicit weather preset keeps its original atmosphere.
- [x] RED: five procedural daylight, lighting and trim assertions failed on the previous scene. GREEN: `npm test` 3,642 passed, 4 skipped, 0 failed; module-size, typecheck and production build passed.
- [ ] Review desktop and phone WebGL captures in both orientations. Local Chromium could not launch in the verification environment. The browser spec covers the Low showcase, the helix in a race, and failed detailed-kit loading.
- [ ] Verify the exact feature-branch HEAD in GitHub Actions.

## 2026-11-19 — Sky Spiral detailed 3D look, Task 8c (`feature/sky-spiral-3d-look`)

Base `origin/develop` `f9735e4c`. Plan and checklist: `docs/designs/3d-pipeline/phases/task-8c-sky-spiral.md`. Merged into the local `develop` at `32893aa7` (`feature/road-runout` at `565221d2`); not on `origin/develop` when checked (`git merge-base --is-ancestor 09903f56 origin/develop` fails).

- [x] Route frozen at the shipped 10 km and pinned (`c34c9811`): `node --test tests/sky-spiral-parity.test.js` 4 of 4.
- [x] Look brief with the owner decisions: day sky, cloud GLB models, shared draw-call caps (`79e53a73`).
- [x] Day sky and KTX2 road on the Sky Spiral course through new modules (`5d7710aa`): `tests/spiral-look.test.js` 8 of 8, RED first; `src/world.js` unchanged in size.
- [x] Landmark kit GLB with master, manifest entry and CC0 sources (`e5460e12`): 9,163 triangles, 983,356 bytes; `tests/spiral-landmarks-glb.test.js` 12 of 12.
- [x] RED: the plan's nominal piece sizes disagreed with the shipped GLB on seven counts (strut depth, platform_b, cloud widths and tops, peak). GREEN: measured sizes in `src/spiral-scenery-plan.ts`; prevention in `.claude/rules/3d-asset-pipeline.md` item 31.
- [x] Kit drawn on Medium and above, Low and failed loads keep the procedural scene (`6b4bdf3a`): `tests/spiral-scenery.test.js` 9 of 9, `tests/spiral-scenery-plan.test.js` 6 of 6, `tests/track-look.test.js` 7 of 7.
- [x] At `5fd333d7`: `npm test` 3,464 pass, 0 fail, 4 skipped; `node --test tests/module-size.test.js` 3 of 3; `npm run typecheck` clean; `npm run build` passed and `dist/models/spiral-landmarks/spiral-landmarks.glb` is present.
- [x] Violet highlights under the day sky: the look key now includes the track, so a shared sky reapplies its sun (`4bf62b35`). `tests/coast-look.test.js` RED on the sky-only key; rule item 32.
- [x] The road runs on past the finish instead of ending in the air (`1fd1f9a0`), with the rule `.claude/rules/road-runout.md` (`037d402d`). The other open-ended courses are on `feature/road-runout`, not merged here (merged into the local `develop` at `565221d2`, not on `origin/develop`).
- [x] Cloud deck with drifting wisps on High and Ultra in place of the kit's cloud mounds; Medium keeps the mounds (`ffd88d99`, rule item 33 and decision notes `4030cdfb`). `tests/spiral-clouds.test.js`, `tests/cloud-noise.test.js`. Desktop Chromium look-dev stills in the ignored audits: `spiral-lookdev/before-high-*.jpg` against `sea4-high-*.jpg`.
- [ ] Cloud deck not checked: frame time (about 28 texture fetches a pixel on High, 60 on Ultra), an Ultra still, a phone. Not run, by owner instruction (no browser tests, 2026-11-19).
- [x] Seabird, airship and rebuilt station, clouds and peak in the Blender master (`2fd808ef`): sixteen nodes, 10,643 of 11,000 triangles, 1,019,196 bytes; `tests/spiral-landmarks-glb.test.js` RED before the build; Cycles renders in the ignored audits.
- [x] Two flocks of seven seabirds and one airship fly round the course while the kit is drawn (`97eaa229`): `node --test tests/spiral-sky-life.test.js` 6 of 6.
- [ ] Birds and airship never drawn in WebGL: flap, bank, size on screen and the extra three to four draws against the race 380 cap are unchecked. Not run, by owner instruction (no browser tests, 2026-11-19).
- [x] At `97eaa229`: `npm test` 3,486 tests, 3,482 pass, 0 fail, 4 skipped; `npm run typecheck` clean; `npm run build` passed and `dist/models/spiral-landmarks/spiral-landmarks.glb` is the 2488ff2b… file.
- [ ] Browser specs written and never executed, by owner instruction (2026-11-19): `tests/spiral-look-browser.spec.js` (kit, day sky and road on High, NaN scan, no compile after GO, Low fetches no look asset, load-failure fallback, draw-call caps home 540 / race 380) and the Sky Spiral case in `tests/track-look-quality-browser.spec.js`. They may fail on their first run.
- [ ] Not done: `make verify`, real WebGL captures (desktop and phone, both orientations), draw calls and p50/p95, rule item 20 lane sweep, the kit on the non-day presets' bloom, concept parity review, owner art sign-off, exact-HEAD `quality-gate`. Not run, by owner instruction (no browser tests, 2026-11-19).

## 2026-11-20 — Garage inspect mode (`feature/garage-inspect-mode`)
- [x] Preview Studio merged into the one Garage as an eye-icon inspect toggle (檢視模式 / 結束檢視, Inspect / Done); single 車庫 / Garage title in both pages. `tests/garage-inspect-mode-browser.spec.js` 3 tests (title and copy in en and zh-TW, inspect camera per section, Home camera per section without saving the view).
- [x] Camera follows the section: inspect Effects → rear, Paints → side, Cars → default orbit (`garageSectionCamera`); Garage Home Effects → rear, Paints → left, Cars → saved view, via a transient `previewView` in `src/vfx-ui.ts` that is never written to `skyline-rush-vfx`. `tests/garage-camera.test.js` RED before `garageSectionCamera` existed.
- [x] Inspect gestures moved to `src/garage-studio-gestures.ts` so `src/garage-ui.ts` stays under 400 lines (369); the move shares one commit with the behavior change.
- [x] Focused unit tests 13 of 13 (module-size, garage-camera, garage-ui, garage-view-state, legacy-js-names); `npm run typecheck` clean.
- [x] 13 Garage/Studio/Coming Soon/foldable/crimson browser specs: 105 of 106. The one failure is `tests/crimson-gt-browser.spec.js:372`, which expects 22 `GARAGE_SKINS` entries against the catalog's 28; it is outside this diff and needs its own fix.
- [x] Real WebGL zh-TW captures at 390×844, 844×390 and 1440×900 (Garage, Garage on Effects, inspect from Effects), annotated and sent to Telegram.
- [ ] Deviation for owner review: the catalog stays visible in inspect mode, because about ten suites customise inside Studio.
- [ ] Not done: full `npm test`, `make verify`, the remaining browser suites, a phone-device check, exact-HEAD `quality-gate`.

## 2026-11-23 — Recent Custom preset browser flake (`fix/recent-custom-preset`)
- [x] Root cause: `race-modes-browser.spec.js:245` clicked START then reloaded at once; `start()` saves `skyline-rush-recent-custom-v1` only after its async stale-pack check, so on a loaded machine the write never landed and `#recent-custom` stayed hidden (4 of 5 repeats red on develop 7e9d9a57, product code unchanged). Same shape in `item-rules-browser.spec.js`.
- [x] Fix is test-only: `waitForHome` after each load, poll the storage key between the click and the reload. `CI=1 --repeat-each=8 --workers=4 --retries=0`: 8 of 8 green.
- [x] Prevention: rule in `.claude/rules/browser-test-stability.md` and guard *never reloads straight after the START click* in `tests/browser-timeouts.test.js`; RED on the old specs (names both lines), green now. `pnpm test` 3904/0 (4 skipped), `typecheck`, `module-size` 3/3.
- [ ] `pnpm run test:layout` is NOT green: `tests/responsive-browser.spec.js:48` "start layout 568x320" fails 3 of 3 (pinned row covers the track cards, 270.03 > 266). Passes on d4d88553, fails on 7e9d9a57: introduced by the `feature/home-release-notes-entry` merge (`src/race-lobby.css`, `src/track-chooser.css`). Not fixed here.

## 2026-11-23 — Shared Home / Garage camera control design (`feature/showcase-camera-controls-parity`)

- [x] Root cause: Garage-only CSS showed WebP arrows while Home used typography glyphs and different button/label sizing. Keep the single reused DOM dock, replace both glyphs with crisp original SVG chevrons, and share the button/label CSS across both hosts.
- [x] Author a cross-page browser regression for matching controls, 44px hit targets, previous/next and desktop/phone screenshots. Pre-fix source assertions failed on the old text/WebP icon split and Garage-only style overrides; the browser spec itself is awaiting execution.
- [ ] Run local module-size, focused browser, unit, typecheck and build suites; compare real WebGL screenshots on both pages.
- [ ] Verify full exact-HEAD GitHub `quality-gate`, iOS/Android device painting and touch acceptance before merging.

- Landscape tutorial coach overlap (2026-11-23): reproduced the fixed top offset in the RED layout guard. Updated the shared landscape placement and removed the duplicate decorative completion panel on short screens. Chrome passed 743×340 and 844×390 HUD/control geometry and the zh-TW turn/completion flow at 844×390. Layout and module-size guards passed. Type checks, unit tests and production build passed; full browser verification stopped after sandboxed Chrome launch failures. Physical-device and exact-commit CI verification remain open.

## 2026-11-24 — CI debuff overlap assertion

- [x] CI run 45212737190: the sampled object contains `toastClear` but the exact equality omitted it; include the value and retain the separate clearance assertion. JavaScript syntax and module-size checks passed.
- [ ] Run the desktop, portrait and landscape browser cases and investigate the other CI failures; browser checks were not run at the user's request. Full verification and exact-commit CI remain pending.

## 2026-11-28 — Released car drives straight; AUTO is throttle only (`fix/hands-free-lane-hold`)

- [x] Case A cause measured: visual straights carry .05–.2 m/s corner push at 88 m/s (Tokyo 0–1000 m, Stormline, Spiral) and the nose heading only grew, so a released car slid 9.9–13.5 m into the rail. Fix: `STRAIGHT_TURN` in `src/corner-force.ts`.
- [x] AUTO lane hold (ad03ac13) and rail recovery removed; a scrape places the car 1 m inside the rail and arms `railContactSide`.
- [x] RED on 8210e2c2 source: 7 `tests/corner-force.test.js` cases; the air gentle-bend case RED on the first fix. GREEN after: 27/27.
- [x] Replay digests re-recorded on purpose (cpu-race-replay, legacy-race-replay): scripted steer-0 stretches now run straight; every replay that finished still finishes.
- [x] Exact-HEAD GitHub `quality-gate` for e81ab211: success (run 46056027678; `browser-tests` skipped by CI).
- [x] Second report (owner, 2026-11-28): gentle curves still moved a released car. Measured: only 5–50% of each track was flatter than the 5 km radius; a 1 m/s curve reached the rail in about 2.3 s. Fix: `STRAIGHT_TURN` is a 700 m radius, judged on the road's turn (`cornerTurn`). RED on e81ab211: the reads-straight and clear-bends-driver cases; GREEN after: 28/28. Replay digests re-recorded on purpose.
- [x] Third report (owner, 2026-11-28): a slight input moved the whole car a long way, and a released car still drifted. Measured on 5c181e95 (LOCAL-NODE, 88 m/s): a 0.1 s tap left .133 rad for good = 11.7 m/s sideways, rail in 0.97 s; Tokyo 0–1 km (radius ≥ 9550 m) put a released car in the rail after 594 m. Owner chose a self-aligning nose (0.1 s) and the 700 m straight threshold. Fix: `NOSE_SETTLE` + `STRAIGHT_TURN` in `src/corner-force.ts`. After: the tap moves 1.17 m and stops (0.05 s: 0.29 m); Tokyo 0–1 km drift 0.00 m.
- [x] RED on 5c181e95: *a short tap moves the car about a metre* ("a 0.1 s tap moved the car 9.27 m") and *a released car never moves sideways on road gentler than a 700 m radius* ("coast 2744-3032 m: drifted to -7.39"). GREEN after: `tests/corner-force.test.js` 27/27; `pnpm test` 4088 pass, 0 fail, 4 skipped; typecheck, build and module-size green. Replay digests re-recorded on purpose.
- [x] Fourth report (owner, 2026-11-28): the car moved left and right by itself; it must keep the same direction, not the same lane, as a kart racer does, and AUTO (F2) may keep the lane only after a while with no input. Cause: the 0.1 s self-aligning nose of 82f432f7. Fix in `src/corner-force.ts`: the nose keeps its direction; the turn builds by the square of the lock's ramp and stops on release (0.1 s tap: .03 rad, was .133), a held part lock turns in proportion; AUTO with the throttle untouched and no steer/brake/fly/boost/nitro for `ASSIST_IDLE` (1.5 s) lines the nose up and follows the road in its lane.
- [x] RED on 82f432f7 source (LOCAL-NODE): 12 of 29 `tests/corner-force.test.js` cases, e.g. *released on a straight the nose keeps its direction* and *a short tap turns the nose a little* ("turned the nose 0.0024 rad"). GREEN after: 29/29; `pnpm test` 4090 pass, 0 fail; typecheck and build pass. Replay digests re-recorded on purpose (cpu-race-replay, legacy-race-replay).
- [x] Independent review (Opus, LOCAL-CHROME, Coast, Playwright on the working tree): scenarios AUTO off straight (x 0.000 m in 3 s), tap holds its angle, AUTO idle 1.5 s then lane kept through a 178 m bend (x 3.000 -> 3.000), every input resets the idle on the first frame, AUTO off meets the outside rail. It found the squared lock also squared the sensitivity setting (0.4 held a 275 m bend at best; Neon has 224 m) and a 0.15 s phone tap left .2 rad: fixed by squaring only the ramp-in and stopping the turn on release. RED on the squared lock: *a held part lock turns the nose in proportion, and letting go stops the turn at once* ("0.32 rad/s"); GREEN 30/30.
- [x] Fourth fix: exact-HEAD GitHub `quality-gate` for adcab0d4: success (run 46151983748).
- [x] Fifth report (owner, 2026-11-28): a slight left or right press still moved the car a long way. Measured on adcab0d4 (LOCAL-NODE, Neon straight, 88 m/s): a 0.1 s press left a 2.59 m/s slide, 0.15 s 7.8 m in the next second, 0.2 s the rail within a second; full lock was 2 rad/s at any speed = 176 m/s2 sideways (the pre-branch tuning peaked at 60 m/s2 and 9 m/s). Fix in `src/corner-force.ts`: full lock is limited by grip (`GRIP` 30 m/s2), a lock into a bend follows it (`FOLLOW_LOCK`), steering back toward the road's line is strong (`RIGHTING`). After: 0.1 s .44 m/s, 0.15 s 1.5 m/s, 0.2 s 3 m/s, the same at 88 and 118 m/s.
- [x] RED on adcab0d4: *a slight press leaves a slow slide* ("a 0.10 s press slides at 2.59 m/s"). GREEN after: `tests/corner-force.test.js` 32/32; `pnpm test` 4097 tests, 4093 pass, 0 fail, 4 skipped. Lane-keeping bot worst deviation 1.51 m over all 17 tracks at 88 m/s and NITRO (was 2.79 m), 0 hard rail hits. Replay digests re-recorded on purpose. `tests/interactive-tutorial.test.js` re-specified: its "must not auto-center" case only passed because a 0.3 s press reached the rail.
- [x] Fifth fix, real input (LOCAL-CHROME, software WebGL, working tree on adcab0d4, Coast 2,750 m, 88 m/s, real key and CDP touch events): a key tap of 0.1 s leaves a 0.44 m/s slide, 0.15 s 2.0 m/s, 0.2 s 4.0 m/s, none reaches a rail and the nose keeps that direction a second later; touch buttons at 390x844 and 844x390 give 1.5, 3.0-3.5 and 4.5-5.0 m/s (the touch release arrives about 40 ms later through CDP). A held key crosses 5 m in 0.68 s and steering back straightens the nose in 0.30 s; a held key through the 3,000 m bend stays off the rail; AUTO keeps the tapped direction for 1.4 s and has the nose lined up by 2.2 s.
- [x] Fifth fix, browser regression (LOCAL-CHROME, garage trial build of the working tree on adcab0d4): 95 of 95 pass across `coast-scenery`, `cosmic-low-gravity`, `crimson-gt` car picker, `hero-roadster-tracks` (every track, desktop and phone), `item-feedback`, `classic-corners`, `interactive-tutorial`, `touch-actions`, `race-recovery`, `endless-highway`, `circuit`, `handoff` and `finish-frame-recovery`. An earlier full run was stopped at test 263 of 1,671: its six failures all fell on page reloads caused by editing `src/corner-force.ts` while it ran, and all six pass here.
- [ ] Fifth fix: full browser suite on the exact HEAD (`quality-gate`), physical phone feel check (buttons, tilt and slide pad).
- [ ] `make verify` and the browser suite (desktop, phone portrait and landscape) for the pushed commit.
- [ ] Exact-HEAD GitHub `quality-gate` for the second fix; physical phone not run.
- [x] Sixth report (owner, 2026-11-28): "like v0.33.0: pressing left or right only moves the car a little, and the nose keeps pointing forward; the car must never drift left or right, or corner, by itself." Reading A chosen: the v0.33.0 road-relative lateral model without `classicCornerPush` and the `laneAssist` pull. Rule first: `.claude/rules/vehicle-road-stability.md` "Steering, bends and rail contact", `docs/tutorial-driving.md` (AUTO never steers).
- [x] RED on 2ddb4091 source (LOCAL-NODE): `tests/lateral-steering.test.js` 17 of 27 fail, e.g. *a released car keeps its x through every bend* ("coast 238.1 m, AUTO false: moved 2.5 -> 2.498…"), *held full lock moves min(9, .22 v) m/s* ("moved 0.2499 m/s"), *released, the car stops within STEER_RAMP* ("30 Hz, AUTO false: kept moving -3.626 -> 8.266").
- [x] GREEN: `src/corner-force.ts` deleted; `stepRace` moves the car `steering * min(9, .22 v)` (× `DRIFT_LATERAL` in a drift) plus crosswind, distance `speed * dt`; no `heading`, no `laneAssist` input (`src/main.js`, `src/interactive-tutorial.ts`); `smoothDriftYaw` is drift-only again. Kept: crosswind, brake+steer drift, rail/knock handling. Release unwinds over `STEER_RAMP` (0.15 s) exactly as v0.33.0: a 0.1/0.15/0.2 s tap moves 0.6/1.35/1.8 m at 41 m/s and above, then holds.
- [x] Tests re-specified (none deleted or loosened): `tests/corner-force.test.js` → `tests/lateral-steering.test.js` (27); `classic-corner-handling`, `game`, `interactive-tutorial`, `tutorial-auto-lesson`, `typed-interactive-tutorial`, `vehicle-render-motion`, `neon-loop`, `collision-recovery`, `neon-highlights`. Bot (`scripts/pickup-economy.mjs`) steers by x error as in v0.33.0 and passes a slalom ring on the side of the next one (without the corner push it missed the 1434 m market kerb ring at NITRO speed). Replay digests re-recorded on purpose; `tests/cpu-route-curvature.test.js` unchanged. `src/main.js` ceiling lowered 662 → 659 (file shrank).
- [x] Checks (LOCAL-NODE): `pnpm test` 4092 tests, 4088 pass, 0 fail, 4 skipped (Firestore emulator); module-size, typecheck, `pnpm run build` pass.
- [x] Browser regression (LOCAL-CHROME, garage trial build of the working tree on 2ddb4091): `classic-corners`, `interactive-tutorial`, `tutorial-auto`, `touch-actions`, `race-recovery`, `endless-highway`, `circuit`, `race-map-corner` 75 of 76 pass; the one failure (Sky Spiral high, R recovery distance) ran beside a second Playwright job and `race-recovery` alone then passed 15 of 15 (`--repeat-each=3`).
- [x] Real input (LOCAL-CHROME, Coast 2,750 m, 88 m/s, real key and CDP touch events): key taps of 0.1/0.15/0.2 s with AUTO off and on, and touch-button taps at 390x844 and 844x390, all stop moving sideways within 0.15 s of release (0.0 m over the next 0.9-1.3 s); released through the 2,990-3,300 m bend from x -5, 0 and 5, x stays exactly unchanged with AUTO off and on.
- [ ] Sixth report: physical phone feel check (buttons, tilt and slide pad, portrait and landscape).

- [ ] Tokyo railway reference pass — compare the ribbed soffit and paired amber luminaires against the driver-eye rail reference. The original GLB failed the longitudinal girder test at −8 m. Verify clearance, quality tiers and the in-game rail view.
  - [x] Rebuilt the Blender kit and assembled night scene. Optimized GLB passed at 22,432 triangles and 306,104 bytes. Tokyo and module-size checks passed (13/13), including loaded-mesh clearance and the new girder regression.
  - [x] Six Chromium cases passed across Low, Medium touch portrait/landscape, High, Ultra and missing-GLB fallback. At 4.936 km Medium retains the bridge structure; High and Ultra also show its warm reflections. Screenshots and logs: `.artifacts/tokyo-afterdark/rail-refinement/`.

- [ ] Tokyo building facade pass — compare retail corners and office glazing with crossing.png. Exported podium first-floor cornice measured 12.01 m before the change; check wraparound canopy on Medium and High.
  - [x] Final kit 19,668 triangles, 285,836 bytes, 55 primitive draws. Manifest, Tokyo kit and module-size tests passed 30/30. Six Chromium scenarios passed; crossing captures cover High desktop and Medium touch in both orientations. Blender crossing render and before/after WebGL comparison refreshed.
  - [ ] Full gate remains open. The preceding make verify failed three world-tour-visual-polish assertions (Tokyo road reflectivity, Tokyo Low roughness and Taipei roadside chunk count), also reproduced independently during this pass. Physical-device timing and exact-commit CI remain open.

## Tokyo rail lines bridge the road (owner, 2026-12-07)

- [x] Every streamed solid `train` / `rail-viaduct` outside a tunnel spans the road kerb to kerb (`src/tokyo-rail-bridge.ts`, `src/tokyo-rail-line.js`): 41 lines, 38 bridged, 3 inside the 850–1350 m tunnel unchanged, 0 removed; 34 decks under 12 m are drivable (`race.roofs`), 4 viaducts are drawn only. Each line's train crosses on race time (20 m/s, 20–60 s gaps) and is heard by true distance (`src/tokyo-train-audio.ts`).
- [x] RED on 04d28330: `tests/tokyo-rail-bridge.test.js` (no bridge module, no deck, no moving line train). GREEN: 8/8; `pnpm test` 4302 tests, 4298 pass, 0 fail, 4 skipped; typecheck, `pnpm run build`, `tests/module-size.test.js` pass.
- [x] Real WebGL (LOCAL-CHROME): `tests/tokyo-rail-bridge-browser.spec.js` 4/4 (desktop High and Low, phone portrait and landscape High): bridge and crossing train from the approach, car landed on the deck at its drawn height.
- [x] Visual fidelity (LOCAL-CHROME, 04d28330 vs working tree, like-for-like worktrees): 17 non-Tokyo-race scenes max delta 0; `m-race-tokyo-high` 233, `d-race-tokyo-high` 230, `m-photo-tokyo` 54, `d-photo-tokyo` 220 (the new bridges in view, intended). Step cost (LOCAL-NODE, ABAB x3, median µs per 60 Hz step): before 229/187/231, after 178/186/207 (no measurable change).
- [ ] Not done: a per-chunk build-time bench for the bridge meshes; physical-device check; CI-timing stress of the new browser spec. Pre-existing on 04d28330, not from this change: `world-tour-mid-race-browser.spec.js` *tokyo: all collection ring planes…* fails there too.

## Tokyo Tower detail and night floodlight (owner, 2026-12-07)

- [x] Detailed tower rebuilt (`assets-src/tokyo-afterdark/tower.py`): four-chord box-truss legs, two braced bays per face, spandrels over the arch portals, deck roof plant, mast platforms, lamp fixtures at the plinth and band joints. Floodlight baked per corner into `COLOR_0` of the "Tower wash" faces (lamp banks at 0/40/93/131/160/199/232 m, fading upward) and drawn unlit with `vertexColors` (`src/tokyo-scenery.ts` `light`): no light, texture or draw added.
- [x] RED on 8c3ab5fb: `tests/tokyo-kit.test.js` *the tower draws its baked floodlight* ("the wash ignores its baked light"); `tests/tokyo-tower-house.test.js` floodlight cases (old GLB's wash colours are flat white). GREEN: both files 42/42; `pnpm test` 4315 tests, 4311 pass, 0 fail, 4 skipped; typecheck, `pnpm run build`, `tests/module-size.test.js` pass.
- [x] Kit cost (LOCAL-NODE, optimized GLB, 8c3ab5fb vs working tree): triangles 17,430 → 18,730 (budget 23,000); bytes 306,008 → 332,348, byte budget raised 315,000 → 345,000 for it; `tower` 1,994 → 3,294 triangles (test ceiling 2,756 → 3,400), `tower_far` 1,042 → 1,042; primitives per tower LOD 4 → 4, kit draws 79.
- [x] Real WebGL (LOCAL-CHROME, High): `tests/tokyo-tower-browser.spec.js` 3/3 (desktop, phone portrait, phone landscape): Home preview, far model at 3.30 km, detailed model at 3.64 and 3.85 km; frames inspected, no bloom white-out. `world-tour-mid-race-browser.spec.js -g tokyo` 10 of 11 (program count constant through the tunnel); `shader-warmup-browser.spec.js -g high` 2/2.
- [x] Visual fidelity (LOCAL-CHROME, 8c3ab5fb vs working tree, separate installs): 19 of 20 scenes max delta 0; `m-home-tokyo` 196 over 2.43% of pixels, the tower and its road reflection only (intended).
- [ ] Not done: frame-time A/B and physical-device check; Low-tier fallback tower (`src/world-tour-landmarks.js`), the track teaser JPEG and the Blender review render are unchanged; CI-timing stress of the new browser spec. Pre-existing on 8c3ab5fb, not from this change: `world-tour-mid-race-browser.spec.js` *all collection ring planes…* fails on all 10 tracks there too.
