# Keel R-01 · 原創賽車建模參考

**設計狀態：建模參考，未加入遊戲。** 冰霧青金屬漆、窄銅色腰線、中央龍骨車鼻、雙層燈條、後拱導流凹槽、短鴨尾、五組分叉中心鎖輪輻。只有原車，不含任何光暈、噴焰、氮氣尾流、速度線或發光材質；圖中的車燈為未點亮的透鏡。

[**00 造型概念圖**](00-style-concept.webp)是原創生成圖，只用來看造型與材質方向。
**01–17 由同一個 Blender 參考幾何繪製**；對量時以這組和 [定位座標（JSON 格式）](anchors.txt) 為準，不應把概念圖與幾何圖混疊。剖切、拆件、關門和開門圖使用同一底稿，沒有逐張重新生成。

## 取圖

| 圖號 | 內容 | 建模用途 |
| --- | --- | --- |
| [01](01-front-quarter.webp) / [02](02-rear-quarter.webp) | 整車前／後三分之四 | 讀前鼻、後肩、車頂與鴨尾曲面 |
| [03](03-profile.webp) / [04](04-front.webp) / [05](05-rear.webp) | 正側、正前、正後 | 對軸心、輪拱、地板與車燈高度 |
| [06](06-top.webp) / [07](07-undertray.webp) | 正俯與正底 | 對稱基準、平面外框、底部四個升力風道 |
| [08](08-headlamp-and-keel.webp) / [09](09-rear-nozzles.webp) | 燈體／中央龍骨、尾燈／四個尾噴口 | 區分非發光燈殼、噴口內腔、尾擴散器 |
| [10](10-doors-open.webp) / [11](11-driver-interior.webp) | 雙門展開、駕駛側近景 | 門皮、門框、門內飾、玻璃與鉸鏈位置 |
| [12](12-longitudinal-section.webp) / [13](13-transverse-section.webp) | 縱剖、中後段橫剖 | 分辨車殼、門檻、座艙、地板及後機件包裝 |
| [14](14-body-exploded.webp) | 整車分解 | 固定底盤／前後殼／頂棚／左右門／輪組／尾噴模組分件順序 |
| [15](15-wheel-and-tire.webp) / [16](16-wheel-exploded.webp) | 完整輪組與拆解 | 由外向內：中心鎖、分叉輪框、光頭胎、煞車碟／卡鉗 |
| [17](17-cockpit-overhead.webp) | 拆頂座艙 | 方向盤、儀表區、雙桶椅、安全帶、踏板與中通道 |

03–07 正交鏡頭均以 **5.65 m 水平畫幅**繪製；以同一 1376 px 寬度對齊。正俯與正底依鏡頭相反方向看左右件，不應從底視圖直接複製左右順序。曲面截面只供遊戲資產建模，不是可製造車輛的工程圖或最終拓樸。三分之四、零件和拆解圖不可用來量整車。

## 交給 Blender／GLB 製作者

- **座標與輪組。** 參考共用車身原點，單位公尺。Three.js / glTF：+Y 向上、−Z 為車頭；Blender：+Z 向上、+Y 為車頭。對輪轂與四個 `wheel_*` 父節點的中心，轉動件放在 `wheel_*_spin`；輪胎、輪框與卡鉗分件，不把剎車卡鉗綁到轉動子節點。
- **門體。** 左右側採前鉸鏈平開、無框玻璃，圖中同一套門件從閉合到約 61°。門皮、內飾、側窗、把手與後視鏡跟著左右獨立 pivot；固定 A 柱、門檻、後翼子板及風道不跟著動。資料檔列的是參考 pivot，不是現有遊戲車門資料的覆寫。製作正式模型時，沿用 Roadster 2／Crimson GT 的門體交付與碰撞檢查；開關全行程重新量門框、鏡腳與前輪拱間隙，含高／低 LOD。示意圖不代表已在 Garage 驗證。
- **噴孔。** 尾部由左到右四個各自獨立的 `nozzle_rear_01..04`；底部另保留四個朝下的 `thruster_01..04` 和獨立風扇空間。優先對齊現有 `REAR_PORTS` 與 `LIFT_PORTS`，建模時改外殼容納孔位，不搬動共用特效座標或修改物理。底部孔的 Y 高度製作時要和現有 runtime 呼叫的高度一起確認。
- **後續驗收。** 依 [model contract](../../../docs/designs/3d-pipeline/phase2-model-contracts.md) 和 [Roadster 2 車門 fit](../roadster2/door-fit.json) 建正式模型，檢查門件輪廓／開關、輪胎接地、兩級 LOD 的節點一致性與四個尾噴口對位。本資料夾不註冊車款、不輸出 production GLB，不包含遊戲特效。

## 本次參考幾何驗證

Blender 4.3.2：左右各掃描 0–76°、每 0.5° 取樣，共 306 個姿勢。五類門件與固定殼體、前輪、柱框、門檻和座艙未檢出表面交叉；閉門前 0.5° 內與橡膠密封條的設計接觸除外。另核對四個尾噴口端面中心、四個底部風道平面中心，以及全套原車材質無自發光。不代替正式 GLB 的碰撞公差或遊戲內驗收。

## 參考與來源

造型只參考類型方向：[Need for Speed Unbound](https://www.ea.com/en/games/need-for-speed/need-for-speed-unbound/news/the-world-is-your-canvas) 的街道改裝輪廓、[Forza Motorsport](https://forza.net/news/forza-motorsport-update-10-release-notes) 的獨立空力件，以及 [Asphalt Legends](https://asphaltlegends.com/news/porsche-of-legends) 的未來超跑比例。沒有擷取遊戲素材、臨摹品牌車型或使用商標。00 由 OpenAI ImageGen 生成；其餘是本包專用 Blender 參考繪圖。終版車型與商用發佈仍需走本專案的資產審核。
