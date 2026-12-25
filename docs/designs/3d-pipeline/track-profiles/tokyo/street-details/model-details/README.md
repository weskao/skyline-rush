# 東京夜行 — 屋台、居酒屋與道路細節建模參考（2026-12-09）

本資料夾是追加的寫實雨夜美術參考，供後續 AI / Blender 精修使用；不是已整合的執行時資產。延續原街景圖的暖色紙燈、深色帶水木材、金屬與冷藍濕路面。以下圖板的尺寸標註、剖切、構造與道路示意是概念設計，不能直接當作日本法規、工程施工圖或實測資料；模型比例以現有資產、manifest、賽道淨空為準。

## 圖板索引

| 圖板 | 適用資產 | 需要還原的細節 |
|---|---|---|
| [拉麵屋台：多視角與開放式構造](ramen-yatai-cutaway.webp) | TOK-YATAI-01 | 可拆布棚、支架、暖簾、推車輪軸、金屬檯面、鍋具、櫃體、木凳 |
| [拉麵屋台：檯面下方與車體爆炸拆解](ramen-yatai-underbody-exploded.webp) | TOK-YATAI-01 | 木構底盤、輪軸、調整支腳、把手、檯面、開啟櫃門、器具與棚架 |
| [關東煮屋台：多視角與爆炸拆解](oden-yatai-cutaway.webp) | TOK-YATAI-02 | 木車、瓦楞/木製屋頂、玻璃展示罩、分格保溫槽、鍋、推把、輪軸 |
| [居酒屋：外觀與建築剖面](izakaya-cutaway.webp) | TOK-IZAKAYA-01 | 瓦屋檐、格子窗、柱梁、暖簾、門窗、內部吧台、桌椅、瓶架 |
| [燈籠與店面組件](lantern-and-shop-kit.webp) | 共用街景組件 | 和紙罩、竹肋、上下金屬帽、掛環、燈泡、壁燈、暖簾、木格門 |
| [路緣、人行道、道路剖面](sidewalk-road-section.webp) | 既有道路基礎設施與屋台配置 | 排水溝、路緣石、導盲磚、護欄錨座、濕路配色、足夠的人行與車道淨空 |
| [街景材質近照](storefront-street-closeups.webp) | 所有商店及小物 | 鋼材、木紋、和紙、布料、蒸氣、濕路反射與近距離細節 |

原拉麵圖板是開放式外觀與正背面；追加的拉麵爆炸拆解圖提供檯面下方櫃體、車架與輪軸的概念參考，關東煮的爆炸拆解圖則可參考其屋頂、櫃體、輪軸及器具拆件。各圖板皆為視覺參考；不要複製生成圖的錯字、重複字符、幾何透視錯誤或不合理機構。招牌字樣以可校對的「ラーメン」「おでん」「居酒屋」為準，避免真實商標。

[本批生成提示詞與來源](prompts.md) · [交接給後續實作 AI 的英文指令](implementation-prompt.md)

## 與既有參考／資產的關係

- [街景原始圖板](../README.md)，例如 [屋台近照](../closeup-yatai.webp)、[商店組件](../storefront-kit.webp)、[街角](../closeup-street-corner.webp)。
- [街景實作清冊](../../street-life-manifest.md)：沿用現成資產識別碼、既有路段和尺寸，不新增重複資產系統。
- [日本道路相關參考](../../road-infrastructure/README.md)：已有標線、號誌、實體設備的實作基礎；本批只補足材質、接縫、垂直構造與鄰接街景，不把概念圖內的標線當作法規圖。
- Blender 工作來源：`assets-src/tokyo-yatai/`（`tokyo-yatai.blend`、`build.py`、`stalls.py`、`species.py`）、`assets-src/tokyo-shops/`（`tokyo-shops.blend`、`build.py`）、`assets-src/tokyo-street-infra/`；先閱讀各自 asset brief / README 並遵循現有匯出流程。
- 路段及執行時：先讀取 `src/tokyo-yatai-plan.ts`、`src/tokyo-yatai-manifest.ts`、`src/tokyo-shops-manifest.ts`、`src/tokyo-street-infra-planner.ts`、`src/tokyo-road-decals.ts`、`src/tokyo-street-infra.ts`，以及其實際調用關係。

## 後續實作規格

依現有清冊，TOK-YATAI-01 為 3.98 × 2.65 × 2.10 m、TOK-YATAI-02 為 2.76 × 2.32 × 1.71 m、TOK-IZAKAYA-01 為 8.28 × 6.71 × 6.39 m（寬 × 高 × 深）；以後續分支的最新實測清冊為準。

1. 優先用現有模型做 before/after；沿用 canonical bounds、樞軸、材質、LOD、資產 ID、輸出名稱和 collider，不為圖板重新設計賽道。
2. 屋台配件分成架體、屋頂、暖簾掛桿、車輪、檯面、器具與凳；需要相對運動的才獨立，靜態小件合併或實例化，LOD1 只保留輪廓和燈牌。
3. 居酒屋分外部模組（屋簷、木格、門窗、掛燈、雨遮）與可從道路看見的室內假深度／近景室內。背面不可見部件不做無效細分。不要把整張圖板貼成模型表面。
4. 紙燈用共享暖色 emissive、粗糙度與材質變體；不為每顆燈配置獨立即時燈。可見近景竹肋用幾何或法線，遠景用低模；門窗、暖簾保留遮擋與透光層次。
5. 延續日本靠左車流、現有道路標線實作、排水與路緣緩衝；屋台、凳、招牌都留在既有退縮地或可用人行空間，不能占用導盲磚、車道、路口視線、碰撞／檢查點範圍。全地圖檢查而非每段強制放置，車站商業區優先，住宅段點綴，高架／橋隧／軌道區避免不合理店面配置。
6. 檢查雨夜、不同曝光及畫質：紙燈亮但不過曝、濕路材質有反射但不呈鏡面、鍋蒸氣採共用低成本效果（低畫質可關閉）、車速下遠景輪廓可辨識。防止 z-fighting、穿模、浮空、反法線、透明排序問題。
7. 遵循現有 Blender Z-up／GLB Y-up、原始座標方向與接地樞軸；應用 rotation/scale、正確 normals、UV、材質與 meshopt/GLB 匯出，逐資產重測尺寸及三角面數。按現有測試門檻驗收，不放寬預算。
8. 保留低畫質 fallback、資源載入與釋放行為；批次／instancing、材質共用、LOD 切換及可見性裁剪；量測同攝影機同設定的 draw calls、三角面、GPU 負載和手機長時間表現。不可無依據地提高預算。
9. 驗收至少含正／側／後／四分之三視角、剖面部件、玩家駕駛視角、日夜/雨夜對照、全路段與行車碰撞回歸、低/中/高畫質與現有 CI；提供截圖與實測記錄。

屋台與居酒屋的 Blender 重建、遊戲串接、前後對照及剩餘驗收請見[實作與驗證紀錄](review/README.md)。
