import type { ReleaseEntry } from './release-notes.ts';
import { GARAGE_CARS_COPY } from './locales/garage-cars.ts';

// Published entries moved out of release-notes-data.ts to keep it under 400 lines; release-notes-data.ts lists them
// before release-notes-archive-newer.ts, and the dialog picks its newest five from the combined list.
export const LATEST_ARCHIVED_RELEASE_NOTES: readonly ReleaseEntry[] = [
  {
    version: '0.33.0', date: '2026-11-22', image: null,
    video: {
      desktop: {
        src: { en: 'whats-new/gt-premiere/gt-premiere.desktop.en.mp4', 'zh-TW': 'whats-new/gt-premiere/gt-premiere.desktop.zh-TW.mp4' },
        poster: { en: 'whats-new/gt-premiere/gt-premiere.desktop.en.jpg', 'zh-TW': 'whats-new/gt-premiere/gt-premiere.desktop.zh-TW.jpg' }
      },
      mobile: {
        src: { en: 'whats-new/gt-premiere/gt-premiere.mobile.en.mp4', 'zh-TW': 'whats-new/gt-premiere/gt-premiere.mobile.zh-TW.mp4' },
        poster: { en: 'whats-new/gt-premiere/gt-premiere.mobile.en.jpg', 'zh-TW': 'whats-new/gt-premiere/gt-premiere.mobile.zh-TW.jpg' }
      }
    },
    highlights: [
      {
        id: 'gt-unlock', kind: 'new', image: null,
        title: { en: `Earn the ${GARAGE_CARS_COPY.en['car.crimson-gt']} at 18 stars`, 'zh-TW': `18 顆星解鎖${GARAGE_CARS_COPY['zh-TW']['car.crimson-gt']}` },
        description: {
          en: 'Collect 18 Career stars to keep it for good, or start a one-time 24-hour test drive in the Garage. A new unlock scene shows off every car you win.',
          'zh-TW': '集滿 18 顆生涯星星就能永久擁有，或先在車庫試駕 24 小時；新的解鎖畫面會帶你欣賞每台贏得的車。'
        }
      },
      {
        id: 'rival-fleet', kind: 'new', image: null,
        video: {
          desktop: {
            src: { en: 'whats-new/rival-fleet/rival-fleet.desktop.en.mp4', 'zh-TW': 'whats-new/rival-fleet/rival-fleet.desktop.zh-TW.mp4' },
            poster: { en: 'whats-new/rival-fleet/rival-fleet.desktop.en.jpg', 'zh-TW': 'whats-new/rival-fleet/rival-fleet.desktop.zh-TW.jpg' }
          },
          mobile: {
            src: { en: 'whats-new/rival-fleet/rival-fleet.mobile.en.mp4', 'zh-TW': 'whats-new/rival-fleet/rival-fleet.mobile.zh-TW.mp4' },
            poster: { en: 'whats-new/rival-fleet/rival-fleet.mobile.en.jpg', 'zh-TW': 'whats-new/rival-fleet/rival-fleet.mobile.zh-TW.jpg' }
          }
        },
        title: { en: 'A varied motorsport field of rivals', 'zh-TW': '對手賽車陣容更多樣' },
        description: {
          en: 'Rivals now race as sculpted motorsport cars, restyled and shuffled every race, so each starting grid looks different.',
          'zh-TW': '對手換上全新賽車造型，每場重新配色洗牌，每次起跑的陣容都不一樣。'
        }
      },
      {
        id: 'startup-screen', kind: 'new', image: { en: 'whats-new/startup-screen/startup.en.webp', 'zh-TW': 'whats-new/startup-screen/startup.zh-TW.webp' },
        title: { en: 'A new Skyline Rush startup screen', 'zh-TW': '全新啟動畫面' },
        description: {
          en: 'A full-screen welcome with fresh artwork greets you on every launch, fitted to phones, tablets and desktops.',
          'zh-TW': '每次開啟都會看到全新美術的歡迎畫面，手機、平板與電腦都完整呈現。'
        }
      },
      {
        id: 'drift-trail-styles', kind: 'new', image: 'whats-new/drift-trail-styles/garage-drift-trails.webp',
        title: { en: 'Five new drift trail styles', 'zh-TW': '五款全新漂移痕跡' },
        description: {
          en: 'Preview and try Embercut, Prism Ribbon, Glacier Fracture, Voltage Arc and Nebula Dust for free in Garage Effects. Equip one to leave its trail on the road.',
          'zh-TW': '到車庫「特效」即時預覽並免費試用熾焰、虹光流帶、裂冰晶痕、霓電弧與星雲微塵。裝備後，漂移時就會在路面留下你選的痕跡。'
        }
      },
      {
        id: 'rival-items', kind: 'new', image: null,
        video: {
          desktop: {
            src: { en: 'whats-new/rival-items/rival-items.desktop.en.mp4', 'zh-TW': 'whats-new/rival-items/rival-items.desktop.zh-TW.mp4' },
            poster: { en: 'whats-new/rival-items/rival-items.desktop.en.jpg', 'zh-TW': 'whats-new/rival-items/rival-items.desktop.zh-TW.jpg' }
          },
          mobile: {
            src: { en: 'whats-new/rival-items/rival-items.mobile.en.mp4', 'zh-TW': 'whats-new/rival-items/rival-items.mobile.zh-TW.mp4' },
            poster: { en: 'whats-new/rival-items/rival-items.mobile.en.jpg', 'zh-TW': 'whats-new/rival-items/rival-items.mobile.zh-TW.jpg' }
          }
        },
        title: { en: 'Rivals fight back with Freeze and EMP', 'zh-TW': '對手也會用冰凍與 EMP' },
        description: {
          en: 'Rivals can hit you with Freeze or EMP. Your car frosts over or crackles with gold lightning, and a center countdown shows how long it lasts.',
          'zh-TW': '對手會用冰凍或 EMP 攻擊你：車身結霜或竄出金色電弧，畫面中央也會倒數效果剩餘時間。'
        }
      },
      {
        id: 'sky-spiral-life', kind: 'improvement', image: null,
        video: {
          desktop: {
            src: { en: 'whats-new/sky-spiral/sky-spiral.desktop.en.mp4', 'zh-TW': 'whats-new/sky-spiral/sky-spiral.desktop.zh-TW.mp4' },
            poster: { en: 'whats-new/sky-spiral/sky-spiral.desktop.en.jpg', 'zh-TW': 'whats-new/sky-spiral/sky-spiral.desktop.zh-TW.jpg' }
          },
          mobile: {
            src: { en: 'whats-new/sky-spiral/sky-spiral.mobile.en.mp4', 'zh-TW': 'whats-new/sky-spiral/sky-spiral.mobile.zh-TW.mp4' },
            poster: { en: 'whats-new/sky-spiral/sky-spiral.mobile.en.jpg', 'zh-TW': 'whats-new/sky-spiral/sky-spiral.mobile.zh-TW.jpg' }
          }
        },
        title: { en: 'A brighter Sky Spiral', 'zh-TW': '天際螺旋更明亮' },
        description: {
          en: 'Sky Spiral now races under a bright day sky. Higher graphics settings add cloud-sea landmarks, circling seabirds and a drifting airship.',
          'zh-TW': '天際螺旋換上明亮白天；較高畫質還有雲海地標、盤旋海鳥與飄浮飛船。'
        }
      },
      {
        id: 'lobby-refresh', kind: 'improvement', image: { en: 'whats-new/lobby/track-rail.en.webp', 'zh-TW': 'whats-new/lobby/track-rail.zh-TW.webp' },
        title: { en: 'A fresh look for lobby, Garage and podium', 'zh-TW': '大廳、車庫與頒獎台煥然一新' },
        description: {
          en: 'New artwork across the race lobby, Garage and podium, easier track browsing, and all race options in one Settings page with clearer tabs.',
          'zh-TW': '賽事大廳、車庫與頒獎台換上新美術，選賽道更順手，賽事選項集中在同一個設定頁，分頁也更清楚。'
        }
      },
      {
        id: 'garage-inspect', kind: 'improvement', image: { en: 'whats-new/garage-inspect/inspect.en.webp', 'zh-TW': 'whats-new/garage-inspect/inspect.zh-TW.webp' },
        title: { en: 'Inspect your car in the Garage', 'zh-TW': '在車庫近看愛車' },
        description: {
          en: 'Open Inspect to look your car over up close. The camera follows the section you open: the exhaust for Effects, the flank for Paints.',
          'zh-TW': '開啟檢視模式近看愛車，鏡頭會跟著你開啟的分頁：特效看排氣口，車漆看車身側面。'
        }
      },
      {
        id: 'setting-toasts', kind: 'improvement', image: { en: 'whats-new/setting-toasts/toast.en.webp', 'zh-TW': 'whats-new/setting-toasts/toast.zh-TW.webp' },
        title: { en: 'Clear feedback when you toggle a setting', 'zh-TW': '切換設定有清楚提示' },
        description: {
          en: 'Sound, Airflow and Auto accelerate show a quick ON or OFF badge. Turning Visual effects off now always asks first.',
          'zh-TW': '音效、氣流與自動加速切換時會跳出開／關標示；關閉視覺特效前每次都會先確認。'
        }
      },
      {
        id: 'road-runs-on', kind: 'improvement', image: { en: 'whats-new/minimap-gaps/minimap-gaps.en.webp', 'zh-TW': 'whats-new/minimap-gaps/minimap-gaps.zh-TW.webp' },
        title: { en: 'Roads keep going past the finish', 'zh-TW': '終點之後道路繼續延伸' },
        description: {
          en: 'Every course now runs on beyond the finish line instead of ending in mid-air, and the route map marks each gap in the road.',
          'zh-TW': '各賽道的路在終點後不再斷在半空，路線小地圖也會標出每一處路面缺口。'
        }
      },
      {
        id: 'drift-brake', kind: 'improvement', image: null,
        title: { en: 'Smoother drift braking', 'zh-TW': '漂移煞車更順' },
        description: {
          en: 'Braking mid-drift now eases you smoothly out of the slide. On phones, the brake is harder to hit by accident and stays clear of your steering thumbs.',
          'zh-TW': '漂移中煞車會平順收尾；手機煞車更不易誤觸，也不再干擾轉向拇指。'
        }
      },
      { id: 'race-stopwatch', kind: 'new', image: { en: 'whats-new/race-stopwatch/stopwatch.en.webp', 'zh-TW': 'whats-new/race-stopwatch/stopwatch.zh-TW.webp' },
        title: { en: 'Keep time with the new race clock', 'zh-TW': '全新賽事計時器' },
        description: { en: 'A stopwatch beside your position tracks every run, with clear cues for the start, pause and finish.', 'zh-TW': '名次旁新增碼錶，跑了多久一眼就能看見；起跑、暫停與完賽也有清楚提示。' }
      },
      { id: 'sprint-flames', kind: 'new', image: null,
        video: {
          desktop: {
            src: { en: 'whats-new/sprint-flames/sprint-flames.desktop.en.mp4', 'zh-TW': 'whats-new/sprint-flames/sprint-flames.desktop.zh-TW.mp4' },
            poster: { en: 'whats-new/sprint-flames/sprint-flames.desktop.en.jpg', 'zh-TW': 'whats-new/sprint-flames/sprint-flames.desktop.zh-TW.jpg' }
          },
          mobile: {
            src: { en: 'whats-new/sprint-flames/sprint-flames.mobile.en.mp4', 'zh-TW': 'whats-new/sprint-flames/sprint-flames.mobile.zh-TW.mp4' },
            poster: { en: 'whats-new/sprint-flames/sprint-flames.mobile.en.jpg', 'zh-TW': 'whats-new/sprint-flames/sprint-flames.mobile.zh-TW.jpg' }
          }
        },
        title: { en: 'Three ways to light up your thrusters', 'zh-TW': '三種加速尾焰，各有特色' },
        description: { en: 'BOOST, NITRO and both together now have distinct flames and race cues. Preview all three looks on your car in the Garage.', 'zh-TW': 'BOOST、NITRO 與兩者齊開都有專屬尾焰及提示；到車庫就能預覽三種效果。' }
      },
      { id: 'chasm-rescue', kind: 'improvement', image: null,
        title: { en: 'Bigger jumps, better recoveries', 'zh-TW': '斷崖更刺激，重返賽道更輕鬆' },
        description: { en: 'Sky Spiral\'s wider gaps need a fast BOOST launch or flight. Fall in and you return to safe ground; keep missing one gap and you get a lift past it.', 'zh-TW': '天際螺旋的寬闊斷崖需要高速 BOOST 或飛行才能通過；掉下去會回到安全路面，同一處連續失足還會助你越過。' }
      },
      { id: 'reward-quick-equip', kind: 'improvement', image: null,
        title: { en: 'Equip your rewards right away', 'zh-TW': '新獎勵，一鍵裝備' },
        description: { en: 'When you earn a new car or item, equip it straight from the reveal instead of hunting for it in the Garage.', 'zh-TW': '獲得新車或新裝備時，就能直接在獎勵畫面套用，不必再回車庫尋找。' }
      },
      { id: 'first-frame-quality', kind: 'fix', image: null,
        title: { en: 'Your chosen graphics, right from the start', 'zh-TW': '一開跑就是選好的畫質' },
        description: { en: 'Tracks, cars and effects now appear in your selected quality from the first race view, without flashing a lower-quality scene.', 'zh-TW': '賽道、車子與特效從第一個比賽畫面就使用你選的畫質，不再先閃出低畫質場景。' }
      },
      { id: 'phone-audio-return', kind: 'fix', image: null,
        title: { en: 'Sound returns after interruptions', 'zh-TW': '手機中斷後，聲音回來了' },
        description: { en: 'Alarms, calls and notifications no longer leave your race silent. Tap back into the game to bring music and sound effects back.', 'zh-TW': '鬧鐘、來電或通知打斷遊戲後，返回並點一下畫面，就能繼續聽見音樂與音效。' }
      },
      {
        id: 'finished-rivals', kind: 'fix', image: null,
        title: { en: 'Finished rivals stay on the road', 'zh-TW': '已完賽對手不會消失' },
        description: {
          en: 'Rivals that cross the line stay visible and can still be bumped while you finish.',
          'zh-TW': '對手過線後仍留在賽道上，你完賽時依然看得到、也能碰撞。'
        }
      },
      {
        id: 'account-confirm', kind: 'fix', image: null,
        title: { en: 'Account actions confirm in the game', 'zh-TW': '帳號操作改由遊戲內確認' },
        description: {
          en: 'Switching accounts, importing and deleting Cloud Save now ask in a game dialog instead of a browser pop-up.',
          'zh-TW': '切換帳號、匯入與刪除雲端存檔，現在都在遊戲內視窗確認，不再跳出瀏覽器視窗。'
        }
      }
    ]
  },
];
