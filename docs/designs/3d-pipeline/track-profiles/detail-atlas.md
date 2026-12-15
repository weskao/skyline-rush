# 街景細部與里程延伸圖集

這 12 組圖板沿用各地圖原始四張場景的配色、材料和地標。每張有四個新鏡位與施工細節局部圖。四格由左上、右上、左下、右下依序閱讀；公里數是既有路線的參考窗口，不是 AI 圖上的工程測量。

不含東京夜行、海岸公路、霓虹都會、天際螺旋。圖板只存在文件，不進遊戲資產包。

[60 項驗收清單](detail-atlas-acceptance.md)分開計算參考圖、Three.js、Blender、全路段軟體回放與實機驗收。
[12/11 軟體驗收基準](detail-atlas-software-validation-2026-12-11.md)記錄合併後路線複驗、36 組畫質快照及反覆進場量測。

| 賽道 | 遊戲主線 | 建模清單 | Blender 全線校對檔 |
| --- | ---: | --- | --- |
| 峽谷天橋 | 10.000 km | [逐段清單](canyon/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-canyon/canyon-route-layout.blend) |
| 極光山道 | 10.000 km | [逐段清單](aurora/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-aurora/aurora-route-layout.blend) |
| 台北古都 | 10.000 km | [逐段清單](taipei/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-taipei/taipei-route-layout.blend) |
| 山岳鐵道 | 10.000 km | [逐段清單](alpine/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-alpine/alpine-route-layout.blend) |
| 海岸天際 | 10.000 km | [逐段清單](coastal/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-coastal/coastal-route-layout.blend) |
| 星際軌道 | 10.000 km | [逐段清單](cosmic/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-cosmic/cosmic-route-layout.blend) |
| 沙暴裂谷 | 13.949 km | [逐段清單](dune-tempest/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-dune-tempest/dune-tempest-route-layout.blend) |
| 雨林失落神殿 | 12.562 km | [逐段清單](monsoon-ruins/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-ruins-route-layout.blend) |
| 浮空群島 | 16.462 km | [逐段清單](skyfall-archipelago/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-skyfall-archipelago/skyfall-archipelago-route-layout.blend) |
| 熔火天脊 | 15.963 km | [逐段清單](volcanic-crown/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend) |
| 霓虹暴雨都市 | 14.458 km | [逐段清單](stormline-megacity/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-stormline-megacity/stormline-megacity-route-layout.blend) |
| 極地冰原峽谷 | 13.799 km | [逐段清單](frostbite-canyon/TODO.md) | [開啟 .blend](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend) |

## Blender 全線校對檔

12 張賽道各有一份可獨立開啟的全線 `.blend` 校對檔。主線與支線取自遊戲路線；已建好的路側模型保留世界位置，可於各圖 TODO 開啟原檔及查詢重建方式。沙暴裂谷與浮空群島的飛行缺口沒有補面，只用編輯器可見的路徑線標示。材質、程序地形、光影、碰撞與特效仍由遊戲執行，不以校對檔取代，也不增加瀏覽器下載。

這些檔案供逐段對照原圖與修模型，不代表完整重建了所有場景，也不替代遊戲實跑或實機效能驗收。


在專案根目錄執行 `python3 assets-src/verify-track-atlas-layouts.py` 可依序重開並核對 12 張圖的原生 Blender 檔。可加賽道 ID（如 `frostbite-canyon coastal`）只驗指定路線，或用 `--blender <路徑>` 指定 Blender。此步檢查檔案、幾何、擺位與路線，不是 WebGL 或實機測試。若已安裝專案依賴和 Node，可執行 `python3 assets-src/verify-track-atlas-layouts.py --runtime monsoon-ruins volcanic-crown`，追加逐頂點、面、UV 或實例的來源比對。此模式會列出尚未有獨立比對腳本的賽道，不把它們算進來源比對。

近期的可編輯校對檔加上了下列實際遊戲幾何。這些是模型檔的涵蓋範圍，不代表該圖的原圖一致度、動態特效或實機效能已驗收。

- **極地冰原峽谷**：[地形](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-terrain.blend)、[冰面與漆線](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-road.blend)、[三座捷徑冰橋](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-shortcuts.blend)與[拱門、冰晶、主線反光柱](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-landmarks.blend)。主線與終點後 1.5 km 使用原遊戲網格；底層雪谷、冰瀑、冰棚、橋架與路緣保持可分開編輯。
- **霓虹暴雨都市**：[塔樓](../../../../assets-src/track-atlas-stormline-megacity/stormline-runtime-skyline.blend)與[兩座實心甲板和警示柱](../../../../assets-src/track-atlas-stormline-megacity/stormline-runtime-shortcuts.blend)。第三條捷徑仍只有飛行導線。
- **熔火天脊**：[火山口與熔岩湖](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-crater.blend)。原檔保留岩壁頂點色和湖面的實際位置，熔岩動畫由遊戲執行。
- **山岳鐵道**：[齒軌列車](../../../../assets-src/track-atlas-alpine/alpine-runtime-rack-train.blend)。有限賽道列車沿實際齒軌運行；切換賽道或低畫質時釋放列車幾何緩衝，返回可重用。
- **浮空群島及沙暴裂谷**：草皮與砂岩以原頂點色呈現，重開校對檔驗證三條與一條飛行空缺未鋪面。


## 第一輪遊戲實作

- 改用里程分段的既有半球補光；切換到明確指定的天候、Endless 或非支援地圖會恢復原本外觀。概念圖不進執行時或下載包。
- 台北、山岳、海岸天際、星際的既有地標使用相同基礎幾何及材質；細節仍由原本的靜態合批流程處理，不放大地標包圍盒。無道路、車輛、碰撞或鏡頭規則變動。
- 雨林及浮空群島的瀑布維持岩壁固定接點，靠共享著色器往下流動。熔火天脊則以同一火焰著色器供展示和賽道使用。水、火均保留深度測試，不寫入深度；減少動態時停在可辨識的靜態狀態。
- 軟體 WebGL 小場景使用同一鏡位對照舊材質和新材質：兩者都是 3 次 draw、38 個三角形；前方測試車身像素不變，遠景水火確實動起來，減少動態時回到相同定格。此結果不是全地圖效能量測。
- 六個地標的合批後 draw 上限沒有提高。完整逐里程畫面比對、實體手機溫升與剩餘 Blender 模型各列在該圖的 TODO，沒有當作已完成。

