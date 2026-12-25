# 天航 R2｜第二代 Tesla Roadster 原型外觀建模圖

這套圖以此分支既有照片中的**白色、稜線分明、車門關閉且尾翼收起的道路狀態**為基準。不要套用 2008 年第一代／2.5 的手冊尺寸，也不要混用較早的圓潤紅色展示原型。沒有原廠 CAD 或同一台車的校正多視圖；目標是讓可見外觀盡量吻合，不把估算當成 100% 實測。

| 圖板 | 建模用途 |
| --- | --- |
| [01 四視外觀](01-four-exterior-views.jpg) | 左側、俯視、正前、正後。外觀重繪，不是量測圖。 |
| [02 前後 3/4](02-front-and-rear-three-quarter.jpg) | 核對前輪拱、三角燈槽、燈帶、側裙、後肩、輪圈與後擴散器上的外部開孔。 |
| [03 軸距對齊](03-wheelbase-form-map.webp) · [SVG](03-wheelbase-form-map.svg) | 左側輪廓描線、俯視殼體與 A–F 位置共用兩軸中心。俯視各寬度是推估。 |
| [04 橫剖 A–F](04-transverse-sections-A-F.webp) · [SVG](04-transverse-sections-A-F.svg) | 由前到後：鼻端、前軸、擋風玻璃根部、艙頂、後軸、尾唇。給外殼拓撲與轉折，不表示車內結構。 |
| [05 縱剖 G–H](05-longitudinal-sections-G-H.webp) · [SVG](05-longitudinal-sections-G-H.svg) | 車身中心與右肩兩條縱向曲線。檢查引擎蓋到玻璃再到尾唇的連續性。 |

## 來源與不確定處

- [原照片索引](../README.md) 中的 [14 正側](../14-side-profile-road-mode.jpeg) 用於標出輪心、地線與可見車身輪廓；[05 車頭](../05-front-nose-light-blade.jpeg) 用於燈帶與三角燈槽；[01 車尾](../01-rear-fascia-quad-thrusters.jpeg)、[08 道路尾側](../08-rear-quarter-road-lowres.jpeg)、[15 場地前側](../15-front-quarter-track.jpeg) 用於前後曲面、後燈和牌照凹位。校對車尾可見開孔與輪圈時，**原照片優先於 01**；01 的後視為簡化，不作局部幾何依據。
- [07 車頭上方](../07-front-top-lowres.jpeg) 與 [11 高角度局部](../11-top-front-gullwing-open.jpeg) 都是透視；只用來估車頭、玻璃與車肩的相對寬度。11 的門開啟與道路狀態不同，不把門的姿態畫進車身輪廓。
- [Tesla Roadster 官方產品頁](https://www.tesla.com/roadster) 用於核對車款。沒有重新發佈 Tesla 官網照片。01／02 為依既有照片重繪；03–05 是新建的向量圖。底盤、視線外曲面、精確寬度及所有剖面不是原廠資料。
- [形體資料](form-stations.json) 記錄照片基準點與可編輯的無單位站位。有需要時重新拍攝同車的長焦正前、正後、高位俯視，才能收斂照片看不到的曲面。

## 套進現有模型

1. 用 03 側面先對前軸 `u=0`、後軸 `u=1` 與地線，調外殼時不要移動輪心來配圖。04 的 A–F 與圖 03 使用相同站位。
2. 比對 05 的艙頂最高點、前後肩線與黑色側裙；由 01／02 和照片檢查車頭與車尾細節，而不是從示意立面推算尺寸。
3. [遊戲資產規格](../../../../assets-src/cars/roadster2/asset-brief.md) 仍是遊戲輪距、碰撞與掛點的依據。Three.js 的鼻端朝 `-Z`；Blender 朝 `+Y`。只改外殼時，不要把這份歸一化圖上的數字當公尺。完成後以固定輪心與相同鏡位疊圖，再跑既有 [silhouette gate](../../../../assets-src/cars/roadster2/gate/refs.json)。
4. 更改站位或描線後，在本資料夾執行 `python3 draw-plates.py`。以 Inkscape 匯出 2400 px 寬 PNG：`for f in *.svg; do inkscape --export-width=2400 --export-filename="${f%.svg}.png" "$f"; done`。

圖板只供建模，沒有更改 Blender 車模、GLB、遊戲程式、碰撞或發佈內容。
