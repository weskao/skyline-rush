# 海岸公路｜原始風格圖、實際路線與待辦

這張是 5 km 的海岸公路，不是 10 km 的海岸天際。[既有風格圖板](skyline-rush-3d-target-concept-board.jpeg)重複使用相近的海拱與崖面構圖呈現日夜、濕路和飛行效果，不能把它的五格當成五個實際里程。圖板上的海拱方向不能用來變更遊戲幾何。

| 實際窗口 | 可用的原圖或延伸與剩餘內容 |
| --- | --- |
| A 0–1.25 km，開場護欄 | [原圖日光護欄近景](reference-details/01-day-rail-style.webp)只供材質、色彩和植物參考；以 0.520 km 實際視角看護欄與崖面。 |
| B 1.25–2.20 km，右側海拱 | [1.660 km 延伸概念](02-reverse-arch-approach.webp)參考實際追車畫面的左崖、右海與右側海拱（約 1.753 km），沿用原圖日光色調。[右側石拱近景](reference-details/02-right-arch-rim.webp)可查岩層及護欄色彩。它不是原圖或遊戲截圖，不作為碰撞或實際地形測量。 |
| C 2.20–2.82 km，飛行與回主線 | [原圖飛行光感](reference-details/01-flight-light-style.webp)、[空中／落地延伸圖](03-flight-and-landing-study.webp)、[左側空中近景](reference-details/03-airborne-left-edge.webp)、[落地後車道近景](reference-details/03-grounded-return-lane.webp)。以 2.450 km 真實左側飛行（高度約 6.02 m）、2.715 km 離開捷徑後仍在空中（約 5.89 m）、2.780 km 繼續下降、2.820 km 已回原路面分段比對。主道路連續，畫作不可增加物理坡道。 |
| D 4.30–5.00 km，終點及延伸段 | 原圖左向海拱適合比對 4.850 km 的海岸氛圍；[終點延伸圖](04-finish-coast-continuity-study.webp)及[計時線／岸邊護欄近景](reference-details/04-timing-stripe-and-rail.webp)以實際 4.995 km 的直線終點視角為構圖依據。用終點後 +30／+95／+180 m 檢查岸景出畫、路面與鏡頭連續，不能用畫作替代。 |

- [x] 5 km 主線和約 500.5 m 飛行捷徑已做全線軟體實跑。 高畫質實跑完成 5,000 m，捷徑實測 500.508 m，76 幀／208 個輪心探測，無碰撞、墜落、拒絕或 WebGL 問題；單獨再跑 2.450 到 2.820 km 確認飛行、下降與回到路面。
- [x] 終點後 +30／+95／+180 m 的固定鏡頭以實際計時門為基準，三處車身偏差皆為 0 m，輪心與直接遮擋檢查通過。固定鏡頭只作續行畫面檢查，不算另一趟連續實跑。
- [x] [可編輯 Blender 來源](../../../../../assets-src/coastal-highway/README.md)涵蓋道路、飛行引導、續行路段和既有各資產母檔連結。飛行引導不代表實測軌跡。
- [x] 四區都有來源圖板、對應近景或延伸概念以及可實跑里程。原圖只定位畫風，新增路段圖均不是原圖或遊戲截圖。
- [ ] 海岸、海拱、護欄、船隻與收尾仍需依畫面比對；不能將四區圖板或落地實拍當成美術一致。
- [ ] 正常和減少動態分開檢查船隻與環境。對照普通追車與設施近景，不能以側面補拍替代玩家看到的畫面。
- [ ] 同提交 CI、桌面和手機低中高畫質幀時間、重進資源與溫升。

## 重跑終點後固定鏡頭

在已安裝依賴的專案根目錄，以遊戲的現有計時門定位：

```sh
ATLAS_FIXED_RUNOUT=1 ATLAS_FIXED_M=5030,5095,5180 ATLAS_QUALITY=high ATLAS_DEPTH_METHOD=direct node scripts/verify-track-atlas-browser.mjs coast
```

同一工具仍拒絕把 Coast 的普通路段或 Harbor 環道當作原 12 張 Atlas 地標取樣。高／中畫質會先等海岸地景、船和鋪面載入，避免以程序備援截圖冒充現況。

[返回全地圖驗收清單](../detail-atlas-acceptance.md)。