## 第二輪：Blender 地標與道路細件

12 張地圖均交付四站、共 48 個可編輯的 Blender 模組，按圖板分段串接到 Three.js。可在各圖 TODO 找到 .blend、重建腳本與素材清冊；其餘建築、地形、道路及特效精修依然未勾完。

- 原型與 GLB 不載入外部貼圖。中、高畫質共用同一組幾何和材質，鏡頭附近一次只啟用一站，最多兩個材質繪製批次。低畫質、載入錯誤或無合適地面時沿用原程序場景。
- 路線鄰近測試會納入附近地面支路與空中支線。模組限制在路外安全餘量內；不修改車輛、路面、飛行及撞擊物理。可用地表會對齊既有地形，低畫質不要求下載模型。
- 驗證：`node scripts/write-track-atlas-manifest.mjs --check`、`node --test tests/track-atlas*.test.js`。以本機 Chrome 執行 `node scripts/verify-track-atlas-browser.mjs` 可核對四站是否入鏡、車輛畫面狀態與同鏡位 draw calls；設 `ATLAS_CAPTURE_DIR` 可保存畫面。固定鏡位證據不能代替全路段動態遮擋／穿模驗收與實機散熱測試。

## 第三輪：逐圖修正程序景和動畫

各圖 TODO 記有本輪的細化項目：砂岩岩層、覆雪杉木、World Tour 分段地物、橫風沙塵、瀑霧、浮島地層、岩漿火星、濕地反光與冰面。沿用既有物件批次或原路面材質，未新增渲染路徑，也沒有調整碰撞或賽道拓撲。

## 第四輪：近景道路表面與路外地標

峽谷、極光、台北、山岳、海岸天際和星際共用一支中高畫質路面程式，透過參數呈現各自的砂塵、霜白、沾濕路肩或面板拼縫。沿用原本路面、材質與繪製次數，沒有增加貼圖下載。低畫質、Endless 模式及排除的四張圖保留原渲染設定。軟體 WebGL 材質對照中，六個樣式都確實改變畫面，繪製均維持 1 → 1；切回東京時像素與原材質一致。

浮空群島和熔火天脊的路外細件若落在較低的地形，會往道路視線抬高，並以原 GLB 材質合併底座接回地表。保留最多兩個材質批次，不改路面碰撞、捷徑或飛行路線。固定相機抽驗仍不取代實機及全段逐幀驗收。

## 第五輪：逐里程驗證與幾何重用

- GLB 解析結果最多保留兩個閒置地圖。賽道上的模型只在首次接近該站時建立補強基座；同一趟返回該站會重用原幾何，離開地圖或切到低畫質則釋放場景副本。外觀、碰撞及繪製上限不變。
- `ATLAS_SWEEP_M=250 ATLAS_SWEEP_ONLY=1 node scripts/verify-track-atlas-browser.mjs` 沿主線每 250 公尺取一個遊戲鏡位，也額外抽取地標前、路段邊緣與終點前。將 `ATLAS_VIEW` 設為 `portrait` 或 `landscape` 可測手機比例；加上 `ATLAS_ALTITUDE=9` 可測飛行視野以及有路線圖的飛行岔路。結果記下玩家在鏡頭中的位置、地標畫面差異和 draw calls。
- 這是用實際遊戲渲染器的定點抽樣，不代表連續駕駛、碰撞、每個鏡頭模式、參考圖相似度或實體手機效能驗收。報告若沒有載入任何地標，不會視為遮擋檢查通過。

## 第六輪：風雪、浪花、遠雷與濕石

- 極光與冰原沿用同一雪花網格；加入側風吹移和不同落速，觸控、低畫質只更新可見的 60 個粒子。海岸天際以共享材質及合批描繪向岸推進的碎浪，低畫質省略、減少動態時定格。雨林的濕石和苔痕烘在原不透明造型，不增加 draw calls。
- 霓虹暴雨都市的遠雷只在高畫質的終段視線出現，減少動態或關閉特效時不顯示；未加場景燈。局部軟體 WebGL 同鏡位 45 次繪製，閃電峰值 46 次，效果關閉時回到原本 45 次。
- 加上 `ATLAS_MASK_CAR=1` 可用同一鏡位同時比對隱藏地標和隱藏玩家的渲染，分辨地標遮掉車身還是只改變背景。峽谷天橋的 19 個桌面抽樣中，12 個有地標的鏡位未檢出車身像素因地標消失；此數字只涵蓋這次抽檢。
- 加上 `ATLAS_FULL_CAR=1` 會逐個鏡位比對獨立車身輪廓和完整場景的深度測試，涵蓋地形與場景物件，不限四個地標。腳本會先用實際 WebGL 驗證全遮／不遮兩種狀況。這個探針只檢查已入鏡的車身，不代表所有鏡頭或透明特效均已驗收，也不會進入正式遊戲。
- 全車直式掃描每張圖使用自己的 WebGL 頁面，先以起跑姿勢初始化，再等候第一個地標實際出現；沒有地標畫面仍判作未通過。台北古都、山岳鐵道、海岸天際及星際軌道的 +9 m 直式重測共 64 個鏡位，四圖地標皆載入，車身遮擋未超過門檻。
- 390×844 直式追車鏡頭的首站抽驗：12 張圖的中、高畫質皆掛載且首站入鏡，低畫質不掛載，36 組軟體 WebGL 抽樣零錯誤。海岸天際、星際軌道、沙暴裂谷、雨林失落神殿與熔火天脊優先選用前方 145 m 既有安全候選點，保留 85 m 備援。僅驗證起跑區與載入，不是全程美術或實機效能驗收。

