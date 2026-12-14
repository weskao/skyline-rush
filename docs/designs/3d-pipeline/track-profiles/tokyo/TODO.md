# 東京夜行｜原圖、實際里程與驗收待辦

[既有原始場景索引](concept-references.md)包含離線 Blender 場景參考，不是遊戲畫面或賽道工程尺寸。以下近景均由既有 WebP 直接裁切，沒有重繪或補景。

| 可實跑窗口 | 場景原圖／近景 | 驗證重點 |
| --- | --- | --- |
| 0.700 km 城區路口 | [路口原圖](scene-review/crossing.webp)／[路口近景](reference-details/02-crossing-signals-and-zebra.webp) | 一般追車檢查號誌、右側矮街屋、斑馬線與濕路反光。 |
| 3.800 km 施工彎 | [施工原圖](scene-review/construction.webp)／[施工近景](reference-details/03-construction-crane-and-barriers.webp) | 核對吊車、工區擋土邊、警示設施、前方路緣和濕彎道。 |
| 4.870 km 鐵道入口 | [鐵道原圖](scene-review/rail.webp)／[鐵道近景](reference-details/04-rail-underpass-columns-and-light.webp) | 補拍 5.000 km 下穿柱列、暖色燈帶與路面；[列車補圖](scene-review/train.webp)是造型指引，車輛行駛另驗。 |
| 3.580 km 塔前視線 | [鐵塔原圖](scene-review/tower.webp)／[鐵塔近景](reference-details/05-tower-lattice-and-wet-reflection.webp) | 檢查遠方晶格、暖紅倒影與低街屋；塔的世界位置為 4.020 km，3.950 km 側視只能補充。 |

近景裁切以各原圖左上角為原點，格式 x,y,width,height：路口 452,107,508,365；施工 545,247,414,319；鐵道 286,244,669,268；鐵塔 321,144,352,423。

- [x] 四個原圖、對應近景、可實跑鏡頭和驗收要點已連結。
- [x] [可編輯 Blender 來源](../../../../../assets-src/tokyo-afterdark/README.md)含主線、A／B 地面捷徑及街景；原生飛行引導線不是實測物理軌跡。
- [x] 軟體實跑主線、A／B 地面捷徑、實測飛行捷徑 500.300 m，及終點後 +30／+95／+180 m。
- [ ] 四區一般追車畫面、B 捷徑護欄暖光與路面、飛行回主線、終點後收尾，逐項確認差異。離線原圖不能用來補足沒有實拍的項目。
- [ ] 同時驗證實體列車和裝飾物：兩種動態設定下列車都應保持行駛（實體行為），正常才顯示布簾、燈籠或店面亮度等非必要變動。
- [ ] 同一提交的 CI 與桌面／手機低中高畫質幀時間、載入、重進資源及溫升。

[返回全地圖驗收清單](../detail-atlas-acceptance.md)。
