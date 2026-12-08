# 東京夜行 · 場景圖集

[日式街區參考圖與提示詞](neighborhood-references.md)用於建築、配色和照明。下列十張圖由新版 Blender 場景重新渲染。Blender 與 Three.js 共用路線、建物配置、人行鋪面、架空線與列車起始位置。圖中的藍調雲層、店面補光與雨地反射使用離線渲染設定，遊戲內的即時光照與特效會隨畫質調整。

| 路段 | Blender 場景 |
| --- | --- |
| 路口 | [斑馬線、暖簾與連續的兩層街屋](scene-review/crossing.webp) |
| 路口轉角 | [降低的巷口、觸覺鋪面與護欄](scene-review/crossing-corner.webp) |
| 捷徑 A | [住宅巷弄](scene-review/shortcut-a.webp) |
| 工區 | [擋土台階上的工區、吊車與完整鐵塔](scene-review/construction.webp) |
| 鐵塔 | [東京鐵塔廣場](scene-review/tower.webp) |
| 鐵道 | [高架鐵道下穿與兩側窄面寬街屋](scene-review/rail.webp) |
| 列車 | [路旁高架上的青綠色通勤列車](scene-review/train.webp) |
| 車站 | [人行道、車站入口與自行車架](scene-review/station.webp) |
| 捷徑 B | [高架支線與兩側落在下層街道的住宅](scene-review/shortcut-b.webp) |
| 捷徑 B 橋面 | [護欄、橋面邊緣與下降段](scene-review/shortcut-b-deck.webp) |

## 路線與剖面

[小地圖與全路線](06-route-plan.svg)用琥珀色虛線標出 A／B，青色實線標出兩段地面充電路。[10 公里全線縱剖面](07-longitudinal-profile.svg)以起跑線路面為 0 公尺，並標出兩條捷徑的走向與鐵道下穿的位置。

| 重點路段 | 技術圖 | 圖面重點 |
| --- | --- | --- |
| 十字路口 | [標線平面與縱剖面](11-scramble-crossing.svg) | 中心 0.712 km，兩組橫向斑馬線相距 32 m，路面等高。 |
| 捷徑 A／B | [分流平面與縱剖面](09-shortcut-details.svg) | 左側分流與匯回，路徑約 685／737 m。同一主線里程的最大高差約 1.68／4.05 m。 |
| 施工 S 彎、回頭彎與鐵塔 | [平面與縱剖面](10-construction-tower.svg) | S 彎下降 3.0 m，180° 回頭彎再下降 8.5 m，之後至下穿入口再下降 4.0 m。 |
| 高架鐵道下穿 | [道路與鐵道橫剖面](08-cross-section.svg) | 主線 4.880–5.300 km，等高下穿 420 m，模型最低淨高約 4.02 m。 |

主線以遊戲路線座標取樣，捷徑以遊戲分支座標取樣，最大高差以 1 m 的主線里程間隔比較。十字路口依遊戲標線的實際位置和角度繪製。下穿淨高取自現行 GLB 的跨道模型，已套用遊戲中的垂直縮放。

## 道路細節補充

[日本道路標線、交通標誌與實體安全設施](road-infrastructure/README.md)記錄原創建模參考、日式標示規格、完整 10 km 主線與 A／B 捷徑的配置意圖及驗收待辦；不改動上述現行路線。