- 若要獨立檢查固定場景在車道上是否擋住車身，將 `ATLAS_SCENERY_ONLY=1` 與 `ATLAS_FULL_CAR=1` 一起啟用。只在遮擋量測時隱藏一般道路車流；正常畫面、輪胎探測及碰撞仍照原流程。
- 核對沙暴裂谷的短程實跑，可用 `ATLAS_DUNE_DRIVE=1 ATLAS_VIEW=portrait node scripts/verify-track-atlas-browser.mjs`；另將畫面切為 `landscape` 可重播同一飛行支線。腳本走實際比賽步進，用實際相機投影車體與車輪，並檢查能否出彎接回檢查點。此檢查只有起飛窗口，不是全路段實跑。

- `ATLAS_CHECK_GROUND=1 ATLAS_SWEEP_M=350 ATLAS_SWEEP_ONLY=1 node scripts/verify-track-atlas-browser.mjs` 檢查地面鏡位：從每顆車輪的輪心上方 7.5–55 cm 探測可見道路和地形。峽谷天橋、台北古都與熔火天脊共 89 個地面鏡位、356 次探測，未見地面穿到輪心上方。此檢查只找明顯陷入地表的情況，不等於真實輪胎接觸或碰撞回歸。

- 地面抽檢可另設 `ATLAS_SWEEP_LANE_M=-8` 或 `8`，在左、右車道分開檢查，而不是只看道路中心。結果記下實際橫向偏移；可用 `ATLAS_VIEW=landscape` 搭配橫向手機鏡頭。

- 峽谷天橋的全程實跑：`ATLAS_CANYON_FULL_DRIVE=1 ATLAS_VIEW=landscape ATLAS_QUALITY=high node scripts/verify-track-atlas-browser.mjs canyon`；直式支線另加 `ATLAS_CANYON_ROUTE=shortcut ATLAS_VIEW=portrait`。從起跑至 10 km 的原始物理不跳里程，檢查主線和 500 m 空中支線的車輪、車身深度及四個地標。抓圖比較暫停光暈、鏡頭濾鏡與有意的幽靈透明效果，只查實體深度；不改正常遊戲呈現，也不代表美術或實機驗收。

- 極光山道同樣可用 `ATLAS_AURORA_FULL_DRIVE=1 ATLAS_VIEW=landscape ATLAS_QUALITY=high node scripts/verify-track-atlas-browser.mjs aurora`重播；直式支線加 `ATLAS_AURORA_ROUTE=shortcut ATLAS_VIEW=portrait`。額外在防雪廊兩端及飛行支線加密取樣。

- World Tour 的完整視覺回放使用 `ATLAS_TOUR_DRIVE=cosmic ATLAS_VIEW=landscape ATLAS_QUALITY=high node scripts/verify-track-atlas-browser.mjs cosmic`；直式支線加 `ATLAS_TOUR_ROUTE=shortcut ATLAS_VIEW=portrait`。同一指令支援 `taipei`、`alpine` 和 `coastal`，不支援排除的地圖。回放由原物理連續行駛，車身深度抽樣和地面探針不等於手機效能。

- 量測賽道主線的完整回放使用 `ATLAS_MEASURED_DRIVE=monsoon-ruins ATLAS_VIEW=landscape ATLAS_QUALITY=high node scripts/verify-track-atlas-browser.mjs monsoon-ruins`。有原版高架捷徑的地圖加 `ATLAS_MEASURED_ROUTE=shortcut ATLAS_VIEW=portrait`，逐一核對每段捷徑跨越距離。沙暴裂谷與浮空群島的飛行邊使用 `ATLAS_MEASURED_ROUTE=flight`；以正常的轉向與飛行控制選線，核對各空缺中的車身高度及終點事件，不把較短的飛行里程誤判為未完賽。

- 雨林失落神殿與極地冰原峽谷以橫式主線、直式三段捷徑跑到各自終點。四次回放共 2,304 次輪心探測零穿入，四站皆載入。全程畫面抽驗與參考美術／實機驗收分開。

- 沙暴裂谷、浮空群島已從起點跑完主線及飛行路線，合計 2,484 次輪心探測零穿入。每次四站地標皆載入；只有軟體 WebGL 驗收通過，未代替美術比對或手機測試。

- 熔火天脊與霓虹暴雨都市以橫式主線與直式三段捷徑各跑到終點，共 2,580 次輪心探測零穿入。兩圖合計四次回放未見墜落、碰撞或 WebGL 錯誤，分別保留各四站地標。至此 12 張圖均已有全程軟體視覺回放；實機、原圖比對及完整 Blender 重建仍是不同驗收項目。

## 代表鏡位對照
[十二條原圖比對的差異與下一組鏡位](detail-atlas-visual-review.md)以 48 個實際鏡位標記各賽道優先項，分開記錄原圖構圖與硬體驗收。

本機 SwiftShader 高畫質抽驗 12 張圖、每圖四站：48 站的地標都入鏡，每站地標本身增加 1–2 次繪製；地標遮罩未改變車身中心，未報 WebGL 錯誤。這是路段起點附近的代表性鏡位，不是每一處都和原圖使用完全一樣的鏡頭，也不能證明美術完成。另以各圖 TODO 的精修座標重拍重要地標。可透過 `ATLAS_QUALITY=high ATLAS_CAPTURE_DIR=<dir> node scripts/verify-track-atlas-browser.mjs` 重建抽樣圖及各站 JSON。

2026-12-15 在 `c6e30af2` 以 Playwright 本機 Chrome 重跑，屬 `local-chromium` 證據類別，GPU 後端未記錄；截圖只存本機，未提交。

