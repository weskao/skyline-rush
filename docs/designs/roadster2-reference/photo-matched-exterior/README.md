# 天航 R2｜2026 實體原型外觀比對

以白色 Thrust 原型為證據，不混用 2017 版，也不把展示狀態當成道路預設。兩張描線圖保留原照視角，未聲稱是校正過的正投影或原廠尺寸；未公開的剖面、車頭蓋板機構、伸縮噴嘴和硬體配置都不補造。

| 細節 | 底圖 | 可讀結論 |
| --- | --- | --- |
| [車尾、輪圈放大 PNG](01-rear-four-ports-and-wheel.webp) · [SVG](01-rear-four-ports-and-wheel.svg) | [Tesla 發布的停車車尾照片](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-rear-fans-diffuser-lakebed.webp) · [前輪近拍](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-front-wheel-pirelli-trofeo-rs.webp) | 上排是四個金屬唇噴口；下排四個黑色短噴嘴各有可辨識的嘴唇；六支石墨主輻條覆在後退的銀灰面前。 |
| [車頭、座艙與側線 PNG](02-nose-side-and-canopy.webp) · [SVG](02-nose-side-and-canopy.svg) | [前側棚拍](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-front-three-quarter-studio.webp) · [展車側視](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-side-profile-door-up-studio.webp) | 低楔車鼻、窄燈帶、深色座艙、獨立黑側裙、前輪拱後的小黑攝影飾件。右圖是開門展示，不當成閉門正側視。 |

