# 獲得與解鎖演出

`presentAcquisition(batch)` 是應用程式層的共用展示入口。賽事、任務、商店或背包先完成各自的進度或交易，再將本次新增項目交給展示佇列。目錄中的車款使用共用 3D 運鏡。Vue 應用程式只掛載一個 `AcquisitionReveal`，外部功能端可以直接從 TypeScript、JavaScript 或 Vue 呼叫同一個函式。

## 接口

```ts
import { ACQUISITION_KIND, presentAcquisition } from './acquisition-reveal.ts';

presentAcquisition({
  id: `garage:car:${receipt.operationId}`,
  items: [{
    id: 'crimson-gt',
    kind: ACQUISITION_KIND.CAR,
    status: 'unlocked',
    name: { en: 'Vantaire GT', 'zh-TW': '夜鋒 GT' },
    artwork: {
      src: 'feature-assets/garage-public/car-picker/crimson-gt@3x.webp',
      style: 'cutout',
    },
  }],
});
```

上例的 `receipt` 由呼叫端的解鎖服務提供。請在服務回傳本次成功新增的結果後呼叫，例如 `if (receipt.status === 'completed' && receipt.isNew)`。會員交易請用包含來源及帳號／存檔世代的操作 ID，這樣重試、重送同一張收據或重新渲染時，彈窗只會出現一次。若同一次完成多項，傳入一個 `items` 陣列即可。第一項是開場主視覺。其他項目可切換預覽和套用，按一次「繼續」就能返回原流程。

| 欄位 | 用法 |
| --- | --- |
| `batch.id` | 來源加上唯一操作識別。空批次和已展示批次會回傳 `false`，成功入列回傳 `true`。 |
| `items[].id` | 車款傳入 `CARS` 中的車款 ID，彈窗會從同一目錄取得模型與備援圖。 |
| `kind` | 呼叫端使用 `ACQUISITION_KIND`。`AcquisitionKind` 從常數推導，值維持 `car`、`track`、`paint`、`equipment`、`clothing`、`item`、`medal`、`currency`，可直接供 JSON 與 CSS 使用。種類決定配色、圖示、動態演出和音效。 |
| `status` | `unlocked` 顯示「已解鎖」，`earned` 顯示「已獲得」。 |
| `name` 和 `description` | 項目名稱與選填描述。傳入 `en` 和 `zh-TW`，並優先使用原有目錄的名稱。 |
| `artwork` | 選填。依現有素材使用 `cover`（賽道／車漆圖）、`cutout`（車款／服裝透明圖）或 `icon`（裝備／資源）。推薦以相對於 Vite BASE_URL 的 public 路徑傳入。缺圖時顯示種類圖示。 |
| `equipmentCategory` | 選填。裝備可帶入車庫目錄的分類，播放對應的啟動聲。 |
| `action` | 選填。已登錄的車款和車漆自動使用車庫操作。試玩裝備、服裝和可使用物品可由發放端提供 `{ kind, apply, isApplied? }`，其中 `apply` 呼叫既有服務，成功回傳 `true`。`{ kind: 'track', open }` 會在彈窗關閉後執行導覽。 |
| `quantity` 和 `scope` | 選填。數量以目前語系格式顯示。試玩項目傳 `scope: 'demo'`，顯示「試玩獎勵」。 |

## 現有呼叫端

- 賽後由 `acquisition-race-reveal.ts` 讀取實際結算差異，依車款、賽道、車漆、勳章、試玩資源的順序組成一批。畫面在結果頁顯示後開啟。試玩收據延遲完成時，佇列會等到下個可展示的畫面。
- 試玩任務領取使用成功收據中的正數入帳差額，並包含本次達成的試玩獎盃。試玩商城在兌換成功且外觀已入庫後，用 `storeAcquisitionBatch` 建立裝備批次（含 `equipmentCategory`）並交給 `presentAcquisition`。確認與取消提示由商城播放，成功音由共用彈窗播放一次。
- 夜鋒 GT 在 Classic 正式結算首次達到累計 18 星時加入賽後批次。達標前可在車庫預覽，或啟用一次 24 小時試駕。從試駕轉為永久擁有時，仍會播放一次完整解鎖演出。可在彈窗按「換乘此車」，繼續使用原有結算流程。服裝的領取端可帶入 `kind: 'wear'` 的套用操作。
- 生涯存檔載入、雲端同步、上裝、試看、比賽內即時補給和舊項目沿用各自流程。展示端只處理呼叫端發布的新取得事件。