- **四站抽驗**（中畫質，桌面 640×360）：11 張圖通過，每圖四站地標掛載並入鏡，繪製增加 1–2 次，零錯誤。
  - **浮空群島未通過**：第 1–3 站地標不在視錐內（`inFrustum:false`），畫面可見道路與島嶼，但地標沒有入鏡。同一指令在 SwiftShader 上全部入鏡，所以本機 Chrome 的鏡位或地標包圍體需另查。
  - **浮空群島第 1 站補查**（桌面 640×360、DPR 1、固定種子 12345）：保留全部 426 次選點，36 次包圍盒進入視錐；6 次可做像素隔離的畫面雖各有 1 次地標繪製，但沒有地標像素出現。2.224／2.284 km 兩個追車位置，下層岩台上的地標有正常落座；兩個畫面的包圍盒各採 125 條射線，均由上層實際賽道路面先擋住。不能把這個失敗歸咎於 GPU，其他站原因仍未確認。可加 `ATLAS_STATION_TRIALS=1 ATLAS_RNG_SEED=12345 ATLAS_CAPTURE_DIR=<dir>` 保留每次選點的相機、包圍盒、繪製與像素比較；不改通過門檻或遊戲相機。
- **每 250 m 掃描**（`ATLAS_SWEEP_M=250 ATLAS_SWEEP_ONLY=1`）：12 張圖都零失敗，每張的四站地標皆曾掛載；此掃描未驗證地標是否入鏡。
  - 共 52–75 個取樣點，每圖最多 297–416 次繪製。
- **動態**（高畫質，種子 12345，同一固定鏡位相隔 3 秒，比對門檻 2%）：極光、宇宙、季風、熔火的景物有明顯變化。
  - 峽谷、沙暴、浮空群島在所拍鏡位只有邊緣次像素抖動，看不出景物動畫。
  - 未測減少動態（`ATLAS_MOTION=reduce`）。
- **未涵蓋**：東京、海岸、霓虹、螺旋、港灣不在 `TRACK_DETAIL_STATIONS`，這支腳本拍不到；海岸只接受終點後的固定鏡位。

以上任何一項都不改變驗收表的「Three.js 畫面」計數。

可用下列指令把原圖、細部圖板與同里程的遊戲截圖做成三欄對照。需安裝 Python Pillow；預設產生 12 張圖，可在指令末尾指定賽道 ID。填入**實際截圖所用的提交**，不可用工作區後來的 HEAD 代替。

```sh
python3 scripts/build-track-atlas-comparison.py \
  --capture .atlas-captures --output .atlas-comparison --commit "$(git rev-parse --short HEAD)"
```

若任一站未掛載地標、缺檔或 WebGL 報錯，指令會回報，不把缺少證據當作通過。畫面依相同里程區段排列，並非同一支鏡頭或實機畫質證據。加上 `ATLAS_STATION_SOLO=1` 可拍只有玩家車、沒有對手與交通的四站對照，適用於看路面和景物。圖板分開標記地標起點與實際鏡位里程；單車照片不能代替含交通的連續比賽。

### 指定里程的固定鏡位

```sh
ATLAS_FIXED_M=90,3400 ATLAS_QUALITY=high ATLAS_VIEW=landscape \
  ATLAS_CAPTURE_DIR=.atlas-cosmic node scripts/verify-track-atlas-browser.mjs cosmic
```

固定模式只取一張賽道的指定主線里程。可在兩個提交用相同畫質、視窗、`ATLAS_SWEEP_LANE_M` 和 `ATLAS_ALTITUDE` 重拍；輸出 PNG 和 `fixed-poses.json`，其中有四輪探測、車身深度及單幀繪製資料。它不操作車輛跑完整賽道，也不能代替飛行捷徑或實機驗收。加上 `ATLAS_FIXED_CAMERA=cockpit` 可用遊戲的第一人稱鏡頭重拍；在駕駛位看不到完整車身，所以 JSON 將車身深度記為 `null`，仍會執行輪心與 WebGL 檢查。

同鏡位 A/B 可加 `ATLAS_RNG_SEED=2012298317`。它只讓測試頁面的隨機序列可重播（無號 32 位十進位整數），不改正式遊戲，省略時保留現有行為。固定鏡位、實跑、渲染預算及重進報告會記錄所選的 `rngSeed`；比較時也要固定時鐘、視窗、畫質及鏡頭。相同種子不保證不同裝置的像素相同。

### 隨連續實跑拍起跳、飛越與落地

```sh
ATLAS_CANYON_FULL_DRIVE=1 ATLAS_CANYON_ROUTE=road ATLAS_QUALITY=high ATLAS_VIEW=landscape \
  ATLAS_DRIVE_PHOTO_M=3430,3700,3780,3860 ATLAS_CAPTURE_DIR=.atlas-canyon-flight \
  node scripts/verify-track-atlas-browser.mjs canyon
```

指定的是玩家里程門檻。腳本從起跑連續步進，首次跨過門檻即保存實際畫面，記錄輸出檔名、實際里程和離地高度；圖形賽道另記邊段及局部里程。沒有跳轉車輛，也不會把輪心遮罩當彩色截圖。它只適用全線回放；量測效能時不要開啟這些額外拍照影格。

## 軟體 WebGL 繪圖成本抽樣

[12 條賽道、三種畫質的抽樣基準](detail-atlas-render-baseline.md)記錄場景的繪製及三角面。這是標明提交的軟體測點，不代表實機效能。

```sh
ATLAS_RENDER_BUDGET=1 ATLAS_SOFTWARE_WEBGL=1 ATLAS_VIEW=landscape \
  ATLAS_CAPTURE_DIR=.atlas-budget node scripts/verify-track-atlas-browser.mjs
```

預設抽樣 12 條路線；在指令後加上 `canyon coastal` 可只跑指定賽道。每條路線取第 1 站附近的低、中、高畫質各一個靜態畫面。中、高畫質會先確認地標已載入並進入鏡頭；低畫質確認未載入地標。各畫質的報告保留實際車輛里程，鏡位不一定完全相同。

