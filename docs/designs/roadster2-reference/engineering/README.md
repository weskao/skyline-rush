# 天航 R2｜貼地抽吸、尾翼與推進的遊戲化參考

- [01 貼地抽吸](01-underbody-suction.jpg)：以同分支 Blender 車殼側視呈現。箭頭代表路面附近的低壓示意，不是四個風扇的內部位置。
- [02 主動尾翼與冷氣體推進](02-active-aero-cold-gas.jpg)：用同一台車、同一個尾側鏡位對照收翼／升翼；下方反向箭頭解釋車輛受力和氣體排出方向。沿用 it8 的單道尾燈、RDSTR 牌照區、上排四個短開口和獨立下風道。

圖片是在 Blender 4.3.2 從該分支的車模建構程式重建並渲染，未覆蓋現有 Blender 5.2 主檔、貼圖或遊戲 GLB。實拍照片仍優先，以[實拍外觀索引](../real-prototype/README.md)為準。展示姿態與內部硬體不可視為原型車量測。概念對照：[CellCog 原理解說](https://cellcog.ai/blog/tesla-roadster-physics/)、[Tesla 發表影片](https://www.youtube.com/watch?v=cvKIR-c1SsU)、[Petersen 原型車展品](https://petersen.org/pages/petersen-vehicle/tesla-roadster-thrust-prototype)。

## 已接進遊戲

`src/aero-vfx.js` 依車身**相對路面**的高度控制既有低壓圖層。開啟氣流效果時，車速為零也可看到定格的低壓區；架高道路不再誤判離地。離地時平順淡出，離得過高或吸力設定為零就跳過這次繪製。展廳使用自己的擺拍高度。「減少動態」保留靜態提示。沿用現有 VFX 資源、設定、賽車碰撞及數值，沒有替電機、尾翼或推進添加新的遊戲物理，也不把實車推估值寫入遊戲。

本機迴歸：
```sh
node --test tests/aero-vfx.test.js tests/roadster-fidelity.test.js \
  tests/garage-model-rig.test.js tests/sprint-plume.test.js tests/sprint-plume-flame.test.js
pnpm run typecheck
```

## Blender 補強交接

可直接交給有 Blender 5.2 的執行環境：

> On `feature/roadster2-reference-fidelity` in `weskao/skyline-rush`, preserve the it8 rear and the existing game rig. Open `assets-src/cars/roadster2/roadster2.blend` with Blender 5.2 (the 4.3 reference was rebuilt from source, not a replacement master). Compare `engineering/01-underbody-suction.jpg` and `engineering/02-active-aero-cold-gas.jpg` in `docs/designs/roadster2-reference/` with `real-prototype/03-rear-wheel-detail.jpg` and the real photo sources in `real-prototype/README.md`. Add a review-only scene with a road-contact side pose, a stowed/deployed wing comparison, and a transparent overlay for the low-pressure zone. For external model refinement, change only visible remaining mismatches: continuity of the near-side sill and undertray edge, restrained rear sleeve bevels, and unobstructed lower diffuser at matched low chase FOV. Do not invent tank, duct, or controller internals, and do not change suspension height, wheel centers, nozzle visual anchors, named wing nodes, collisions, or tuning. Verify clearance with the original motion range, review six spokes on both LODs, and render exact matching before/after views. Update the reproducible build/bake scripts and standard/low GLBs only if the exterior geometry changes and those tests pass. Exclude the annotations, cameras, and review planes from the GLBs. Report any remaining gaps without claiming 100% physical parity.

若需重製圖板：在可讀到相容原檔的 Blender 執行 `blender -b <roadster2.blend> -P render-poses.py -- <review-dir>`，再執行 `python make-boards.py <review-dir> .`（Pillow、Noto Sans CJK、DejaVu Sans）。這些輸出只供參考，不進遊戲包。
