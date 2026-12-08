# Stage 18 彩色圖示：來源與實際控制項稽核

以分支已發布的 `301e8b3` 為基準，完整比對 [預覽的圖示](visual-overhaul-preview.html#color-followup)、[候選清冊](color-followup-manifest.json)、[3× 正式圖示清冊](../3x-asset-library/motorsport-controls/manifest.json)與實際元件，不用同名檔案判定已替換。此表是稽核及選擇依據，不是新增功能或實際瀏覽器驗收。

**資產檢查。** 101 款候選皆為 96×96 RGBA WebP，具透明像素，完整 SHA-256 與 Git blob SHA 均符合清冊。實際檢視候選與同名圖的放大接觸表及在深藍背景的 20px 預覽：多數候選自己帶底板，嵌在目前有造型的按鈕上會產生雙層底板；既有獨立輪廓在小尺寸較清楚。正式共用 35 檔中有 31 款同名，31 款全非相同 bytes；其中九款在正式清冊明確列為這批候選的衍生圖。另有 17 個同名檔位於舊收藏或模式套件，不能跨套件覆蓋。

**判準。**「已套用衍生」代表已知候選來源及實際使用者；「保留」代表現有共用圖、專用圖或功能向量較適合；「不套用」代表沒有對應操作、會造成重複提示或會誤導狀態；「候選」代表可在現有文字按鈕試用，尚未宣稱套用。換圖先使用原生尺寸的 3× 透明 WebP 及 BASE_URL；保留本地化名稱、鍵盤、≥44px 觸控目標、動態數值、載入失敗與強制色彩回退。

**較低風險的下一步。** 優先驗證「如何遊玩／編輯觸控配置」與「立即同步／刪除雲端資料」四個已存在且有文字的入口；在 18 CSS px 使用 54px 衍生圖，不能改變實際控制或在刪除時弱化確認。再看賽道／玩法入口及實際收據詳情。保留 12 個模式、遊戲控制、錢包、獎牌的專屬套件。

## 每款候選決策

### 導覽、賽道與模式

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`home`](visual-overhaul-preview.html#color-icon-home) | 保留／不套用 | App.vue 的左上品牌連結及 intro wordmark 是專案標誌，不改成通用房屋。沒有獨立的房屋按鈕。 |
| [`garage`](visual-overhaul-preview.html#color-icon-garage) | 保留專用圖 | App.vue #garage-button 已用 race-lobby/nav-garage；車庫內 Cars 是不同動作。通用車頭底板不覆蓋入口。 |
| [`race`](visual-overhaul-preview.html#color-icon-race) | 不套用 | App.vue #start-button 是開始目前玩法，不是另外的比賽頁籤；交叉旗不做第二個可按入口。 |
| [`track`](visual-overhaul-preview.html#color-icon-track) | 候選 | App.vue #lobby-tracks-toggle、RaceOverlay.vue #choose-track 可用帶文字的地圖入口；不覆蓋真實線形、縮圖或 CollectibleIcon 的另一個 track 圖。 |
| [`mode`](visual-overhaul-preview.html#color-icon-mode) | 候選 | App.vue #lobby-modes-toggle 目前是既有旗幟與模式名；候選頭盔可作裝飾，但不得讓使用者誤認為目前選中的模式圖。 |
| [`classic`](visual-overhaul-preview.html#color-icon-classic) | 保留專用圖 | ModeGallery.vue 的 classic 由 RaceModeGlyph 使用 120px 專屬圖；候選單旗不取代整組 12 枚風格。 |
| [`challenge`](visual-overhaul-preview.html#color-icon-challenge) | 不套用 | App.vue #daily-card-open 是每日挑戰，不是通用目標／挑戰分類；daily 圖更準確。 |
| [`free-drive`](visual-overhaul-preview.html#color-icon-free-drive) | 保留專用圖 | ModeGallery.vue 的 free 使用專屬 free 圖；候選無限號容易與 Endless Highway 混淆。 |
| [`time-trial`](visual-overhaul-preview.html#color-icon-time-trial) | 保留專用圖 | ModeGallery.vue 的 time 使用專屬 time 圖；獨立計時 HUD 與玩法選擇不是同一個控制。 |
| [`practice`](visual-overhaul-preview.html#color-icon-practice) | 保留專用圖 | App.vue #practice-button 已用 race-lobby/nav-practice；候選學士帽偏教育，非必要更換。 |
| [`event`](visual-overhaul-preview.html#color-icon-event) | 保留專用圖 | ModeGallery.vue 的 eventlab 使用專屬工坊圖；紅色行事曆不代表賽事編輯，也會和每日挑戰混淆。 |
| [`location`](visual-overhaul-preview.html#color-icon-location) | 不套用 | RouteMapPreview.vue、App.vue #lobby-hero-map 是真實路線預覽，不是定位或追蹤控制。 |
| [`weather`](visual-overhaul-preview.html#color-icon-weather) | 不套用 | TrackChooser.vue 的環境篩選並非天氣控制，攝影棚 #photo-sky 亦是實際預設文字；不可增加不存在的天氣設定。 |
| [`filter`](visual-overhaul-preview.html#color-icon-filter) | 候選 | TrackChooser.vue 的 .track-gallery-filters 是直接選擇環境的原生按鈕群組；僅可作區塊標示，不能做假下拉。 |
| [`sort`](visual-overhaul-preview.html#color-icon-sort) | 不套用 | TrackChooser.vue 是目錄既定順序及環境篩選；沒有排序按鈕。 |
| [`download`](visual-overhaul-preview.html#color-icon-download) | 保留既有 | TrackChooser.vue #track-choose-confirm 下載分支與 CloudSavePanel.vue #cloud-export 使用同一圖；各賽道進度環的向量進度／更新／完成必須獨立。現圖下箭頭更易讀。 |
| [`start`](visual-overhaul-preview.html#color-icon-start) | 不套用 | App.vue #start-button 已有橙色切角按鈕面與雙箭頭；候選本身是整塊橙色底板，嵌套會形成使用者要求避免的多餘框。 |

### 車庫、外觀與攝影棚

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`cars`](visual-overhaul-preview.html#color-icon-cars) | 保留既有 | GaragePanel.vue .garage-section-nav 的 Cars 選項；青色獨立車身比候選橙色底板更好融入現有按鈕。 |
| [`paints`](visual-overhaul-preview.html#color-icon-paints) | 保留既有 | GaragePanel.vue Paints 分頁與 GaragePaintPreview.vue 材質預覽不同；色盤辨識清楚，不以候選噴槍假示新操作。 |
| [`effects`](visual-overhaul-preview.html#color-icon-effects) | 保留既有 | GaragePanel.vue Effects 分頁使用橙色殘影；候選氣流圖會把整組特效誤認成氣流單一分類。 |
| [`missions`](visual-overhaul-preview.html#color-icon-missions) | 保留既有 | GaragePanel.vue Missions 分頁，現有任務夾板比與星級近似的候選容易區分。 |
| [`store`](visual-overhaul-preview.html#color-icon-store) | 保留既有 | GaragePanel.vue Store 分頁使用試玩商店資源箱；候選購物車不應讓人誤以為可付費。 |
| [`collection`](visual-overhaul-preview.html#color-icon-collection) | 保留既有 | GaragePanel.vue Collection 使用收藏箱，CollectibleIcon 另有同名分類圖；候選星號會和成績星級衝突。 |
| [`inspect`](visual-overhaul-preview.html#color-icon-inspect) | 保留既有 | GaragePanel.vue #garage-studio-open 的鏡頭光圈；舊 CollectibleIcon 另有眼睛圖，候選不是新的相機模式。 |
| [`ground`](visual-overhaul-preview.html#color-icon-ground) | 保留專用圖 | GaragePanel.vue data-garage-mode=ground 經 CollectibleIcon 使用既有路面圖；候選有重複圓框。 |
| [`wing`](visual-overhaul-preview.html#color-icon-wing) | 保留專用圖 | GaragePanel.vue 的尾翼顯示開關已有 CollectibleIcon wing 圖；保留 aria-checked 和真實預覽。 |
| [`lighting`](visual-overhaul-preview.html#color-icon-lighting) | 不套用 | GarageLightingToggle.vue 真正的是預覽光效，不是車燈。PhotoStudio.vue #photo-sky 是光景選單；候選畫的是頭燈，不代替任何一個。 |
| [`orbit`](visual-overhaul-preview.html#color-icon-orbit) | 保留專用圖 | GaragePanel.vue #garage-auto-rotate 已有 CollectibleIcon orbit；PhotoStudio.vue #photo-orbit 是角度滑桿，不改成旋轉開關。 |
| [`zoom-in`](visual-overhaul-preview.html#color-icon-zoom-in) | 保留專用圖 | GaragePanel.vue #garage-zoom-in 已有透明獨立放大圖，不把圖中圓框嵌入現有按鈕。 |
| [`zoom-out`](visual-overhaul-preview.html#color-icon-zoom-out) | 保留專用圖 | GaragePanel.vue #garage-zoom-out 同上；保留實際鏡頭縮放及標籤。 |
| [`vehicle`](visual-overhaul-preview.html#color-icon-vehicle) | 不套用 | GarageCarPicker.vue 以實際車型及車款名稱顯示，通用側面車不能替代車款縮圖。 |
| [`parts`](visual-overhaul-preview.html#color-icon-parts) | 不套用 | GarageSkinCatalog.vue 提供既有外觀分類；概念擾流板不能新增零件或車輛性能商店。 |

### 設定與輸入

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`settings`](visual-overhaul-preview.html#color-icon-settings) | 已套用衍生 | SettingsPanel.vue 入口透過 ToolbarArtwork 顯示齒輪 22px，有失敗與強制色彩回退。 |
| [`driving`](visual-overhaul-preview.html#color-icon-driving) | 已套用衍生 | SettingsPanel.vue Driving 分類。App.vue 自動加速 wheel 另有真實操作含義，不混用。 |
| [`display`](visual-overhaul-preview.html#color-icon-display) | 已套用衍生 | SettingsPanel.vue Display 分類；HUD 各顯示開關不改成同一個螢幕圖。 |
| [`audio`](visual-overhaul-preview.html#color-icon-audio) | 已套用衍生 | SettingsPanel.vue 分類及音效區共用 24px，維持操作文字及聲音實際狀態。 |
| [`language`](visual-overhaul-preview.html#color-icon-language) | 已套用衍生 | SettingsPanel.vue 分類及語言區維持地球圖；語言名稱及系統值仍用文字。 |
| [`controls-guide`](visual-overhaul-preview.html#color-icon-controls-guide) | 不套用 | ControlsPanel.vue #guide-open 是讀操作說明，不是遊戲手把選擇或支援宣告；不要硬套手把圖。 |
| [`guide`](visual-overhaul-preview.html#color-icon-guide) | 候選 | ControlsPanel.vue #guide-open 的問號適合做有「如何遊玩」標籤的 18px 裝飾。不是 GuidePanel.vue 內容的資料。 |
| [`touch-layout`](visual-overhaul-preview.html#color-icon-touch-layout) | 候選 | ControlsPanel.vue #layout-edit 有明確「編輯觸控配置」行為，候選可作裝飾；保留實際輸入裝置分支。 |
| [`touch`](visual-overhaul-preview.html#color-icon-touch) | 不套用 | ControlsPanel.vue 控制設定單選列及 MobileGuide.vue 觸控說明用文字／實際控制示意；不新增假觸控按鈕。 |
| [`slider`](visual-overhaul-preview.html#color-icon-slider) | 不套用 | ControlsPanel.vue #controls-opacity、#controls-sensitivity、PhotoStudio.vue #photo-orbit 已是真實 range；候選不取代滑桿與數值。 |
| [`toggle`](visual-overhaul-preview.html#color-icon-toggle) | 不套用 | HudSettings.vue、GarageLightingToggle.vue 由真實 checkbox／switch 提供 on/off；畫稿固定綠色預設不能表示兩種狀態。 |
| [`edit`](visual-overhaul-preview.html#color-icon-edit) | 不套用 | ControlsPanel.vue #layout-edit 使用專用 touch-layout 候選更準確；Event Lab 文案欄也不是共用編輯模式。 |

### 比賽 HUD 與快捷操作

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`airflow`](visual-overhaul-preview.html#color-icon-airflow) | 已套用衍生 | App.vue 的首頁與比賽氣流開關透過 ToolbarArtwork 共用 18px 透明圖；保持真實 aria-pressed。 |
| [`airflow-off`](visual-overhaul-preview.html#color-icon-airflow-off) | 不套用 | App.vue 同一氣流按鈕以 aria-pressed／面板狀態表達啟停；斜線圖固定表達禁用，不能暗示按鈕不可用。 |
| [`boost-state`](visual-overhaul-preview.html#color-icon-boost-state) | 不套用 | RaceSpeedometer.vue 的 BOOST 狀態需要實際路段和可用量；候選有固定指針，不取代即時儀表。 |
| [`boost`](visual-overhaul-preview.html#color-icon-boost) | 保留既有 | App.vue .touch-boost 使用火焰標誌，與速度錶同殼；新雙箭頭會把 Boost 和 Start 混淆。 |
| [`brake`](visual-overhaul-preview.html#color-icon-brake) | 保留功能圖 | App.vue .touch-brake 的既有可讀向量／觸控狀態；候選剎車碟可日後作非控制示意，不遮住可點區或方向環。 |
| [`camera`](visual-overhaul-preview.html#color-icon-camera) | 保留既有 | App.vue #camera-button 和 RaceOverlay.vue #photo-open 採既有鏡頭圖，沒有新的獨立拍照權限或模式。 |
| [`clock`](visual-overhaul-preview.html#color-icon-clock) | 保留專用圖 | RaceInfo.vue 的 .race-clock-icon 使用歷史組秒錶圖，計時讀數仍來自競賽；不是以候選靜態圖計時。 |
| [`energy`](visual-overhaul-preview.html#color-icon-energy) | 不套用 | RaceSpeedometer.vue／App.vue 能源列以實際值及兩態顯示，候選三格是固定量並可能造成假讀數。 |
| [`fly-state`](visual-overhaul-preview.html#color-icon-fly-state) | 不套用 | App.vue 飛行可用和鎖定狀態由即時能源及 alt 表達，固定藍色翼不替代狀態。 |
| [`fly`](visual-overhaul-preview.html#color-icon-fly) | 保留既有 | App.vue .touch-fly 使用獨立飽和青色上升圖並有鎖定狀態；不嵌入候選方形底板。 |
| [`lap`](visual-overhaul-preview.html#color-icon-lap) | 不套用 | RaceInfo.vue #circuit-hud 的圈數依賽道與模式變動；候選烙入 1/3，不能當正式圖。 |
| [`minimap`](visual-overhaul-preview.html#color-icon-minimap) | 保留功能圖 | RaceInfo.vue #race-route-map 由實際賽道路徑、標記及 scope 呈現。候選固定路線與遊戲路線不相符。 |
| [`network`](visual-overhaul-preview.html#color-icon-network) | 不套用 | CloudSavePanel.vue 有真實同步／離線狀態，但 HUD 無獨立連線品質指示；不可暗示實測即時訊號。 |
| [`nitro-charge`](visual-overhaul-preview.html#color-icon-nitro-charge) | 不套用 | RaceSpeedometer.vue 與 App.vue 的 Nitro 環／條意義取決於可用量；閃電候選不能做固定已充滿訊號。 |
| [`nitro`](visual-overhaul-preview.html#color-icon-nitro) | 保留既有 | App.vue .touch-nitro 使用閃電，並有可用進度及 NITRO 標籤；不用罐裝底板改掉原動作識別。 |
| [`pause`](visual-overhaul-preview.html#color-icon-pause) | 保留既有 | App.vue #pause-button 在暫停後切換 play 圖與實際「繼續」標籤；既有暖色暫停條避免再畫一個框。 |
| [`rank`](visual-overhaul-preview.html#color-icon-rank) | 不套用 | RaceInfo.vue 排名、leaderboard 保持即時位置；旗幟不能表示當前名次。 |
| [`restart`](visual-overhaul-preview.html#color-icon-restart) | 保留別名 | App.vue #restart-button 是重新開始比賽，使用 retry 圓箭頭；#vehicle-reset-button 是回到既有賽道位置，不能混用。 |
| [`resume`](visual-overhaul-preview.html#color-icon-resume) | 保留別名 | RaceOverlay.vue #resume-button 及暫停切換使用 play，適合繼續賽事；非首頁 Start、亦非重跑。 |
| [`shield`](visual-overhaul-preview.html#color-icon-shield) | 保留既有 | App.vue #impact-protection-icon 只在真實防護時顯示；保留既有金屬盾與可及文字，其它道具圖層另行處理。 |
| [`speed`](visual-overhaul-preview.html#color-icon-speed) | 不套用 | RaceSpeedometer.vue 顯示即時速度、刻度及單一指針；候選速度表本身已有固定刻度／指針。 |

### 結算、進度與獎勵

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`bronze-trophy`](visual-overhaul-preview.html#color-icon-bronze-trophy) | 保留專用圖 | finish-placement-badge.ts 使用 trophy-bronze 288px（96 CSS px）；96px 候選比例不足且帶方形底板。 |
| [`silver-trophy`](visual-overhaul-preview.html#color-icon-silver-trophy) | 保留專用圖 | finish-placement-badge.ts 使用 trophy-silver 288px，僅真實前三名顯示，不是新領取道具。 |
| [`gold-trophy`](visual-overhaul-preview.html#color-icon-gold-trophy) | 保留專用圖 | finish-placement-badge.ts 使用 trophy-gold 288px，真實勝利才出現；不可把通用冠軍圖錯用在非勝利。 |
| [`trophy`](visual-overhaul-preview.html#color-icon-trophy) | 保留既有 | ChallengeMedals.vue 與 HistoryPanel.vue 使用一般獎盃作分組；實際金銀銅另有高密度。保留體積及可讀性。 |
| [`medal`](visual-overhaul-preview.html#color-icon-medal) | 保留既有 | App.vue #medal-chip 用 39px／13 CSS px 獨立徽章；候選內嵌較多細節，在該尺寸不如原圖清楚。 |
| [`stars`](visual-overhaul-preview.html#color-icon-stars) | 不套用 | result-screen.ts 與車庫現有實際星級／資格不同；三顆固定星不能取代可變進度或星數。 |
| [`score`](visual-overhaul-preview.html#color-icon-score) | 不套用 | RaceInfo.vue #style-score／RaceOverlay.vue #result-style 顯示真實分數；候選統計條不替代讀值。 |
| [`result`](visual-overhaul-preview.html#color-icon-result) | 不套用 | RaceOverlay.vue 的結果為遊戲階段與標題，不是另有「結果」頁籤；不用模糊的概念清單增加操作。 |
| [`retry`](visual-overhaul-preview.html#color-icon-retry) | 保留既有 | RaceOverlay.vue #again-button 與 App.vue #restart-button 用既有琥珀圓箭頭，保留失敗及重跑語意。 |
| [`details`](visual-overhaul-preview.html#color-icon-details) | 候選 | 實際收據詳情 button／details 的折疊狀態保留；候選適合有文字的閱讀入口，但不能替代展開／收合箭頭。 |
| [`history`](visual-overhaul-preview.html#color-icon-history) | 保留既有 | HistoryPanel.vue race history 頁籤與 RaceInfo.vue 計時圖共用秒錶。候選歷史回轉箭頭不宜改變計時圖。 |
| [`daily`](visual-overhaul-preview.html#color-icon-daily) | 保留既有 | HistoryPanel.vue daily 頁籤的既有暖色行事曆有真實每日入口；概念列表與已達標不能替代實際狀態。 |
| [`leaderboard`](visual-overhaul-preview.html#color-icon-leaderboard) | 不套用 | RaceInfo.vue #leaderboard、HistoryPanel.vue daily ranking 已使用真實排序與空狀態。候選畫好 1/2/3 只能做一般裝飾。 |
| [`progress`](visual-overhaul-preview.html#color-icon-progress) | 保留專用圖 | App.vue 進度入口使用 race-lobby/nav-progress；候選與 score 都是柱狀圖，不增加另一組入口。 |
| [`demo-reward`](visual-overhaul-preview.html#color-icon-demo-reward) | 保留專用圖 | 結算內容與 AcquisitionReveal.vue 使用 demo 限定及真實項目／貨幣；一個寶箱不能替代歷程資料。 |
| [`coin`](visual-overhaul-preview.html#color-icon-coin) | 保留專用圖 | Wave3CurrencyStrip.vue／wave3-demo-art.ts 有核准 Wave 3 試玩金幣，不能混同真實付款或通用分數。 |
| [`diamond`](visual-overhaul-preview.html#color-icon-diamond) | 保留專用圖 | Wave3CurrencyStrip.vue／collectible-icons.ts 的 diamond 定向至核准錢包鑽石；保留真實數額及 native 密度。 |
| [`gift`](visual-overhaul-preview.html#color-icon-gift) | 保留專用圖 | StoreActionButton.vue 的兌換裝飾用 CollectibleIcon gift，不換掉核准的 demo 交易狀態。 |

### 帳號、雲端與通用 Dialog

| 候選 | 決定 | 目前使用者與原因 |
| --- | --- | --- |
| [`account`](visual-overhaul-preview.html#color-icon-account) | 不套用 | CloudSavePanel.vue 使用真實 Google 身份、已登入名字與供應商圖；不顯示假帳戶頭像或個人資料連結。 |
| [`cloud`](visual-overhaul-preview.html#color-icon-cloud) | 保留既有 | HistoryPanel.vue cloud 分頁與 CloudSavePanel.vue 摘要共用既有雲圖；同步成功、離線及待處理仍由真實文字與狀態表達。 |
| [`sync`](visual-overhaul-preview.html#color-icon-sync) | 候選 | CloudSavePanel.vue #cloud-sync-now 現有單一同步動作；候選適合作文字前的裝飾，不能做第二個同步按鈕或假進度。 |
| [`upload`](visual-overhaul-preview.html#color-icon-upload) | 已套用衍生 | CloudSavePanel.vue #cloud-import 用 54px／18 CSS px 圖；保留 JSON 匯入、文字及失敗回退。 |
| [`delete`](visual-overhaul-preview.html#color-icon-delete) | 候選 | CloudSavePanel.vue #cloud-delete 是既有危險操作；候選可搭配完整刪除文字，不能取代 ConfirmDialog 的警示及安全預設。 |
| [`back`](visual-overhaul-preview.html#color-icon-back) | 保留既有 | PanelNavButton.vue 統一返回，獨立尖角箭頭配原外形；不能用有方框的候選覆蓋有標籤的 44px 按鈕。 |
| [`cancel`](visual-overhaul-preview.html#color-icon-cancel) | 不套用 | ConfirmDialog.vue #confirm-cancel 是安全預設（返回優先取得焦點），紅色 X 會與危險刪除／關閉混淆。 |
| [`check`](visual-overhaul-preview.html#color-icon-check) | 保留別名 | ModeGalleryHeading.vue 的 done 是確認／完成，不是立即開跑；可及文字與既有已核准光點／勾選維持。CollectibleIcon check 是另一套。 |
| [`chevron-down`](visual-overhaul-preview.html#color-icon-chevron-down) | 保留功能圖 | custom-select.ts、原生 details 的展開狀態由真實 aria 及原生標記表示，不能用固定方塊取代。 |
| [`close`](visual-overhaul-preview.html#color-icon-close) | 保留既有 | PanelNavButton.vue／CloseButton.vue 共用 44px 命中區、明確名稱及強制色回退；不重新嵌套候選深色矩形。 |
| [`error`](visual-overhaul-preview.html#color-icon-error) | 不套用 | Track 下載錯誤、Cloud 重試等頁面靠真實 error 文字與可操作的重試；候選通用符號不能代替詳細資訊。 |
| [`exit`](visual-overhaul-preview.html#color-icon-exit) | 不套用 | RaceOverlay.vue #pause-leave（離開競賽）、CloudSavePanel.vue #cloud-logout（登出）會做不同事。兩者保留清楚文字、確認／狀態。 |
| [`info`](visual-overhaul-preview.html#color-icon-info) | 已套用衍生 | ConfirmDialog.vue 的一般資訊用 96px／32 CSS px，青色不冒充危險警告。 |
| [`lock`](visual-overhaul-preview.html#color-icon-lock) | 保留功能圖 | App.vue .touch-fly-lock 與車庫 locked 在小尺寸仍以原符號／文字呈現；不遮鎖定原因或把 Coming Soon 改成無法理解。 |
| [`new`](visual-overhaul-preview.html#color-icon-new) | 不套用 | App.vue .garage-new-tag 的 NEW 是文字，候選烙入英文；結果 #new-best 亦非同一訊息，保留本地化語意。 |
| [`next`](visual-overhaul-preview.html#color-icon-next) | 保留功能圖 | TrackChooser.vue #track-gallery-next 與 GaragePanel.vue #garage-angle-next 為真實向前瀏覽，保留方向提示、可用狀態及旁邊的共用捲動提示。 |
| [`previous`](visual-overhaul-preview.html#color-icon-previous) | 保留功能圖 | TrackChooser.vue #track-gallery-prev、GaragePanel.vue #garage-angle-prev 為真實返回上一項；候選額外方框會與原 44px 操作面競爭。 |
| [`warning`](visual-overhaul-preview.html#color-icon-warning) | 已套用衍生 | ConfirmDialog.vue danger 與 track-pack-ui.ts 的必須更新警告用既有透明紅色 96px／32 CSS px 圖，保留本地化文字。 |

## 正式共用圖示：35 檔尺寸、來源與雜湊

兩欄雜湊均為 SHA-256 前 12 碼，用於分辨檔案而非發布簽章。所有正式圖示均具 alpha；尺寸依實際檔案及清冊驗證。候選的完整雜湊見[候選清冊](color-followup-manifest.json)。正式檔大多由原有兩張 GPT Image 控制圖描繪，與同名候選並非同一構圖。

| 共用圖示 | 實際 px／設計 CSS px | 候選 SHA-256 | 正式 SHA-256 | 正式素材來源或無同名時的實際用途 |
| --- | --- | --- | --- | --- |
| [`airflow`](../../../public/feature-assets/motorsport-icons/airflow@3x.webp) | 54×54／18 | ef61287884b0 | 889047ed4f02 | 這批候選衍生：`airflow`。 |
| [`audio`](../../../public/feature-assets/motorsport-icons/audio@3x.webp) | 72×72／24 | 2d3e3e6ae022 | 304134b28824 | 這批候選衍生：`audio`。 |
| [`back`](../../../public/feature-assets/motorsport-icons/back@3x.webp) | 72×72／24 | 60502286493b | 9e8b601d61c1 | 原有第 2 張圖第 8 格；不視為同名候選衍生。 |
| [`boost`](../../../public/feature-assets/motorsport-icons/boost@3x.webp) | 66×66／22 | 2e06f8a778eb | 613be27d0d39 | 原有第 2 張圖第 14 格；不視為同名候選衍生。 |
| [`camera`](../../../public/feature-assets/motorsport-icons/camera@3x.webp) | 66×66／22 | 77d6ffffabec | 99aacec772a1 | 原有第 2 張圖第 3 格；不視為同名候選衍生。 |
| [`cars`](../../../public/feature-assets/motorsport-icons/cars@3x.webp) | 72×72／24 | 7c71947d2daa | 06ce0effddf0 | 原有第 1 張圖第 1 格；不視為同名候選衍生。 |
| [`close`](../../../public/feature-assets/motorsport-icons/close@3x.webp) | 72×72／24 | 930d1be1aed2 | 52d94061d105 | 原有第 2 張圖第 7 格；不視為同名候選衍生。 |
| [`cloud`](../../../public/feature-assets/motorsport-icons/cloud@3x.webp) | 72×72／24 | 665d997c718c | d760ca6ae5e0 | 原有第 1 張圖第 16 格；不視為同名候選衍生。 |
| [`collection`](../../../public/feature-assets/motorsport-icons/collection@3x.webp) | 72×72／24 | a6efbd398889 | c2415294141f | 原有第 1 張圖第 7 格；不視為同名候選衍生。 |
| [`daily`](../../../public/feature-assets/motorsport-icons/daily@3x.webp) | 72×72／24 | e4730afefabc | fd0f9dcfd5ad | 原有第 1 張圖第 14 格；不視為同名候選衍生。 |
| [`display`](../../../public/feature-assets/motorsport-icons/display@3x.webp) | 72×72／24 | 533df878d3f1 | 70030da9c4a9 | 這批候選衍生：`display`。 |
| [`done`](../../../public/feature-assets/motorsport-icons/done@3x.webp) | 72×72／24 | 無同名 | 74e228c55c3f | 第 2 張圖；ModeGalleryHeading.vue 結束模式選擇，並非開始比賽。 |
| [`download`](../../../public/feature-assets/motorsport-icons/download@3x.webp) | 54×54／18 | 28bee3ed4342 | 12d170b67ae8 | 原有第 2 張圖第 10 格；不視為同名候選衍生。 |
| [`driving`](../../../public/feature-assets/motorsport-icons/driving@3x.webp) | 72×72／24 | e7472d356fd9 | 24b24a3fb408 | 這批候選衍生：`driving`。 |
| [`effects`](../../../public/feature-assets/motorsport-icons/effects@3x.webp) | 72×72／24 | 89d673a821ec | cb5dbca88fe1 | 原有第 1 張圖第 2 格；不視為同名候選衍生。 |
| [`fly`](../../../public/feature-assets/motorsport-icons/fly@3x.webp) | 66×66／22 | 166c04036841 | df0d4d168604 | 原有第 2 張圖第 15 格；不視為同名候選衍生。 |
| [`history`](../../../public/feature-assets/motorsport-icons/history@3x.webp) | 72×72／24 | 138cd84fbfc3 | 7205b3b04633 | 原有第 1 張圖第 13 格；不視為同名候選衍生。 |
| [`info`](../../../public/feature-assets/motorsport-icons/info@3x.webp) | 96×96／32 | b2426362932e | e91df5f814fc | 這批候選衍生：`info`。 |
| [`inspect`](../../../public/feature-assets/motorsport-icons/inspect@3x.webp) | 72×72／24 | 5af77a8ea158 | a11007a14c4b | 原有第 2 張圖第 12 格；不視為同名候選衍生。 |
| [`language`](../../../public/feature-assets/motorsport-icons/language@3x.webp) | 72×72／24 | 549935953d40 | 4782afd016fc | 這批候選衍生：`language`。 |
| [`medal`](../../../public/feature-assets/motorsport-icons/medal@3x.webp) | 39×39／13 | d59a26cb1210 | e9c665fb387a | 原有第 1 張圖第 5 格；不視為同名候選衍生。 |
| [`missions`](../../../public/feature-assets/motorsport-icons/missions@3x.webp) | 72×72／24 | 32b8bb65479d | d50bc24d8eb6 | 原有第 1 張圖第 8 格；不視為同名候選衍生。 |
| [`nitro`](../../../public/feature-assets/motorsport-icons/nitro@3x.webp) | 66×66／22 | f172346e51d7 | 4e6f39d0a420 | 原有第 2 張圖第 13 格；不視為同名候選衍生。 |
| [`paints`](../../../public/feature-assets/motorsport-icons/paints@3x.webp) | 72×72／24 | dcaa83813fd6 | 2c6702f1c9c8 | 原有第 1 張圖第 3 格；不視為同名候選衍生。 |
| [`pause`](../../../public/feature-assets/motorsport-icons/pause@3x.webp) | 66×66／22 | 4f0dc6cc5a30 | c83fd7ab536d | 原有第 2 張圖第 4 格；不視為同名候選衍生。 |
| [`play`](../../../public/feature-assets/motorsport-icons/play@3x.webp) | 72×72／24 | 無同名 | 9d82072c22aa | 第 2 張圖；App.vue 暫停切換及 RaceOverlay.vue 繼續／下一場，並非 Start 或 retry。 |
| [`reset`](../../../public/feature-assets/motorsport-icons/reset@3x.webp) | 54×54／18 | 無同名 | 6b23942f2619 | 第 2 張圖；App.vue 回到可行駛路面並繼續，不是重新開始比賽。 |
| [`retry`](../../../public/feature-assets/motorsport-icons/retry@3x.webp) | 72×72／24 | 0c04c0c6e15b | b6754fa9cd56 | 原有第 2 張圖第 9 格；不視為同名候選衍生。 |
| [`settings`](../../../public/feature-assets/motorsport-icons/settings@3x.webp) | 66×66／22 | e8a6491a6c43 | 7dcfb1b3c20b | 這批候選衍生：`settings`。 |
| [`shield`](../../../public/feature-assets/motorsport-icons/shield@3x.webp) | 72×72／24 | fcc7f2432393 | 097b9f24bd44 | 原有第 2 張圖第 16 格；不視為同名候選衍生。 |
| [`store`](../../../public/feature-assets/motorsport-icons/store@3x.webp) | 72×72／24 | 56be3a173410 | 231ec7e9bd72 | 原有第 1 張圖第 6 格；不視為同名候選衍生。 |
| [`trophy`](../../../public/feature-assets/motorsport-icons/trophy@3x.webp) | 72×72／24 | 4efeed5eefbe | fe4b896f68e4 | 原有第 1 張圖第 15 格；不視為同名候選衍生。 |
| [`upload`](../../../public/feature-assets/motorsport-icons/upload@3x.webp) | 54×54／18 | cfaa0df83ceb | 755bbfd22906 | 這批候選衍生：`upload`。 |
| [`warning`](../../../public/feature-assets/motorsport-icons/warning@3x.webp) | 96×96／32 | bc4e9dc8b37d | 1e38672ac771 | 這批候選衍生：`warning`。 |
| [`wheel`](../../../public/feature-assets/motorsport-icons/wheel@3x.webp) | 72×72／24 | 無同名 | 00687bb32325 | 第 1 張圖；App.vue 自動加速，不使用 driving 設定分類的同一語意。 |

## 其他套件同名檔案

`collectible-ui` 的動態名稱由 CollectibleIcon.vue、collectible-icons.ts 決定（車庫切換、試玩兌換、收藏分類、教學或存檔面板）；僅存在檔案不代表同名版本曾出現在對應畫面。模式卡由 RaceModeGlyph.vue 讀取獨立的 mode-icons。這些圖檔也比較了尺寸和雜湊，以免因同名被當成候選。

| 名稱 | 套件 | 原有尺寸 | 候選 SHA-256 | 舊／專用 SHA-256 |
| --- | --- | --- | --- | --- |
| [`airflow`](../../../public/feature-assets/collectible-ui/airflow@3x.webp) | collectible-ui | 72×72 | ef61287884b0 | 1955207dc0f3 |
| [`check`](../../../public/feature-assets/collectible-ui/check@3x.webp) | collectible-ui | 72×72 | 3c538154cbc1 | 84a6c92248da |
| [`classic`](../../../public/feature-assets/race-lobby/mode-icons/classic@3x.webp) | mode-icons | 120×120 | 9c62afef1d6e | caf35b5ab8eb |
| [`close`](../../../public/feature-assets/collectible-ui/close@3x.webp) | collectible-ui | 72×72 | 930d1be1aed2 | 8431a57ec23c |
| [`collection`](../../../public/feature-assets/collectible-ui/collection@3x.webp) | collectible-ui | 72×72 | a6efbd398889 | f1807ab03b4b |
| [`effects`](../../../public/feature-assets/collectible-ui/effects@3x.webp) | collectible-ui | 72×72 | 89d673a821ec | 74ecbb1ff55c |
| [`gift`](../../../public/feature-assets/collectible-ui/gift@3x.webp) | collectible-ui | 72×72 | 387416e00b57 | 64a7dce0e906 |
| [`ground`](../../../public/feature-assets/collectible-ui/ground@3x.webp) | collectible-ui | 72×72 | 536bc11216c1 | 8ebfb477a6f0 |
| [`inspect`](../../../public/feature-assets/collectible-ui/inspect@3x.webp) | collectible-ui | 72×72 | 5af77a8ea158 | 54554279216b |
| [`medal`](../../../public/feature-assets/collectible-ui/medal@3x.webp) | collectible-ui | 72×72 | d59a26cb1210 | 28008a238557 |
| [`nitro`](../../../public/feature-assets/collectible-ui/nitro@3x.webp) | collectible-ui | 72×72 | f172346e51d7 | c126b9c2426c |
| [`orbit`](../../../public/feature-assets/collectible-ui/orbit@3x.webp) | collectible-ui | 72×72 | 8ac29f8744d3 | c50c69fccad9 |
| [`pause`](../../../public/feature-assets/collectible-ui/pause@3x.webp) | collectible-ui | 72×72 | 4f0dc6cc5a30 | f28f96cd66f1 |
| [`track`](../../../public/feature-assets/collectible-ui/track@3x.webp) | collectible-ui | 72×72 | 388686da166b | 974868869014 |
| [`wing`](../../../public/feature-assets/collectible-ui/wing@3x.webp) | collectible-ui | 72×72 | 6545fe0e8d51 | 69debd7461d1 |
| [`zoom-in`](../../../public/feature-assets/collectible-ui/zoom-in@3x.webp) | collectible-ui | 72×72 | 0e9f67a5e3e3 | 0449b205f529 |
| [`zoom-out`](../../../public/feature-assets/collectible-ui/zoom-out@3x.webp) | collectible-ui | 72×72 | 395bbea3ffed | fb6e459c0808 |

## 使用者與回退邊界

- 設定、氣流、暫停、相機、雲端、確認和共用返回／關閉的點陣圖透過 MotorsportArtIcon.vue 或相同的已核准圖路徑；已載入才顯示，適用文字／原符號回退。資產檔名不能替代實際的 aria 狀態。
- icons.ts 既有向量按用途保留：方向、踏板、觸控鎖、收合、點擊地圖或進度環本身傳達即時幾何和狀態；GuidePanel.vue、MobileGuide.vue 的操控示意與 RouteMapPreview.vue 的實際 SVG 路線不是裝飾按鈕。若新增彩色裝飾只用已驗證透明 WebP，不新增單色 SVG 充當新美術。
- 逐畫面驗收仍需真實 Chromium 介面桌面、兩種手機方向、平板及摺疊、繁中／英文、強制色彩與阻斷 WebP 讀取；這次圖像比較沒有替代實際 DOM hit-target、顏色對比或實機檢查。


## Final disposition of the eight trials

- Retain the existing Track, Mode, Filter and Details controls. Their route
  previews, real mode glyphs, environment counts or disclosure labels already
  describe the action. An extra universal icon would duplicate or confuse it.
- Do not promote the Guide candidate (art reaches the native canvas' side
  edges and includes an existing plate) or Delete candidate (cyan rim conflicts
  with the destructive action). Keep the current labels and warning flow.
- Promote **Edit touch layout** (72px WebP at 24 CSS px) and **Cloud Sync / Retry**
  (54px WebP at 18 CSS px) using transparent 3× masters and the
  [Polytool provenance](../3x-asset-library/motorsport-secondary-actions/manifest.json).
  Preserve text, intent and live state. Assets are hidden, not substituted
  with empty frames, in Forced Colors or upon decode failure. Seven real
  Chromium interface cases cover desktop, phone portrait/landscape,
  blocked WebP, forced colors, local cloud-state retry and delete cancellation.
  No production-account or physical-device sign-off.