輸出的 `render-budgets.json` 記錄 CSS 視窗尺寸、DPR、draw calls、三角形、貼圖及幾何數量，以及 WebGL 錯誤。這是單幀場景成本的抽樣，不是全路段峰值、GPU 記憶體、FPS 或實機溫度；不能替代下方實機驗收。此模式不能與定距掃描或駕駛回放合用。

以相同固定鏡位比較環境動畫時，分別設定 `ATLAS_MOTION=no-preference` 與 `ATLAS_MOTION=reduce`，同模式再各取 `ATLAS_FIXED_TIME_OFFSET_S=0` 和 `12`。每組用不同的 `ATLAS_CAPTURE_DIR`。時間偏移只改渲染時鐘，不推進車輛或重新擺位。PNG 保存遊戲正常畫面，車身深度遮罩只寫入 JSON，不覆蓋畫面；固定鏡位仍不代表實跑或實機結果。

四份資料取自同一提交後，可由 [固定鏡位動態比對工具](../../../../scripts/compare-track-atlas-motion.py) 一次核對。下列目錄依序是正常 0 秒、正常 12 秒、減少動態 0 秒及減少動態 12 秒；每份固定鏡位錄製需加 `ATLAS_DEPTH_METHOD=direct`：

```sh
python3 scripts/compare-track-atlas-motion.py \
  --normal captures/normal-0 captures/normal-12 \
  --reduced captures/reduced-0 captures/reduced-12 \
  --output captures/motion.json --require-reduced-still
```

鏡位、畫質、里程、視窗或時鐘不一致時不產出結論；任何輪心或 WebGL 異常也會拒絕。輸出逐點列出全畫面與上半部的色差像素，終點後截圖保留離終點的距離。只有預期畫面完全止動時才加 `--require-reduced-still`；沒有像素變化不代表動態遺失，仍需看該鏡位是否能見到指定的動態物件。這不是全線回放、原畫吻合或實機測速。

### 全線回放的繪製峰值

極地冰原峽谷的裂谷霧片維持相同畫面（12 組中低高同鏡位逐像素一致），把每片雙面透明平面改為一次繪製。與 `c7eef4a` 配對的 13.799 km 實跑，draw calls p95 橫式高畫質 208 → 205、直式中畫質減少動態 196 → 193；峰值分別 217 → 211、209 → 203。64 個採樣少 1–6 次繪製、80–480 個提交三角面，另 323 個計數不變。另調整原路面霜白與藍冰的對比，不增加繪製或貼圖；兩者的逐點證據分列於[冰原峽谷 TODO](frostbite-canyon/TODO.md)。

在完整回放指令加入 `ATLAS_DRIVE_BUDGET=1`，會在可選截圖的車身深度遮罩與一般遮擋探測前，記錄該遊戲畫面的繪製、三角面、貼圖與幾何數，輸出 p50、p95、峰值及峰值里程。設 `ATLAS_CAPTURE_DIR` 可保留逐點數據。離散影格的分位數不是硬體幀時間，兩個版本須用相同路線、畫質與視窗重跑。

可加 `ATLAS_DEPTH_METHOD=direct` 以直接 WebGL 深度比較車身可見度，支援完整賽事回放與定距追車鏡位（含終點後）。先用同一鏡位在離屏目標畫純白車身，再先寫入不透明景物深度、接著畫車身做比較。它不讀光暈、抗鋸齒或色調映射後的色差，且啟動時會用同一深度流程確認無遮擋時白色車身全可見、實體擋板在前時全遮住。報告的 `depthMethod` 欄標記 `direct` 或 `color`；比較前後數字時要使用同一方法。這是軟體驗收工具，不改遊戲視角、道路、即時效果或車輛物理。 定距的正常畫面 PNG 照常保存；只有 `fixed-poses.json` 的 `depth` 改用此方法，並標記 `depthMethod: "direct"`。預設仍使用原色彩估算。駕駛位鏡頭看不到車身，不支援直接深度。

另加 `ATLAS_TRANSPARENT_CAR=1` 只在完整 direct 回放記錄透明物件對不透明可見車身的影響。保持同一影格與鏡位，在離屏畫面比較外部透明物件有／無（保留車輛自帶透明材質）；JSON 的 `overlaySamples` 按里程列出可見車身像素、單色道差至少 12／48 的像素數與最大色差。它在啟動時用不寫深度的半透明前景色板驗證：不會造成實體遮擋，卻能量出色差。差異也可能是反光或微弱特效，需配合該里程畫面判讀。此探針不包含四周全鏡位、後製光暈或混合材質物件，不能取代實機和美術驗收。

海岸天際直式中畫質以相同飛行支線各跑正常／減少動態一次，各取樣 153 幀（26 幀在空中）。正常動態在 4.504 km 測得 532／9,382 像素的強色差；減少動態 153 幀都沒有達 12 的色差。強色差和實體深度另計，不把局部採樣當作全圖通過。

以冰原主線的軟體回放為例，171 個實車鏡位的繪製 p50 為 149、p95 為 181，峰值 192 次出現在 5.680 km。這有助於定位型態較重的路段，不是手機效能或過熱結論。 冰壁改版 `167143b` 另以高畫質橫式重跑 167 個鏡位並保存六張截圖。9.590 km 的繪製不再誤含截圖遮罩，該點為 137 次；全程峰值為 5.622 km 的 192 次。六張遊戲截圖、車身遮擋與 668 次輪心結果都與改統計前相同。
雨林失落神殿主線基準（`79259a4`，高畫質、橫式、SwiftShader）：155 個影格，繪製 p50／p95／峰值 229／281／309（峰值 2.105 km）；三角面 145,087／212,263／222,113（峰值 6.623 km）。620 次輪心探測無穿入、跌落、碰撞或 WebGL 錯誤。這組數值取在雨線裁切前，不代表後續提交或手機。
同路線在雨線裁切、陰雨日光、地表著色和入口門楣整合後（`cf188e4` 的雨林遊戲程式），繪製 p50／p95／峰值為 222／278／307，三角面三個分位數與峰值同上；車身遮擋上限維持 1.5%。直式三段捷徑亦跑完 12.562 km，兩種鏡頭共 1,048 次輪心探測零穿入，無碰撞、墜落或 WebGL 錯誤。

