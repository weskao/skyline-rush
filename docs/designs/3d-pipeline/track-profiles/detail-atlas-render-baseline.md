# 賽道場景成本｜軟體 WebGL 抽樣

基準提交：`5abcfac3a0a7a97e5608fb1b509d17ec0f8e96eb`。由 SwiftShader 在橫式視窗下重播各賽道第一站附近的固定場景；12 張圖各測低、中、高畫質，共 36 筆，未見 WebGL 錯誤。低畫質未掛載圖集地標，中、高畫質已掛載。

數字為 **draw calls／三角面**，包含車輛和當時場景。位置約 30–31 m，各畫質不一定完全同鏡位。不是全線峰值、GPU 記憶體位元組、裝置幀率或溫度。

| 賽道 | 低 | 中 | 高 |
| --- | ---: | ---: | ---: |
| [canyon](canyon/TODO.md) | 119／54,357 | 136／57,777 | 136／59,593 |
| [aurora](aurora/TODO.md) | 123／47,077 | 141／49,737 | 141／51,209 |
| [taipei](taipei/TODO.md) | 190／40,139 | 303／56,209 | 338／69,641 |
| [alpine](alpine/TODO.md) | 169／46,310 | 242／58,374 | 259／65,956 |
| [coastal](coastal/TODO.md) | 178／41,201 | 250／49,477 | 269／56,753 |
| [cosmic](cosmic/TODO.md) | 163／36,661 | 232／45,621 | 251／52,069 |
| [dune-tempest](dune-tempest/TODO.md) | 126／56,639 | 143／58,387 | 143／58,387 |
| [monsoon-ruins](monsoon-ruins/TODO.md) | 161／64,267 | 178／104,467 | 178／104,467 |
| [skyfall-archipelago](skyfall-archipelago/TODO.md) | 102／22,959 | 121／27,759 | 121／30,319 |
| [volcanic-crown](volcanic-crown/TODO.md) | 132／35,615 | 173／37,187 | 173／37,187 |
| [stormline-megacity](stormline-megacity/TODO.md) | 195／27,809 | 212／29,197 | 212／29,197 |
| [frostbite-canyon](frostbite-canyon/TODO.md) | 128／61,037 | 145／62,161 | 145／62,161 |

要重測請在欲驗證的提交執行：
```sh
ATLAS_RENDER_BUDGET=1 ATLAS_SOFTWARE_WEBGL=1 ATLAS_VIEW=landscape \
  ATLAS_CAPTURE_DIR=.atlas-budget node scripts/verify-track-atlas-browser.mjs
```

若要判斷是否能在手機穩定使用，另依[驗收清單](detail-atlas-acceptance.md)執行相同路線與裝置下的幀時間和溫升對照。

### 2026-12-11｜直式進場抽樣

遊戲程式 `9a42398`。SwiftShader、390 × 844 CSS、減少動態。每圖三種畫質各一個第一站附近的停車鏡位。所有低畫質均未掛載細部地標；中、高畫質均看得到地標。三欄為繪製數／三角面。這不是相同鏡位的版本 A/B、全線成本、幀率或溫度。

| 賽道 | 低 | 中 | 高 |
| --- | ---: | ---: | ---: |
| canyon | 113／49,145 | 130／52,563 | 130／54,379 |
| aurora | 116／43,305 | 134／45,823 | 134／47,295 |
| taipei | 198／40,211 | 312／57,193 | 345／71,909 |
| alpine | 162／41,268 | 235／51,400 | 236／56,712 |
| coastal | 157／42,085 | 235／48,615 | 242／54,471 |
| cosmic | 132／31,829 | 165／36,945 | 170／39,605 |
| dune-tempest | 121／52,195 | 137／52,023 | 137／52,023 |
| monsoon-ruins | 151／67,465 | 167／105,361 | 167／105,361 |
| skyfall-archipelago | 101／23,471 | 120／28,181 | 120／30,741 |
| volcanic-crown | 132／36,163 | 149／37,719 | 149／37,719 |
| stormline-megacity | 154／27,901 | 174／28,989 | 174／28,989 |
| frostbite-canyon | 122／47,709 | 139／48,509 | 139／48,509 |

12 圖繪製中位數：132／157／158。最高點均在台北古都：198／312／345。軟體場景成本不代替實機幀時間與溫升。
