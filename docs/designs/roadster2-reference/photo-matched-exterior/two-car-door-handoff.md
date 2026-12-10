# 天航 R2／夜鋒 GT｜車門與側身交接

分支：`feature/roadster2-reference-fidelity`。這兩款的**左右車側、門板開合、門檻呈現及車庫操作**已實作，並各有可直接編輯的 Blender 校對檔。不需要再請 Codex 或 Claude 重做。下列數值若用於日後微調，是**專案建模尺度**，不是車廠尺寸或生產圖。

| | 天航 R2 | 夜鋒 GT（Vantaire GT） |
| --- | --- | --- |
| 遊戲識別 | `roadster`，資產 `roadster2` | `crimson-gt` |
| 開門方式 | 依 Tesla 原型展示斜向外、往上抬，帶動外側頂窗；固定中央頂脊與擋風玻璃 | 專案 GT 的前鉸側開門；後端往外打開，沒有上抬 |
| 前鉸點（右側 X, Y, Z） | `(+0.64, 1.027, -0.72)` | `(+0.98, 0.62, -0.76)` |
| 門檻切緣 Y／內緣 `|X|` | `0.36`／外殼 `0.58`、頂窗 `0.44` | `0.38`／`0.55` |
| 前、後門縫的 Z 值（Y 變量） | `-0.86 + .53(Y-.36)`／`.94 - .15(Y-.36)` | `-.74 + .55(Y-.38)`／`.68 + .70(Y-.38)` |
| 離開車身的初段位移 | 對應側向外 `0.061`，向上 `0.018` | 向外 `0.028`，不抬高 |
| 全開旋轉（右側，YXZ 順序） | X `-0.73`、Y `+0.24`、Z `+0.67` 弧度 | 只旋轉 Y `+0.94` 弧度，約 **54°** |
| 可編輯成品 | `assets-src/cars/roadster2/roadster2-door-review.blend` | `assets-src/cars/crimson-gt/crimson-gt-door-review.blend` |
| 共用參數檔 | `assets-src/cars/roadster2/door-fit.json` | `assets-src/cars/crimson-gt/door-fit.json` |

車頭是 -Z，Y 向上，左側鏡射 X 和相應方向；Blender 座標換算 `(X,-Z,Y)`。位置以原始車模、尚未套遊戲展示比例的局部空間定義。兩車共用約 0.85 秒開啟及 0.68 秒關閉的遊戲時序，低動態改為直接切換；兩個 Blender 檔各保留第 1–76 格可編輯開合動畫。GT 車身專案約 4.31 m 長、輪距軸距基準 2.77 m，更多輪拱及原型外形資料見 `assets-src/cars/crimson-gt/asset-brief.md`。

## 參考原檔

- 天航 R2 開啟姿勢：[Tesla 發表影片](https://www.youtube.com/watch?v=qt5p-_tE8d0)、[Tesla 側視展示照片](https://cdn.evxl.co/wp-content/uploads/2026/10/tesla-roadster-side-profile-door-up-studio.webp)。設計主管在 [實車展示 10:46](https://www.youtube.com/watch?v=JdkIOhFmbKI&t=646s) 說明蝶翼門，在同段指出頂窗分件。分支內的外觀描線為 `docs/designs/roadster2-reference/photo-matched-exterior/02-nose-side-and-canopy.svg`，無牌尾與輪圈為同目錄的 `01-rear-four-ports-and-wheel.svg`。
- 夜鋒 GT 是**專案概念車**，不是 Tesla 實車。原圖是 `docs/designs/3d-pipeline/track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg` 左上角四張紅色 GT 組圖；校正用裁圖在 `assets-src/cars/crimson-gt/ref/`，包含 `side.png`、`front_three_quarter.png`、`rear_three_quarter.png`、`rear.png`。原圖沒有精確門內和鉸鏈拆解，GT 門體為可編輯的設計推定。
- 遊戲的貼面線與陰影來源：`src/roadster-side-details.ts`、`src/crimson-gt-side-details.ts`。車庫實際切分高低畫質原模型的外殼與玻璃，GT 同時切分受門影響的進氣片，保留後方固定進氣口及原有 tan 座艙。關門時同一組切面勾出外側頂窗的閉合縫；門開時線條不橫越開口。
- 圖示：`src/GarageDoorToggle.vue`。保留原生切換按鈕語意和鍵盤焦點，全車款共用「開門／關門」彩色 GPT 生圖 PNG（`src/assets/garage/doors/`），車門動作仍依車款區分；飛行展示時不允許操作。

## 重建校對檔

```sh
ROADSTER_BLEND_OUT="$PWD/assets-src/cars/roadster2/roadster2-photo-review.blend" \
  blender -b --factory-startup -P assets-src/cars/roadster2/build.py
node assets-src/cars/roadster2/export-door-overlay.mjs /tmp/roadster-door-overlay.json
blender -b assets-src/cars/roadster2/roadster2-photo-review.blend --python-exit-code 7 \
  -P assets-src/cars/roadster2/build-door-review.py -- "$PWD/assets-src/cars/roadster2/roadster2-door-review.blend" \
  --roof-data=/tmp/roadster-door-overlay.json
blender -b --factory-startup --python-exit-code 7 -P assets-src/cars/crimson-gt/build-door-review.py
```

重建只輸出校對檔，不覆蓋既有出貨 GLB 或碰撞。車庫首頁可直接按「開車門」，也可以在「檢視」切換。兩處共用開合狀態；離開車庫、換車或切飛行會關門。


相同畫質時，首頁、車庫、檢視與比賽使用同一款車的同層模型與外觀細節。低畫質使用 Low GLB，中、高及超高使用同一套 High GLB；環境光、相機、輪胎轉向及開門仍依場景呈現。