現在可用低畫質完整回放：加入 `ATLAS_QUALITY=low` 和 `ATLAS_DRIVE_BUDGET=1`。低畫質不等待或掛載四個圖集地標；仍從同一正式起跑格出發，驗收完賽、輪心、遮擋與捷徑。中高畫質仍要求四站全部經過。這裡是 SwiftShader 下的完整競賽路線採樣，不是每一呈現幀、實機幀率、GPU 記憶體位元組或手機溫度。基準為 `b009655` 的遊戲內容，使用更新後的測試工具：

- 星際軌道主線：10.000 km，138 個畫面採樣、552 次輪心探測；draw calls p50／p95／峰值為 196／212／220。
- 雨林失落神殿主線：12.562 km，155 個畫面採樣、620 次輪心探測；draw calls p50／p95／峰值為 218／271／302。
- 峽谷天橋捷徑：10.000 km，183 個畫面採樣、448 次輪心探測；draw calls p50／p95／峰值為 150／160／178。

十二張低畫質主線實測（同一軟體 WebGL 環境、同一橫式視窗、減少動態）全部完成；不掛載細部地標，合計 7,720 次輪心探測無穿入、碰撞、墜落或 WebGL／頁面錯誤。遊戲內容以 `b009655` 為比較基準，使用已合入的低畫質全線量測工具。不等於真機幀率、溫升或不同裝置的等級排序。

| 賽道 | 距離 | 採樣鏡位 | draw calls p50／p95／峰值 |
| --- | ---: | ---: | ---: |
| 峽谷天橋 | 10.000 km | 165 | 151／173／178 |
| 極光山道 | 10.000 km | 137 | 151／168／172 |
| 台北古都 | 10.000 km | 161 | 257／288／305 |
| 山岳鐵道 | 10.000 km | 179 | 212／234／242 |
| 海岸天際 | 10.000 km | 136 | 205／223／232 |
| 星際軌道 | 10.000 km | 138 | 196／212／220 |
| 沙暴裂谷 | 13.949 km | 171 | 167／184／189 |
| 雨林失落神殿 | 12.562 km | 155 | 218／271／302 |
| 浮空群島 | 16.462 km | 198 | 143／163／171 |
| 熔火天脊 | 15.963 km | 192 | 175／191／199 |
| 霓虹暴雨都市 | 14.458 km | 176 | 206／262／276 |
| 極地冰原峽谷 | 13.799 km | 167 | 158／189／197 |

### 重進賽道與資源釋放

```sh
ATLAS_RENDER_REENTRY=1 ATLAS_SOFTWARE_WEBGL=1 ATLAS_VIEW=landscape ATLAS_QUALITY=high \
  ATLAS_CAPTURE_DIR=.atlas-reentry node scripts/verify-track-atlas-browser.mjs \
  monsoon-ruins volcanic-crown stormline-megacity taipei
```

同一個瀏覽器頁面依指定順序進入賽道三輪，不重新建立 WebGL Context。第一輪暖快取；`render-reentry.json` 保留三輪的數量，並列出後兩輪相同里程的幾何與貼圖差值。`ATLAS_QUALITY` 可設為 `low`、`medium` 或 `high`。低畫質應不掛載細部地標；中、高畫質要求地標已掛載且入鏡。同路段、同畫質才能比對；取樣無效或里程不同時，差值為 `null`。無法比對或暖快取計數上升時，指令會失敗並保留報告；這不是把每個差異直接判成記憶體洩漏。這是資源**數量**，不是 GPU 記憶體位元組、幀率或手機溫度。

全圖重進抽查（`1e86195`，高畫質、390 × 844 直式、減少動態、SwiftShader）：12 條賽道依同一順序進場三輪，共 36 次。第三輪對第二輪每條賽道的第一站均在相同里程載入且可見，12 條的幾何與貼圖計數差皆為 0，無 WebGL 或頁面錯誤。同樣流程在 `1fd5d9c` 以中畫質再測 36 次，12 條第三輪與第二輪的幾何及貼圖計數差也都是 0，36 次皆看得到首站、無 WebGL 或頁面錯誤。低畫質在 `12dcd8e` 的遊戲場景重複此流程，36 次都未掛載細部地標，也沒有 WebGL 或頁面錯誤；同里程 12 組暖快取比較的幾何與貼圖計數差也全部為 0。三種畫質共 108 次入場，只核對暖快取資源數量，實機幀時間及溫升仍另驗。

2026-12-12 台北時間，在冰原階地版 `0ed1e78` 重跑同一個 390 × 844 直式瀏覽器頁面的 12 圖重進流程，高、低畫質各三輪，共 72 次入場。低畫質皆未掛載細部地標；高畫質 36 次首站均載入且入鏡。兩種畫質合計 24 組暖快取對照，幾何及貼圖計數的差值都是 0，沒有 WebGL 或頁面錯誤。尚不是實機 FPS、溫度或 GPU 記憶體用量。 後續 `f57a7ab` 另抽雨林及冰原的高、低畫質，共 12 次入場；四組暖快取比較也都是 0。

雨林、熔火及暴雨這三座場景離開時，保留 CPU 端地形與材質，將場景群組移出預熱樹並釋放 GPU 幾何／實例緩衝，避免切換時重新預熱剛卸載的舊賽道。同一賽道重跑或切畫質不清空。兩輪相同的軟體鏡位中，切回台北的幾何資源由 1,710 降至 475，維持 345 次繪製及相同圖像與車身深度；沒有實機溫度或記憶體位元組結論。

