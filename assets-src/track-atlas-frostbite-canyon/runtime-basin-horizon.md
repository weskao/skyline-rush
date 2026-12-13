# 終點冰盆遠景｜可編輯的冰脊

原圖為 [冰盆與終點](../../docs/designs/3d-pipeline/track-profiles/frostbite-canyon/05-basin-finish.webp)。這組模型補中、遠景的青冰切面、雪帽和錯開的輪廓，不重做近處 35 塊冰、原雪坡、道路或碰撞。冰脊中心從 12.890 km 至終點後約 666 m，皆在掃掠車道之外。終點後為可見背景，不是新增可駕駛路段。

- 編輯：`frostbite-runtime-basin-horizon.blend`。每片為可獨立移動／檢視的地形分塊，色彩存為頂點色 `AtlasColor`。
- 整體校對：`frostbite-canyon-route-layout.blend`。道路、漆線、三條捷徑與原始地形都保留，冰脊放在原地形所屬位置。
- 正式遊戲來源：`src/courses/frostbite-basin-horizon.ts`。產生 432 個頂點、840 個三角形，使用既有雪地材質與不透明分塊。低畫質不提交冰脊索引；中、高畫質在末段才提交。Blender 供編輯及校對，不在遊戲另外載入六個網格。
- 雙側面向及斜雪帽已按道路方向校正；保留冰色切面，不拿背面著色模擬正面。終點原畫的彎道透視、冰壁細紋與風雪仍有差異。

在儲存庫根目錄執行（先完成專案的 Node 相依套件安裝）：

```sh
blender -b -t 1 -P assets-src/track-atlas-frostbite-canyon/build-runtime-basin-horizon.py
blender -b -t 1 -P assets-src/track-atlas-frostbite-canyon/build-route-layout.py
blender -b -t 1 --python-exit-code 1 -P assets-src/verify-measured-layout.py -- frostbite-canyon
blender -b assets-src/track-atlas-frostbite-canyon/frostbite-canyon-route-layout.blend -t 1 --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/verify-runtime-basin-horizon.py
```

`verify-runtime-basin-horizon.py` 重新向遊戲提取該層，對照 Blender 各片頂點、三角形索引與 RGB；其他比對器仍獨立查主線、冰台、捷徑與雪地底層。
