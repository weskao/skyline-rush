# 天航 R2｜2026 白色實拍原型重繪

目標是 **2026 年 10 月白色第二代 Tesla Roadster Thrust 實體原型的道路外觀**，不是 2017 年圓潤版，也不是飛行表演車或量產規格。這次把實拍來源和重繪圖拆開：公開照片可用下列連結查閱，原照未複製進 Git；重繪圖不是原廠 CAD，也不能代替校正過的三視圖。

## 實車依據

| 來源 | 用法與限制 |
| --- | --- |
| [MotorTrend 實車預覽，2026-10-16](https://www.motortrend.com/news/first-look-2028-tesla-roadster-performance-thrust-rocket) | Cavan Bennigson 拍攝的白色 Thrust 原型。以[前側閉合外觀](https://hips.hearstapps.com/hmg-prod/images/b441c7d0-c13b-40ba-89c5-36330d2bc2a7.jpg)看鼻端、輪拱與車頂，以[側面攝影翼片近照](https://hips.hearstapps.com/hmg-prod/images/a0a863b1-47d5-4824-adaf-aba027a82287.jpg)看腰線和小黑飾件，以[尾翼展開照](https://hips.hearstapps.com/hmg-prod/images/9c3af977-9555-432b-b70d-35c963a00dd8.jpg)看活動件，不能把展開輪廓畫進預設道路態。 |
| [Edmunds 發表現場報導，2026-10-16](https://www.edmunds.com/car-news/tesla-roadster-spacex-reveal.html) | [低角度現場尾側照](https://www.edmunds.com/assets/m/cs/cms/21499842-abee-4847-88db-0ebaf2dce849/roadster-reveal-14_815.jpg)補足後輪、尾燈、牌照區與下擴散器。報導區分場上的三種車，不把表演用車當成量產外形。 |
| [Tesla Roadster 官方產品頁](https://www.tesla.com/roadster) · [Tesla 現場影片](https://www.youtube.com/watch?v=7p5LxFdc-Qg) | 確認車款和展示狀態。行進、展翼、升空鏡位角度多變，不當作尺寸、車高或道路態基準。 |
| [Car and Driver 公布圖集](https://www.caranddriver.com/photos/a74152579/tesla-roadster-revealed-exterior-gallery/) | 公布資料有棚拍、宣傳合成和不同姿態；只輔助理解看不到的一面。不納入實拍輪廓驗收。 |

## 這次重繪改什麼

- **車頭覆板**：道路態先做成閉合、平順。細白燈帶與可以開啟的三角形頭燈不是同一個構件；不要把打開的燈槽當永久造型。
- **車側**：前葉子板的一條乾淨折線經過輪拱後方的小黑攝影／方向燈飾件，一直延續到尾肩。黑側裙、暗色座艙與白色鈑件要互相分層，而不是擴大進氣口。
- **車尾**：收合時是寬且乾淨的尾緣、細紅燈帶和暗色下擴散器。展翼只放在活動件圖，不混入靜態模型。

## 車尾與車輪近拍補充

分支已有 it8 車尾更新（`2f054f6`）；這份圖與 prompt 用於核對剩下的差異，不覆蓋建模成果。

- [MotorTrend 下擴散器與上排開口近照](https://hips.hearstapps.com/hmg-prod/images/7490b8d5-f6d4-4c2b-85ea-15c66a2be7a0.jpg)可分辨兩層：上排四個帶薄金屬唇的短管位於黑色凹槽內，下方才是更深的風道和擴散器直鰭。短管從凹槽底微凸，但不是長排氣管。
- [MotorTrend 後側棚拍](https://hips.hearstapps.com/hmg-prod/images/9c3af977-9555-432b-b70d-35c963a00dd8.jpg)及 [Edmunds 低角度現場照](https://www.edmunds.com/assets/m/cs/cms/21499842-abee-4847-88db-0ebaf2dce849/roadster-reveal-14_815.jpg)可數出六支深色主輻條；中間較大片的是後退的銀灰面，不是另外的輻條。兩張圖板原來簡化成五輻，這版已修正。未用透視照推斷實際輪徑、偏距或螺栓規格。
- 第三張 [車尾／六輻輪圈放大圖](03-rear-wheel-detail.jpg) 另附 [SVG](03-rear-wheel-detail.svg)，用於建模分層，不是原廠尺寸圖。

## 新圖板與交接

- [實拍原型前後 3/4 外觀描線](01-road-state-reference.jpg)：前視來自 MotorTrend 棚拍、尾側來自 Edmunds 現場。保留各自拍攝透視，不補畫成實車正投影。
- [實車表面與活動件細節描線](02-exterior-detail-reference.jpg)：低車鼻閉合面、攝影翼片、尾燈與展翼對照。細節以實拍優先。兩張圖另提供 [可編輯 SVG 1](01-road-state-reference.svg) 和 [SVG 2](02-exterior-detail-reference.svg)。
- [可直接交給 AI 的英文實作 prompt](IMPROVE-CAR-PROMPT.md)。
- [上一版軸距與 A–H 外殼剖面](../modeling-plates/README.md)保留供拓撲參考；不把它們視作實拍量測。本次只交圖與實作 prompt，未修改模型、GLB、遊戲畫面或碰撞。