## 實機驗收

用同一裝置、瀏覽器、畫質、FPS 上限與賽道路線，分別跑 `develop` 和本分支。用現有 [效能量測方式](../../../performance/README.md) 的 `?perf=deep&seed=12345` 保存 draw calls、三角形和 p95 幀間隔。須實際駕駛，包含彎道、跳台、落地、支線與重進賽道；軟體 WebGL 的靜止測點只用來定位畫面問題，不用來推斷手機散熱。

## GLB 載入大小

山岳、海岸天際、星際、暴雨都市和台北的五個 GLB 用既有 Meshopt 解碼器無損包裝，合計約 1.84 MB → 0.60 MB；即使另加 gzip，合計約 234 KB → 156 KB。只採用對兩種傳輸都更小的候選。打包前後核對材質、節點、頂點、法線、顏色、三角面和繞序；不量化，也不更動繪製批次、碰撞、原 Blender 檔或既有低畫質不下載的規則。

從 Blender 重匯出後，在專案根目錄執行 `node scripts/compress-track-atlas-glb.mjs --write`，再跑 `node scripts/write-track-atlas-manifest.mjs` 更新離線資產的校驗資料。拿掉 `--write` 只會檢視大小，不寫檔。

## 從遊戲幾何回存的 Blender 原檔

以下原檔是可編輯的賽道施工資料，和上方「四站地標 GLB」用途不同。它們擷取指定範圍的實際幾何、頂點色與擺位，不新增遊戲下載，也不代表整張地圖已完成 Blender 建模。重建單件時請依該資料夾的說明；其他模型的缺項仍以各圖 TODO 為準。

`a0481c6` 重新開啟 12 條賽道的可攜全線校對檔，另完成 35 項與實際遊戲幾何、擺位、材質色、UV 或索引的對照。雨林三組點控共 15,051 個實例，已重新匯出遊戲中的樹幹、樹冠與頂葉位置。可用 `python3 assets-src/verify-track-atlas-layouts.py --runtime` 重跑；即時 VFX 與實機效能不包含在這項驗證。

| 賽道 | 可編輯原檔 | 範圍 |
| --- | --- | --- |
| 峽谷天橋 | [斷橋與谷地](../../../../assets-src/track-atlas-canyon/canyon-runtime-bridge-ravine.blend)、[髮夾彎護欄端頭](../../../../assets-src/track-atlas-canyon/canyon-runtime-hairpin-shoulder.blend)、[終點岩台](../../../../assets-src/track-atlas-canyon/canyon-runtime-mesa-sweep.blend)、[層狀遠景砂岩](../../../../assets-src/track-atlas-canyon/canyon-runtime-escarpment.blend)、[起點岩切與坡腳](../../../../assets-src/track-atlas-canyon/canyon-runtime-entry-cut.blend)、[髮夾彎排水槽](../../../../assets-src/track-atlas-canyon/canyon-runtime-runoff.blend)、[終點右側崖壁](../../../../assets-src/track-atlas-canyon/canyon-runtime-finish-shelf.blend) | 橋墩、斷梁、谷壁和谷底 |
| 極光山道 | [雪崖](../../../../assets-src/track-atlas-aurora/aurora-escarpment.blend)、[防雪廊](../../../../assets-src/track-atlas-aurora/aurora-runtime-gallery.blend)、[湖側冰雪路緣](../../../../assets-src/track-atlas-aurora/aurora-runtime-lake-rim.blend) | 共用雪崖、16 跨防雪廊與 34 件接地的冰雪路緣 |
| 台北古都 | [總統府騎樓](../../../../assets-src/track-atlas-taipei/taipei-runtime-office.blend)、[承恩門](../../../../assets-src/track-atlas-taipei/taipei-runtime-gate.blend)、[廟口](../../../../assets-src/track-atlas-taipei/taipei-runtime-temple.blend)、[河堤與水面](../../../../assets-src/track-atlas-taipei/taipei-runtime-riverbank.blend)、[燈籠攤架](../../../../assets-src/track-atlas-taipei/taipei-runtime-market-stalls.blend) | 總統府、承恩門、廟口、河堤與燈籠攤架 |
| 山岳鐵道 | [花崗岩擋牆](../../../../assets-src/track-atlas-alpine/alpine-runtime-granite.blend)、[坡面雪柵](../../../../assets-src/track-atlas-alpine/alpine-runtime-snowbreaks.blend)、[齒軌道床](../../../../assets-src/track-atlas-alpine/alpine-runtime-rack-bed.blend)、[側置防雪廊](../../../../assets-src/track-atlas-alpine/alpine-runtime-rack-gallery.blend)、[雙端洞口](../../../../assets-src/track-atlas-alpine/alpine-runtime-rack-portals.blend) | 花崗岩牆、坡面雪柵、連續齒軌、12 跨防雪廊與兩端的石造洞口 |
| 海岸天際 | [燈塔、迎風岬與背風灣](../../../../assets-src/track-atlas-coastal/coastal-headland-bay-race.blend)、[海堤伸縮縫與排水孔](../../../../assets-src/track-atlas-coastal/coastal-runtime-seawall.blend) | 燈塔視線、雙側地形及終點後緩衝 |
| 星際軌道 | [軌道站外殼](../../../../assets-src/track-atlas-cosmic/cosmic-orbital-shell.blend)、[對接門](../../../../assets-src/track-atlas-cosmic/cosmic-docking-frames.blend)、[超光速通道](../../../../assets-src/track-atlas-cosmic/cosmic-runtime-hyperdrive.blend)、[飛行段雙面閘](../../../../assets-src/track-atlas-cosmic/cosmic-runtime-flight-gate.blend) | 軌道站外牆、對接門、曲線通道及雙面飛行閘 |
| 沙暴裂谷 | [砂岩鰭](../../../../assets-src/track-atlas-dune-tempest/dune-tempest-runtime-fins.blend)、[擋砂護牆](../../../../assets-src/track-atlas-dune-tempest/dune-tempest-runtime-cut-barriers.blend)、[迎風砂岩台階](../../../../assets-src/track-atlas-dune-tempest/dune-tempest-runtime-dust-front.blend) | 已接地的分層岩件、兩段路肩護牆與迎風側的三十塊地形 |
| 浮空群島 | [崖口與流水面](../../../../assets-src/track-atlas-skyfall-archipelago/skyfall-runtime-cascades.blend)、[斜拉橋](../../../../assets-src/track-atlas-skyfall-archipelago/skyfall-runtime-cable-bridge.blend)、[起降崖面](../../../../assets-src/track-atlas-skyfall-archipelago/skyfall-runtime-flight-cliffs.blend) | 三處瀑布、斜拉橋及六個起降崖面 |
| 霓虹暴雨都市 | [變電站](../../../../assets-src/track-atlas-stormline-megacity/stormline-runtime-substations.blend)、[洪道斜岸與水線](../../../../assets-src/track-atlas-stormline-megacity/stormline-runtime-floodway.blend) | 終段兩區、洪道與九組乾側格柵；基本／高畫質細件分開 |
| 雨林失落神殿 | [守護神殿](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-guardian-race.blend)、[玄武岩瀑布峽谷](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-runtime-waterfall-gorge.blend)、[濕石側溝](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-runtime-rain-drains.blend)、[原路面](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-runtime-pavement.blend)、[全線雨林](../../../../assets-src/track-atlas-monsoon-ruins/monsoon-runtime-forest.blend) | 階梯、柱廊、瀑布、側溝、59 段泥路、兩座甲板與 5,017 株雙側雨林 |
| 熔火天脊 | [玄武岩岸](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-basalt.blend)、[蒸氣廊](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-gallery.blend)、[熔流槽岩岸](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-lava-banks.blend)、[下坡擋牆](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-descent-kerbs.blend)、[全線路基與緩衝](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-pavement.blend)、[坡面與熔流帶](../../../../assets-src/track-atlas-volcanic-crown/volcanic-crown-runtime-valley.blend) | 起跑節理、蒸氣廊、擋牆、原路基、1.5 km 終點緩衝和 71 道熔流帶 |
| 極地冰原峽谷 | [冰塔](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-sentinel-ridges.blend)、[冰瀑與背岩](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-waterfall.blend)、[盆地冰稜](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-basin-ice.blend)、[遠端冰脊](../../../../assets-src/track-atlas-frostbite-canyon/frostbite-runtime-basin-horizon.blend) | 前段三群共 18 座冰晶、冰瀑、終點盆地冰稜與六片可編輯的冰脊剪影 |