佇列以 FIFO 顯示獨立操作。比賽進行、倒數、暫停時延後展示。原生 dialog 負責焦點、Escape、瀏覽器返回和背景互動隔離。手機使用相同內容，橫向把展示圖與標題並排。系統「減少動態」、遊戲舒適模式及關閉特效都會使用靜態畫面。每個項目在該批首次顯示時播放對應的動畫和原創合成器音效，再次選取時只播放短提示音。車款、賽道與勳章的旋律會短暫降低背景音樂。切換項目或關閉彈窗會結束本段獎勵音效。音效遵循遊戲的 SFX 音量、靜音及瀏覽器頁面狀態。呼叫端完成發放後只需提交獎勵，揭曉音效由彈窗負責。


## 取得後的操作

- **車款／車漆**顯示「換乘此車」或「套用車漆」，沿用車庫的資格驗證、存檔和即時外觀。換乘會沿用已套用的車漆。
- **試玩商城裝備**顯示「立即試裝」。操作使用兌換收據所屬帳號及存檔世代，再走試玩收藏的上裝流程。套用不會再次扣款。
- **新賽道**顯示「前往賽道」。關閉彈窗後，遊戲會返回準備畫面並記住這條賽道，玩家再按開始。
- **服裝／可使用物品**可使用 `wear`／`use`，由發放端提供上裝或使用服務。勳章及直接入帳的資源顯示「繼續」。
- 主按鈕依類型配色。套用成功後留在目前的獎勵、顯示勾選及結果，並播放既有的裝備確認音。帳號或存檔世代失效時，彈窗顯示失敗提示。鍵盤焦點預設在「繼續」，確保預設操作保留玩家原有配置。

商城、車庫和獲得彈窗的操作圖示共用 `CollectibleIcon.vue`。選中狀態沿用控制項的 ARIA 狀態，套用成功改顯示勾選圖示。原始圖集與 3× 檔案對應見[收藏介面圖示](designs/3x-asset-library/collectible-ui.md)。

## 車款運鏡與畫質

車款共用 5.8 秒的即時 3D 展示。開場先以低角度看車頭，接著切車尾看尾燈與排氣，再橫移顯示側面比例。3.58 秒開始以前側三分之四角度拉遠，讓整台車和車名一起入鏡，最後定格。展間的冷藍與暖橙燈條提供運鏡視差，切鏡時推進原創的立體聲配樂與車輛音效，從引擎預熱、噴口升壓、車側掠過到低鼓與和弦落版。按「繼續」可立即離開。桌面將車名疊在展台下緣，手機直向將展台放在車名上方，矮橫向將兩者並排。鏡頭依每輛車的實際外框及畫布比例自動取景。

Medium 使用車模的低 LOD，High／Ultra 使用完整 GLB。Low、減少動態、舒適模式、關閉特效或模型載入失敗時使用車庫目錄圖。結束運鏡後停在最後一個鏡位，關閉彈窗時釋放模型、貼圖和 WebGL 資源。

## 裝備音效

車庫裝備以原有的目錄 ID 傳入 `kind: 'equipment'`，並將分類填入 `equipmentCategory`。獎勵彈窗依目錄分類播放推進器的點火、氣流的左右穿越、氮氣尾跡的噴射、起跑閃焰的短爆發或甩尾痕跡的輪胎擦地。未列入目錄的裝備仍有共用扣合聲。所有音效由原有的 SFX 音量與靜音設定控制，切換或關閉時淡出目前的立體聲段落。

## Starter cars: player-initiated Garage premiere

The two zero-star cars already belong to the player. The Garage Cars list offers
a separately labeled Watch premiere action for each of them, sourced from the
starter catalog. It reuses `AcquisitionCarStage.vue` and the real factory-painted
3D models and camera beats, not the reward dialog or receipt queue. It neither
equips a car nor changes ownership, inventory, paint or progression. There is no
auto-play on entry and no first-view flag. Low graphics, Reduced Motion,
Comfort Mode, disabled effects or model failure show the existing cutout instead.
Dismissal via Close, Escape or browser Back releases the stage and returns focus
to the launcher. An opaque modal backdrop uses the existing renderer visibility
gate so the Garage does not submit unseen frames behind the premiere.
