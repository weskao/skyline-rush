# 東京夜行 · 街景與細部建模參考

既有雨夜街景風格的補充圖，共 8 張原始 PNG。圖像為美術參考，不是工程測量圖；請以實際遊戲道路 frame、既有 kit、淨距和預算為準。生成圖不作為運行期貼圖直接載入，實作時優先沿用共用 parametric builder、材質、實例池及 LOD。

| 參考圖 | 建模與配置用途 |
| --- | --- |
| [shopping-street.webp](shopping-street.webp) | 商店街連續門面、暖簾、雨棚與路緣 |
| [residential-alley.webp](residential-alley.webp) | 住宅巷口、屋頂、圍牆、電線及排水 |
| [station-underpass.webp](station-underpass.webp) | 高架鋼梁、橋墩、站梯、單車架及店面 |
| [storefront-kit.webp](storefront-kit.webp) | 四款可重用店面正面／斜視 |
| [street-furniture-kit.webp](street-furniture-kit.webp) | 號誌、護欄、街燈、凸面鏡、候車亭、電線桿、單車架及花台 |
| [curb-utility-detail.webp](curb-utility-detail.webp) | 導盲磚、排水、人孔蓋、電箱、販賣機、空調、屋台 |
| [closeup-yatai.webp](closeup-yatai.webp) | 屋台木結構、暖簾、燈籠與櫃檯近照 |
| [closeup-street-corner.webp](closeup-street-corner.webp) | 街角材質、排水、護欄與交通設施安裝細部 |

原有 [街區圖像索引](../neighborhood-references.md) 與 [專屬車型](../vehicles/README.md) 保留並供交叉參考。實作待辦及驗收狀態以專案根目錄 [TODO.md](../../../../../../TODO.md) 為準。

## 道路標線、交通標誌及實體安全設施

另見[日本道路設施補充圖與全 10 km 路段配置](../road-infrastructure/README.md)，沿用本組美術風格；包含路面標線、交通牌、反光設施及駕駛視角。

## 屋台、居酒屋、燈籠與道路細部精修圖板（2026-12-09）

[六張新增圖板及 Blender 建模規格](model-details/README.md)，包含拉麵屋台多視角、關東煮屋台爆炸拆件、居酒屋側剖面、紙燈籠剖面、道路與人行道剖面及雨夜街景近照。[後續 AI 實作交接](model-details/implementation-prompt.md)。

## 商店街多樣化設計（2026-12-09）

新增 [四張商店街圖板與後續建模規格](shopping-street-variation/README.md)：現代站前商業街、昭和風老街、鐵道高架下商街，以及六種店型的正面／斜視模組。原有圖板保留。新圖僅供美術參考，不代表已完成遊戲實作。