照片為 Tesla 原始發表影像的鏡像；未複製進專案。可再比對 [Tesla 官方 Roadster](https://www.tesla.com/roadster) 與 [Hagerty 訪問 Tesla 車輛工程主管的影片](https://www.youtube.com/watch?v=22rvpUecLts&t=1232s)。

## 已實作

- 一般與低畫質 GLB 都接上 Blender 製作的雙側葉子板攝影飾件及不發光的暗紅嵌件。合併時保留原車殼、既有 Meshopt 資料、KTX2、變形樞紐和原先六輻輪圈；每車增加八個三角面、兩個靜態子網格。
- 程序模型現在也用六輻、較小的深色輪心及暗銀底盤。下排四個深石墨短噴嘴包含凸出的斜面與薄唇，中央可看見小嘴口；不再是空的擴散器凹槽或風扇。四件共用一個繪製批次。
- 一般、低畫質與備援車模使用同一份六輻輪圈剖面。銀合金輪面從輪緣向輪心下沉；輻條掃角、石墨側面、窄高光脊及凹入中心蓋都有深度。四輪各保留原有轉軸，沒有額外輪圈繪製批次。
- 道路態前方是嵌入深色細縫的白色日行燈，角落頭燈不再常駐點亮。車尾用細紅全寬燈條，保留剎車亮度；不推測未證實的燈罩機構。車牌與字樣完全不在顯示模型內，保留後方平順鈑面。
- 以珠光高光、較深的暖煙燻玻璃和深緞面側裙，讓低楔車頭、座艙與後肩曲線更清楚。沿用原車殼與碰撞尺幅，不為了表現手繪視角而拉伸車體。
- Blender 原始腳本已更新。可直接開啟 [可編輯整車校對檔](../../../../assets-src/cars/roadster2/roadster2-photo-review.blend)。車色 A 柱和頂框用遊戲的 Three.js 貼合演算法，依 Blender 玻璃本身的三角面重新擬合。原烘焙主檔與出貨 GLB 保留。

## Blender 校對修訂

整車與蝶翼門校對檔的左右頭燈皆分為貼合葉子板的細邊框、煙燻透鏡與窄白光條，中央保留獨立日行燈。車色 A 柱沿原玻璃曲面延伸到前後玻璃接點。車尾上排保留四個向外凸出的金色短環，環內有連通到面板後方的孔道，下排仍是獨立石墨嘴口。遊戲 GLB 沿用既有出貨資產。

## 動畫與操作

- 停駐、滑行及高速但未觸發增壓時，噴嘴外殼不開孔、不伸出。未找到原型的外部閘門或伸縮證據。
- 遊戲 Boost／NITRO 時尾翼平順抬起，連續觸發之間短暫保持，再回到收合。保留上排原有噴流；中、高及超高畫質、特效開啟時，下排四個嘴口另外出現短噴流，放開後淡出。車庫「檢視」要手動選 Boost／NITRO 等級才會預覽下排噴流。低畫質、特效關閉、減少動態、車門打開與夜鋒 GT 不播放新增的下排特效。模型外殼不跟著移動。
- 飛行時尾翼另沿短支架上抬，升力效果由原有車底節點播放；落地回到原姿勢。車底效果是遊戲演出，不宣稱是車底硬體的實拍復原。
- 這輪沒有改車體碰撞、行駛物理、尾翼控制參數或噴嘴座標。

## 重建

整車校對檔使用同一個頂框匯出程式，需先安裝專案的 Node.js 依賴。

```sh
ROADSTER_BLEND_OUT="$PWD/assets-src/cars/roadster2/roadster2-photo-review.blend" \
  blender --background --factory-startup --python assets-src/cars/roadster2/build.py
blender --background --factory-startup --python-exit-code 7 \
  --python assets-src/cars/roadster2/promote-photo-trim.py
python assets-src/cars/roadster2/finish-photo-body.py public/models/cars/roadster2/roadster2{,-low}.glb
node --test tests/roadster-fidelity.test.js tests/aero-vfx.test.js
```

promotion 只替換相應的外觀網格，其餘烘焙材質、角色樞紐和既有貼圖不變；同一批外觀已套用時會跳過。前輪飾件是天航 R2 的造型零件，不是其他車型必須共用的骨架節點；兩種 GLB 透過車款專屬測試檢查它們。

## 左右車側、門縫及蝶翼門

參考 [Tesla 的原型發表影片](https://www.youtube.com/watch?v=qt5p-_tE8d0) 及 [Tesla 側視展示照片](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-side-profile-door-up-studio.webp)。保留從前葉子板經過側鏡／攝影飾件到後肩的低腰線；左右門縫以模型表面的實際射線取樣，不用漂浮貼紙或整條發光線。兩種可用車模都共用同一組左右切線及深淺分層，維持原輪拱、側裙和車身外廓。

在 **車庫首頁 → 開車門**，或 **車庫 → 檢視 → 車門** 切換左右門。天航 R2 的車色 A 柱與流線頂框包住深色玻璃；門由外殼與外側頂窗構成，關閉時頂窗輪廓以與開啟相同的切緣描出，保留固定擋風玻璃、中央頂脊與後方玻璃。門先微向外、再往上抬，露出門檻與座艙。離開車庫、切換車款或飛行時關門，減少動態模式直接切換。比賽不建立開門模型或改動碰撞。

[可編輯的 Blender 蝶翼門校對檔](../../../../assets-src/cars/roadster2/roadster2-door-review.blend)附左右獨立鉸鏈與開合關鍵影格，開檔會停在雙門全開的影格 39。時間軸的 1、39、76 分別標記關閉、全開和再次關閉。兩側門片的外殼、玻璃和車色頂框隨門移動。原照片未公開精確鉸鏈剖面、門縫尺寸或門內結構；共用擬合值在 `assets-src/cars/roadster2/door-fit.json`，是視覺重建，不是原廠 CAD 或精確實裝尺寸。


### 車尾下層四孔

高、低畫質資產與程序備援都讓下層每一格可看到獨立的石墨短噴嘴：凸起的肩部收窄成薄唇，小嘴口不放中央輪轂或扇葉。上方四個環形口與遊戲原有升力特效是獨立項目，未改動物理。[Tesla 的原型展示說明](https://www.youtube.com/watch?v=cvKIR-c1SsU)同時提到車底吸力與冷氣體推進；畫面未提供足以確認下層四孔功能的工程細節。遊戲依照片外形與美術需求呈現，並非實車內部構造圖。

[同鏡位精修前後對照](04-refined-lower-nozzle-contours.jpg)：依後方近照重新分配短噴嘴的輪廓。下緣圓肩向下延展，嘴口落在外輪廓上部；斜後方保有可辨識的短嘴與暗色開口，不做銀色飾環。高／低畫質與程序車使用同一外形剖面，噴流根部、上排銅色端口、動畫與碰撞不變。此照片比對僅針對可見外形，非原廠尺寸或機構說明。