### 十二張主線高畫質實跑對照基準

在 `0a5508b89467f6529292ba2084f412633731844a` 使用固定 QA 隨機序列，在軟體 Chromium/WebGL 以高畫質橫式、正常動態實跑十二張主線。十二張都完賽、四個圖集站均載入；共 1,975 次取樣和 7,720 次輪心探測，無報告的穿入、碰撞、墜落或 WebGL 錯誤。取樣的最大不透明車身遮擋為 1.6%。每張另保存四段原圖對照畫格與一張衝線前畫格，共 60 張正式競賽畫面。這是固定提交的主線基準，並非後續提交的全線原圖與動態簽核，也不包含實機 FPS／溫升。

- 峽谷天橋 30 個原有遠景實例加入退霧後仍可辨識的砂岩沉積帶。14 個同鏡位車身深度與資源數相同，低畫質及極光對照完全不變；高畫質的原路面與空中捷徑照常完賽。見[峽谷逐段驗證](canyon/TODO.md)。

- 星際軌道終點後的連續甲板已保留原路形，只把共用背景退到實際路面下方；終點後 +320 m 的同鏡位測試從整台車被遮住改為完整可見，沒有增加繪製或改動碰撞。[終點後局部驗證](cosmic/TODO.md)與正式計時的 10 km 實跑分開記錄。

- 雨林失落神殿在兩段近岸增加既有蕨葉實例，不多分配繪製批次；低畫質維持原樣，重進賽道的暖機資源計數穩定。見[雨林逐段驗證](monsoon-ruins/TODO.md)。

- 台北河堤回程的陸側地坪併入既有河岸批次。相較單獨地坪版本，畫面不變，八個有效鏡位各少一次繪製，低畫質維持原畫面；以固定鏡位複驗暖機後的資源。[台北逐段驗證](taipei/TODO.md)。

- 台北古都的街側機車共用一份網格與材質，高畫質軟體回放 p95 繪製 408 → 378，低畫質抽查逐像素相同。[機車與實跑驗證](taipei/TODO.md)。
- 台北古都的通用店面與騎樓再合批，保留原暖窗發光材質。全線 SwiftShader p95 繪製：高畫質橫式 378 → 343，中畫質直式減少動態 322 → 287；低畫質照原樣。同一渲染器重進無貼圖或幾何計數成長，未測實機幀率與熱狀態。[店面、暖窗與實跑對照](taipei/TODO.md)。

- **回放先載入，車輪和場景時鐘不先走**：資產查驗與完整回放起跑準備只暖著色器和載入資源，以零模擬間隔等待；正式競賽回放的 60 Hz 物理、追車鏡位及取樣節奏不變。只改 QA 測試場，不改遊戲。刻意讓台北直式短回放多暖五幀，舊流程 0.120／0.400／0.850 km 的車附近分別差 113／102／112 個像素；新流程三圖逐像素相同，兩趟回放資料也完全相同。這組是 0.906 km 的診斷，不是全線驗收。另外用新流程重跑峽谷天橋、極光山道、台北古都和浮空群島的正式主線／捷徑，共 2,204 次輪心探測，皆通過四站、沒有穿入、碰撞、墜落或 WebGL／頁面錯誤。仍不代表實機。
