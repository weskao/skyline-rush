# 全版結算與設定視窗

- 沿用[桌面結算概念圖](concept-art/14-desktop-results.webp)和[彩色結算原稿](concept-art/color-followup/results-overhaul.webp)的主次：先看到結果與名次，再讀實際數據和獎勵，最後選擇下一場、重試或離開。不是將概念圖當成互動介面。
- 結算使用全視口、深藍偏鋼色的畫面。頂端預留設定齒輪與縮小的賽道路線；直向手機的操作列和可捲動閱讀區仍分開。側向摺疊維持兩片分欄，桌上式摺疊維持下方實體區段，教學仍保留提示空間。
- 設定使用原生 modal 層，不複製齒輪或提升結算層的層級。開啟時鎖住底下的重試與其他控制，關閉回到齒輪並保留原比賽階段。實際的成績、比賽回合、雲端儲存和獎勵流程不變。
- 參考《[Gran Turismo 7 暫停選單](https://www.gran-turismo.com/us/gt7/manual/race/05)》分離暫停和繼續使用流程，以及《[F1 25 正式資料格式](https://forums.ea.com/t5/s/tghpe58374/attachments/tghpe58374/f1-games-game-info-hub-en/61/4/Data%20Output%20from%20F1%2025%20v3.pdf#page=11)》把賽後結算與最終排名直接連動。版型是依 Skyline Rush 的現有畫稿及控件設計，不仿製其他遊戲。
