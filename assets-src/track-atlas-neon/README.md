# 霓虹都會：可編輯賽道路線

以 Blender 5.2.5 開啟 `neon-downtown-route-layout.blend`。這是正式的 **原生母檔連結版**：4,772 個場景物件共用城市與地標母檔的 35 個 LOD0 網格，透過相對路徑連結，不必複製既有母檔或 11 張原生材質貼圖。請保留專案的 `assets-src` 目錄結構。想單獨寄出檔案而不附專案時，請改用下方的獨立 GLB 對照版。

- **主線與終點後路面**：10 km 的八個區段、850 列實際遊戲路面取樣，及既有開場道路上的 +30／+95／+180 m 終點後定位。賽事仍為單趟，沒有新增第二圈或跑道。
- **捷徑**：2,200–2,700 m、8,290–8,750 m 的實際物理飛行與落地軌跡。線框是遊戲既有導引物，不是可行駛路面或碰撞體。
- **城市與地標**：連到原生 `../neon-city/neon-city.blend`、`../neon-landmarks/neon-landmarks.blend`，並沿用母檔原有的 JPEG／PNG 貼圖。原生網格與已出貨 GLB 的幾何、UV 和材質角色均已核對；並非假定同名即相同。
- **驗證範圍**：搬移整個來源資料夾後可開啟，35 個原生網格及 11 張來源貼圖均有實際載入。隔離實驗中，修改測試副本的一個原生紅綠燈頂點，再重開路線，六個連結場景物件都反映該修改。正式母檔未被更動。

此檔只做可編輯來源與位置校對，不是新的遊戲賽道，也不取代遊戲的碰撞資料、霧雨、反射、發光、LOD 切換、動畫或道路聲效。Blender 編輯會反映在這個連結場景，**不會自動寫入遊戲 GLB 或即時部署**；實際出貨仍須重匯出並在遊戲驗證。

## 重建

在 repo 根目錄執行。需安裝專案依賴、Node 24+ 與 Blender 5.2.5。

```bash
work="$(mktemp -d)"
tools=assets-src/track-atlas-neon/tools
native=assets-src/track-atlas-neon/native-link-check
node --experimental-strip-types "$tools/export-layout.mjs" "$work/layout.json"
node "$tools/prepare-native-glb.mjs" "$work/layout.json" "$work/imports" --compact
blender -b -t 1 --python-exit-code 1 --python "$tools/build-route-native.py" -- \
  "$work/layout.json" "$work/neon-downtown-shipping-comparison.blend"
blender -b -t 1 --python-exit-code 1 --python "$native/native-links.py" -- build \
  "$work/neon-downtown-shipping-comparison.blend" \
  assets-src/track-atlas-neon/neon-downtown-route-layout.blend
```

前兩個 Node 指令與第一次 Blender 輸出會建立獨立的 GLB 幾何對照版，沒有原生庫依賴。若要單檔含 11 張遊戲貼圖預覽，原始匯入前去掉 `--compact`，並另存檔案；不要以該檔取代正式連結版。獨立對照版原有 `tools/verify-relocated-native.py`，連結版則使用 `native-link-check/native-links.py -- verify <對照檔> <連結檔>`。

詳細材料、誤差與變更邊界請見 [原生連結稽核](native-link-check/README.md)；兩種版型的實測結果保存在 [verification.json](verification.json)。
