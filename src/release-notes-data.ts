import type { ReleaseClip, ReleaseEntry } from './release-notes.ts';
import { LATEST_ARCHIVED_RELEASE_NOTES } from './release-notes-archive-latest.ts';
import { NEWER_ARCHIVED_RELEASE_NOTES } from './release-notes-archive-newer.ts';
import { ARCHIVED_RELEASE_NOTES } from './release-notes-archive.ts';
import { RECENT_ARCHIVED_RELEASE_NOTES } from './release-notes-archive-recent.ts';

// Announcements are written for players, never generated directly from developer commits.
// Every published version keeps its entry (and any image under public/) for good, older ones in
// release-notes-archive-recent.ts then release-notes-archive.ts; the dialog only shows the newest RECENT_RELEASE_LIMIT of them. scripts/check-release-notes.mjs
// stops a release whose version has no entry. The coming release is written as `version: UPCOMING`, never a number:
// it shows as upcoming until the release commit bumps package.json, which names it (resolveUpcoming in release-notes.ts).
export const UPCOMING = 'upcoming';

const localizedMedia = (slug: string, extension: string, variant?: string) => {
  const stem = `whats-new/${slug}/${slug}${variant ? `.${variant}` : ''}`;
  return { en: `${stem}.en.${extension}`, 'zh-TW': `${stem}.zh-TW.${extension}` };
};
const clip = (slug: string, variant: 'desktop' | 'mobile'): ReleaseClip => ({
  src: localizedMedia(slug, 'mp4', variant), poster: localizedMedia(slug, 'jpg', variant),
});
const video = (slug: string) => ({ desktop: clip(slug, 'desktop'), mobile: clip(slug, 'mobile') });

export const RELEASE_NOTES: readonly ReleaseEntry[] = Object.freeze([
  // Upcoming announcement baseline (2026-12-26; draft, not a release date):
  // Previous release: v0.35.0 (d19afa170ec86016be3d9416d01445d79f4c6a8f).
  // Source range: v0.35.0..1c98f948 (develop). The prepared 0.35.1 hotfix was never tagged, so its sign-in note ships here.
  // Left out: scenery on tracks still marked Coming Soon, the locally built desktop app, and fine visual or loading fixes.
  {
    version: UPCOMING, date: '2026-12-26', image: null,
    highlights: [
      {
        id: 'solar-vortex-gt', kind: 'new', image: localizedMedia('solar-vortex-gt', 'webp'), video: video('solar-vortex-gt'),
        responsiveImages: { portrait: localizedMedia('solar-vortex-gt', 'webp', 'portrait') },
        title: { en: 'New car: Solar Vortex GT', 'zh-TW': '新車登場：日渦 GT' },
        description: { en: 'Buy it in the Garage for 1,400 points: a two-seater with scissor doors and a hardtop that opens and closes. Its Solar Sprint paint is free.', 'zh-TW': '到車庫用 1,400 點購買雙座的日渦 GT，配備剪刀門與可開合硬頂；塗裝「曜黑競速黃」免費使用。' }
      },
      {
        id: 'home-screen-install', kind: 'new', image: localizedMedia('home-screen-install', 'webp'),
        responsiveImages: { portrait: localizedMedia('home-screen-install', 'webp', 'portrait') },
        title: { en: 'Install the game on your device', 'zh-TW': '把遊戲裝到你的裝置' },
        description: { en: 'Add Skyline Rush to your home screen or desktop and open it like an app. Find it in Settings, under Display & HUD.', 'zh-TW': '把 Skyline Rush 加到主畫面或桌面，像 App 一樣開啟。安裝按鈕就在遊戲設定的「畫面與 HUD」。' }
      },
      {
        id: 'roof-shortcut', kind: 'new', image: null,
        title: { en: 'Open the roof with one key', 'zh-TW': '一鍵開合車頂' },
        description: { en: 'Playing with a keyboard? Press O to open or close the roof on a car that has one, or pick another key in Settings.', 'zh-TW': '用鍵盤玩時，駕駛有活動車頂的車款，按 O 就能開合車頂，也能在設定換成其他按鍵。' }
      },
      {
        id: 'race-instrument-deck', kind: 'improvement', image: localizedMedia('race-instrument-deck', 'webp'),
        responsiveImages: { portrait: localizedMedia('race-instrument-deck', 'webp', 'portrait') },
        title: { en: 'Race info, easier to read', 'zh-TW': '賽況資訊，一眼看清' },
        description: { en: 'Your rank, time, standings and minimap now share one matching look, so they are easier to read. The speed dial gains a red zone and a brighter needle.', 'zh-TW': '名次、時間、車手排名與小地圖換上一致的儀表板風格，更好閱讀；時速表也新增紅線區，指針更明亮。' }
      },
      {
        id: 'roadside-scenery', kind: 'improvement', image: localizedMedia('roadside-scenery', 'webp'),
        title: { en: 'More to see along the road', 'zh-TW': '沿途風景更豐富' },
        description: { en: 'Spot cracked roads and fallen rock on Canyon Skyway, street trees in Taipei Heritage, and wet roads and deeper woods on Aurora Pass.', 'zh-TW': '峽谷天橋多了龜裂路面與落石，台北古都街邊種上行道樹，極光山道則有濕亮路面與更茂密的森林。' }
      },
      {
        id: 'account-avatar', kind: 'improvement', image: null,
        title: { en: 'Your account, right on Home', 'zh-TW': '首頁就能看到你的帳號' },
        description: { en: 'After you sign in with Google, your profile picture appears on the Home screen. Select it to manage your cloud save.', 'zh-TW': '使用 Google 登入後，首頁會顯示你的大頭貼，點一下即可管理雲端存檔。' }
      },
      {
        id: 'google-sign-in', kind: 'fix', image: null,
        title: { en: 'More reliable Google sign-in', 'zh-TW': 'Google 登入更順利' },
        description: { en: 'On a computer with a slow connection, the Google sign-in window is less likely to be blocked. If it still is, the game asks you to allow pop-ups.', 'zh-TW': '電腦網路較慢時，Google 登入視窗較不容易被瀏覽器封鎖。若仍被封鎖，遊戲會提醒你允許彈出式視窗。' }
      },
      {
        id: 'flight-obstacles', kind: 'fix', image: null,
        title: { en: 'See what you can hit in flight', 'zh-TW': '飛行時不再撞上隱形障礙' },
        description: { en: 'The posts you see beside flight lanes now match where you can hit them. On Tokyo Afterdark shortcuts, hidden bridges no longer stop you in midair.', 'zh-TW': '飛行路線旁的立柱，看到的位置就是會撞到的位置；在東京夜行的捷徑飛行時，也不會再被看不見的橋擋下。' }
      },
      {
        id: 'rivals-under-roofs', kind: 'fix', image: null,
        title: { en: 'Rivals no longer fly through tunnel roofs', 'zh-TW': '對手不再飛穿隧道頂' },
        description: { en: 'Rivals flying inside a tunnel now stay below its roof, where you can see and chase them.', 'zh-TW': '對手在隧道裡飛行時，現在會留在隧道頂下方，讓你看得到、也追得上。' }
      },
      {
        id: 'phone-rim-cards', kind: 'fix', image: null,
        title: { en: 'Easier wheel rim shopping on phones', 'zh-TW': '手機挑輪框更方便' },
        description: { en: 'Each wheel rim card now fits on a phone screen, with its Equip button in full view.', 'zh-TW': '輪框卡片現在能完整顯示在手機畫面上，「裝備」按鈕也不會再被切掉。' }
      },
    ],
  },
  // Upcoming announcement baseline (2026-12-16; draft, not a release date):
  // Previous release: v0.34.0 (5385120068c7a39c562e0c4d459067ca061aee2d).
  // Source range: v0.34.0..9e1245b2ec86d275127a3387adf6174c2e9c3245 (develop, 2189 commits).
  // Continuation: reviewed 9e1245b2ec86d275127a3387adf6174c2e9c3245..e2bc34b798dd9ac22e6a60b1c225d21952a62441
  // (develop integration of UI and track atlas; do not replace the original source range).
  // Keep the entry upcoming until the release version is assigned and the notes are approved.
  // Continuation: audited e2bc34b798dd9ac22e6a60b1c225d21952a62441..3bbf11e114fb8dc95d2cde72f8a35de93be1ac67
  // (published develop, 151 commits; player build capture, excluding Solar Vortex GT).
  // Continuation: audited 3bbf11e114fb8dc95d2cde72f8a35de93be1ac67..912ecf06d016573284e809a97098196d856bfe76
  // (published develop, 14 commits; Harbor and UI integration, locked player build).
  // Continuation: audited 912ecf06d016573284e809a97098196d856bfe76..5c3f29af61f51383bb06bbf5f05f04df0c3f7615
  // (published develop, one commit; portrait Results Next chevron).
  // Continuation: audited 5c3f29af61f51383bb06bbf5f05f04df0c3f7615..7855fad1c8c47f2408615e1adac7e380cdbb0423
  // (published develop, one test-only commit).
  // Continuation: audited 7855fad1c8c47f2408615e1adac7e380cdbb0423..3e0903a018936cd7df81a754ea23e7bb59104333
  // (published develop, one test-only commit; Tokyo Tower race entry).
  // Continuation: audited 3e0903a018936cd7df81a754ea23e7bb59104333..b7b3a56deaf4f0801f2f7e1a03a7a94946476ae2 (published develop; wheel rims, airflow,
  // Garage portrait fixes) and rechecked v0.34.0..b7b3a56deaf4f0801f2f7e1a03a7a94946476ae2 for shipped features missing from the draft: added the
  // wheel rims and the pre-race film; both still need real-game media before the release review.
  // Continuation: audited b7b3a56deaf4f0801f2f7e1a03a7a94946476ae2..a94942da86e86ba718379c8d991ed7d6c3bc7fb0
  // and winner presentation through 3a1548a278162bf6f8fdedf8f73da479a36eef41, plus loading fix
  // 437c6d1c562e42e9a4ff7d746e4c7ebe4d38e551; integrated through 1cdc253cb43add969e7698d70ee51a441690aa7b.
  // This cutoff includes the default-off vehicle gate and its compatible night-light coverage.
  // Continuation: audited 1cdc253cb43add969e7698d70ee51a441690aa7b..350239b5e6583920cf6f3997b455c10cdec41bf5.
  // Later R2 lamps, low beams, winner layout and test fixes are covered by the same 15 highlights;
  // media was captured at the preceding runtime cutoff, using the unchanged shared acquisition camera.
  // Continuation: audited 350239b5e6583920cf6f3997b455c10cdec41bf5..92923ac98d81dc537b5a7b94f8e54a3a26cd3158
  // (published develop): rebuilt start call and first-place confetti cannons and laurel; both clips re-recorded.
  // Released as v0.35.0 (tag date 2026-12-22); stamped when the next notes began.
  {
    version: '0.35.0', date: '2026-12-22', image: null,
    highlights: [
      {
        id: 'riftfin-t2', kind: 'new', image: localizedMedia('riftfin-t2', 'webp'), video: video('riftfin-t2'),
        responsiveImages: { portrait: localizedMedia('riftfin-t2', 'webp', 'portrait') },
        title: { en: 'New car: Riftfin T2', 'zh-TW': '新車登場：裂鰭 T2' },
        description: { en: 'Earn 12 Career stars to unlock the Riftfin T2, a new car with twin rear jets. Its Matte Gray paint fits every car.', 'zh-TW': '累積 12 顆生涯星星即可解鎖配備雙後噴口的裂鰭 T2。新塗裝「消光灰」適用於所有車款。' }
      },
      {
        id: 'cyan-widebody-gt', kind: 'new', image: localizedMedia('cyan-widebody-gt', 'webp'), video: video('cyan-widebody-gt'),
        responsiveImages: { portrait: localizedMedia('cyan-widebody-gt', 'webp', 'portrait') },
        title: { en: 'New car: Cyan Widebody GT', 'zh-TW': '新車登場：蒼鋒 GT' },
        description: { en: 'The Cyan Widebody GT joins the Garage, with a wide stance, four rear exhausts and doors you can open in Inspect. Earn 24 Career stars to unlock it.', 'zh-TW': '蒼鋒 GT 加入車庫：寬體車身、四出尾管，還能在檢視模式打開車門。集滿 24 顆生涯星星即可解鎖。' }
      },
      {
        id: 'wheel-rims', kind: 'new',
        // Announcement stills are public; do not import the unreleased Studio catalog or models.
        gallery: [
          { id: 'arc-3', title: { en: 'Crescent Arc', 'zh-TW': '裂月三孔' }, image: 'whats-new/wheel-rims/arc-3.webp' },
          { id: 'fork-6', title: { en: 'Champagne Fork', 'zh-TW': '六組分叉輻' }, image: 'whats-new/wheel-rims/fork-6.webp' },
          { id: 'bridge-5', title: { en: 'Silver Bridge', 'zh-TW': '五橋式肋' }, image: 'whats-new/wheel-rims/bridge-5.webp' },
          { id: 'lattice', title: { en: 'Cross Lattice', 'zh-TW': '雙層網格' }, image: 'whats-new/wheel-rims/lattice.webp' },
          { id: 'slot-8', title: { en: 'Octane Eight', 'zh-TW': '八窗厚盤' }, image: 'whats-new/wheel-rims/slot-8.webp' },
        ],
        title: { en: 'New wheel rims for every car', 'zh-TW': '全新輪框，每台車都能裝' },
        description: { en: 'Choose from five new wheel rims in the Garage, see them up close on your car, and fit the ones you own to any car.', 'zh-TW': '在車庫挑選五款全新輪框，近距離預覽裝上的樣子；已擁有的輪框每台車都能裝。' }
      },
      {
        id: 'pre-race-cinematic', kind: 'new', image: localizedMedia('pre-race-cinematic', 'webp'),
        responsiveImages: { portrait: localizedMedia('pre-race-cinematic', 'webp', 'portrait') },
        title: { en: 'A short film before the countdown', 'zh-TW': '倒數前的開場短片' },
        description: { en: 'A short film sets the scene on the starting grid before the countdown. Tap to skip, or turn on Skip pre-race cinematic in Settings.', 'zh-TW': '倒數前會先播放起跑線短片。點一下即可跳過，也能在設定開啟「跳過賽前動畫」。' }
      },
      {
        id: 'tokyo-afterdark-rebuilt', kind: 'improvement', image: localizedMedia('tokyo-afterdark-rebuilt', 'webp'),
        responsiveImages: { portrait: localizedMedia('tokyo-afterdark-rebuilt', 'webp', 'portrait') },
        title: { en: 'Tokyo Afterdark, rebuilt', 'zh-TW': '東京夜行全面改版' },
        description: { en: 'Race rebuilt Tokyo streets with shops, food stalls, buses and taxis as trains cross overhead. Explore neighborhood shortcuts with a new Japanese racing remix.', 'zh-TW': '重新打造的東京街道有商店、路邊攤、公車與計程車，列車從頭頂駛過。探索巷弄捷徑，搭配全新的日式賽車混音配樂。' }
      },
      {
        id: 'drift-trails', kind: 'improvement', image: localizedMedia('drift-trails', 'webp'),
        responsiveImages: { portrait: localizedMedia('drift-trails', 'webp', 'portrait') },
        title: { en: 'Richer drift trails', 'zh-TW': '甩尾軌跡更豐富' },
        description: { en: 'All six drift trails look richer, and you can replay each preview in the Garage.', 'zh-TW': '六款甩尾軌跡特效全面升級，還能在車庫重播預覽。' }
      },
      {
        id: 'garage-inspection-workshop', kind: 'improvement', image: localizedMedia('garage-inspection-workshop', 'webp'),
        responsiveImages: { portrait: localizedMedia('garage-inspection-workshop', 'webp', 'portrait') },
        title: { en: 'Take a closer look in the Garage', 'zh-TW': '在車庫近距離賞車' },
        description: { en: 'Switch camera angles, zoom in and open the doors with the Inspect controls, on a computer or a phone.', 'zh-TW': '在檢視模式切換鏡頭、拉近細看，還能打開車門，電腦和手機都能用。' }
      },
      {
        id: 'landscape-race-results', kind: 'improvement', image: localizedMedia('landscape-race-results', 'webp'),
        responsiveImages: { landscape: localizedMedia('landscape-race-results', 'webp', 'landscape') },
        title: { en: 'Race results are easier to read', 'zh-TW': '完賽成績更好讀' },
        description: { en: 'See finish details on a phone held sideways, read every lap time in Circuit Race, then select Race again for another run.', 'zh-TW': '手機橫拿時更容易查看完賽資訊，環道競速的每圈時間也能完整顯示。想再挑戰就按「再跑一次」。' }
      },
      {
        id: 'endless-highway-opening', kind: 'improvement', video: video('endless-highway-opening'),
        title: { en: 'A familiar start to Endless Highway', 'zh-TW': '無盡公路，從熟悉的路段出發' },
        description: { en: 'Start on familiar roads, like the streets of Neon Downtown, then see what lies ahead as the highway keeps going.', 'zh-TW': '從熟悉的路段出發，例如霓虹都會的街道，再沿著不斷延伸的公路探索。' }
      },
      {
        id: 'track-poster-gallery', kind: 'improvement', image: localizedMedia('track-poster-gallery', 'webp'),
        responsiveImages: { portrait: localizedMedia('track-poster-gallery', 'webp', 'portrait'), landscape: localizedMedia('track-poster-gallery', 'webp', 'landscape') },
        title: { en: 'Browse tracks by poster', 'zh-TW': '滑動海報，挑選賽道' },
        description: { en: 'Swipe through track posters and filter by category on wider screens. Your selected track opens in view, while portrait phones keep the compact grid.', 'zh-TW': '較寬的畫面可滑動海報並依類別篩選，開啟時會先顯示目前選擇的賽道；手機直向維持格狀版面。' }
      },
      {
        id: 'race-grid-loading', kind: 'fix', image: localizedMedia('race-grid-loading', 'webp'),
        responsiveImages: { portrait: localizedMedia('race-grid-loading', 'webp', 'portrait') },
        title: { en: 'A clear view while your track gets ready', 'zh-TW': '賽道準備中，預覽不間斷' },
        description: { en: 'A track preview stays visible while your selection loads, without a blank screen when you confirm. Quick loads go straight to the grid.', 'zh-TW': '確認賽道後，準備期間會持續顯示預覽，不再閃過空白畫面；載入很快時則直接進入起跑線。' }
      },
      {
        id: 'countdown-tail-light-sweep', kind: 'improvement', video: video('countdown-tail-light-sweep'),
        title: { en: 'A livelier start on the grid', 'zh-TW': '起跑倒數更有臨場感' },
        description: { en: 'Start lights, a rising crowd and a bell-and-brass count build to a ringing GO. Stratosway R2, Vantaire GT and Cyan Widebody GT tail lights sweep outward.', 'zh-TW': '起跑燈號、逐漸高漲的觀眾聲與鐘聲銅管的倒數，一路堆疊到更高亢的 GO；天航 R2、夜鋒 GT 和蒼鋒 GT 的尾燈由中央向兩側亮起。' }
      },
      {
        id: 'first-place-confetti', kind: 'improvement', video: video('first-place-confetti'),
        title: { en: 'Cheers and confetti for the winner', 'zh-TW': '冠軍衝線，全場歡呼' },
        description: { en: 'Win a race and the grandstand erupts. Confetti cannons fire over your results, with a larger victory portrait and a gold laurel marking first place.', 'zh-TW': '拿下第一名，看台觀眾爆出歡呼；彩紙砲在完賽成績上方噴發，放大的車手慶祝圖像與金色桂冠標示你的冠軍。' }
      },
      {
        id: 'night-running-lights', kind: 'improvement', image: localizedMedia('night-running-lights', 'webp'),
        responsiveImages: { portrait: localizedMedia('night-running-lights', 'webp', 'portrait') },
        title: { en: 'Lights that follow the scene', 'zh-TW': '車燈隨環境自動亮起' },
        description: { en: 'Front and rear lights turn on automatically in dark scenes and poor weather, with tunnel lighting on Alpine Rail Pass.', 'zh-TW': '夜間或天候昏暗時，前後車燈會自動亮起；駛入山岳鐵道的隧道時也會亮燈。' }
      },
      {
        id: 'starter-car-premieres', kind: 'new', image: localizedMedia('starter-car-premieres', 'webp'),
        responsiveImages: { portrait: localizedMedia('starter-car-premieres', 'webp', 'portrait') },
        title: { en: 'Replay vehicle premieres in the Garage', 'zh-TW': '在車庫重看車款亮相' },
        description: { en: 'Replay the Stratosway R2 premiere from the Garage, or watch the Riftfin T2 premiere again after unlocking it.', 'zh-TW': '在車庫隨時重播天航 R2 的亮相，解鎖裂鰭 T2 後也能再次欣賞它登場。' }
      },
    ],
  },
  // Upcoming announcement baseline (2026-12-02; draft, not a release date):
  // Previous release: v0.33.0 (97d1771a8450ee166d077b3a5a99891c12111e0f).
  // Source range: v0.33.0..d0341e1d1035e2668dd8d638bb7c75105bf6850a (develop, 534 commits).
  // Released as v0.34.0 (tag date 2026-12-03); stamped when the next notes began.
  {
    version: '0.34.0', date: '2026-12-03', image: null,
    video: video('tokyo-hyperdrive'),
    highlights: [
      {
        id: 'tokyo-hyperdrive', kind: 'new', image: null,
        title: { en: 'Two powered roads in Tokyo Afterdark', 'zh-TW': '東京夜行雙充能路段' },
        description: { en: 'Drive through two glowing energy corridors to recharge while racing. Watch the charge indicator and time your next BOOST or FLY.', 'zh-TW': '駛過兩段發光的充能道路即可在行駛中補充電量，留意充能提示，掌握下一次 BOOST 或 FLY 的時機。' }
      },
      {
        id: 'track-downloads', kind: 'new', image: localizedMedia('track-downloads', 'webp'),
        responsiveImages: { portrait: localizedMedia('track-downloads', 'webp', 'portrait') },
        title: { en: 'Download tracks your way', 'zh-TW': '賽道下載更自由' },
        description: { en: 'Download tracks one at a time or choose Download All, follow progress and cancel anytime. If a track has an update, get it before racing on it.', 'zh-TW': '可逐一下載或更新賽道，也可選擇「下載全部」，查看總進度並隨時取消。賽道若有更新，需先完成更新才能開跑。' }
      },
      {
        id: 'home-mode-preview', kind: 'new', video: video('home-mode-preview'),
        title: { en: 'Preview each race mode before you start', 'zh-TW': '開跑前預覽各種賽事模式' },
        description: { en: 'See a distinct preview and quick rules for each mode, and tell at a glance whether a course is ready to race or still a preview.', 'zh-TW': '每種賽事模式都有專屬預覽與簡明玩法，賽道是可開跑還是僅供預覽也一目了然。' }
      },
      {
        id: 'tutorial-coach', kind: 'improvement', video: video('tutorial-coach'),
        title: { en: 'A clearer driving coach', 'zh-TW': '駕駛教學更清楚' },
        description: { en: 'A compact coach sits above the road, clear of your controls. Lessons follow your AUTO setting, and you resume when you\'re ready.', 'zh-TW': '精簡的教學提示位於車道上方，不遮擋操作。課程會配合你的 AUTO 設定引導，準備好再繼續。' }
      },
      {
        id: 'touch-auto-nitro', kind: 'improvement', image: localizedMedia('touch-auto-nitro', 'webp'),
        responsiveImages: { landscape: localizedMedia('touch-auto-nitro', 'webp', 'landscape') },
        title: { en: 'More room for NITRO with AUTO', 'zh-TW': 'AUTO 開啟時 NITRO 更好按' },
        description: { en: 'On touch screens, AUTO hides the accelerator and expands NITRO into the freed space. Turn AUTO off to get your accelerator back.', 'zh-TW': '觸控裝置開啟 AUTO 時會收起油門，讓 NITRO 按鈕加寬；關閉 AUTO 即可恢復油門。' }
      },
      {
        id: 'corner-driving', kind: 'fix', image: null,
        title: { en: 'Steering stays in your hands', 'zh-TW': '轉向操控由你掌握' },
        description: { en: 'AUTO handles acceleration, not steering. Ease off the steering input to hold your line through bends without automatic sideways movement.', 'zh-TW': 'AUTO 只負責加速，不會自行轉向。鬆開方向操作後，車輛不再因彎道自動向側邊移動，讓你掌握行駛路線。' }
      },
      {
        id: 'launch-flare', kind: 'improvement', video: video('launch-flare'),
        title: { en: 'Launch flares light up the countdown', 'zh-TW': '起跑閃焰點亮倒數' },
        description: { en: 'With a launch flare equipped, two waves of light surround your car during the countdown.', 'zh-TW': '裝備起跑閃焰後，倒數時車身周圍會亮起兩波光效。' }
      },
      {
        id: 'race-notice-lane', kind: 'improvement', image: localizedMedia('race-notice-lane', 'webp'),
        responsiveImages: { portrait: localizedMedia('race-notice-lane', 'webp', 'portrait') },
        title: { en: 'Race alerts stay out of your way', 'zh-TW': '賽中提示更清楚不擋操作' },
        description: { en: 'Halfway, Freeze and EMP alerts sit higher to keep the road and controls clear. Speed and flight gauges stay visible through the countdown and GO.', 'zh-TW': '半程、冰凍與 EMP 提示移到較上方，留出道路和操作空間。倒數到起跑時，速度和飛行儀表都看得見。' }
      },
      {
        id: 'showcase-camera', kind: 'improvement', image: localizedMedia('showcase-camera', 'webp'),
        title: { en: 'Matching camera controls on Home and in Garage', 'zh-TW': '首頁與車庫鏡頭操作更一致' },
        description: { en: 'Use the same compact camera arrows on Home and in the Garage. Switch views easily and keep more room for the car.', 'zh-TW': '首頁與車庫使用一致的精簡鏡頭切換按鈕，輕鬆切換視角，也保留更多空間欣賞愛車。' }
      },
      {
        id: 'whats-new-entry', kind: 'improvement', image: localizedMedia('whats-new-entry', 'webp'),
        title: { en: 'Find What\'s New more easily', 'zh-TW': '新版公告更容易找到' },
        description: { en: 'Open What\'s New from the welcome screen or Home. Each unread version keeps its dot until you open that version.', 'zh-TW': '從歡迎畫面或首頁即可開啟新版本公告。每個版本各有未讀圓點，點開該版本後才會消失。' }
      },
      {
        id: 'adaptive-minimap', kind: 'new', image: localizedMedia('adaptive-minimap', 'webp'),
        responsiveImages: { portrait: localizedMedia('adaptive-minimap', 'webp', 'portrait') },
        title: { en: 'Two ways to read the race map', 'zh-TW': '雙模式競速小地圖' },
        description: { en: 'Choose the full course or nearby roads in Display settings.', 'zh-TW': '可在顯示設定中選擇「完整賽道」或「附近路況」。' }
      },
      {
        id: 'route-navigation', kind: 'improvement', image: localizedMedia('route-navigation', 'webp'),
        responsiveImages: { portrait: localizedMedia('route-navigation', 'webp', 'portrait') },
        title: { en: 'See the road ahead and where you have been', 'zh-TW': '清楚掌握前方與已行駛路線' },
        description: { en: 'The nearby map faces your driving direction and marks roads you have covered in orange. The larger desktop map is easier to read.', 'zh-TW': '附近路況會隨行駛方向呈現，已行駛道路以橘色標示；電腦版小地圖也放大，讓路線更容易辨識。' }
      },
      {
        id: 'route-preview', kind: 'new', image: localizedMedia('route-preview', 'webp'),
        responsiveImages: { portrait: localizedMedia('route-preview', 'webp', 'portrait') },
        title: { en: 'Open a larger route preview', 'zh-TW': '放大預覽完整賽道路線' },
        description: { en: 'Tap or click the route map on Home or in the track chooser to inspect the course before you race.', 'zh-TW': '在首頁或賽道選擇畫面點選路線圖，即可放大查看完整路線，開跑前先掌握賽道。' }
      },
      {
        id: 'road-pickup-visibility', kind: 'improvement', image: localizedMedia('road-pickup-visibility', 'webp'),
        responsiveImages: { portrait: localizedMedia('road-pickup-visibility', 'webp', 'portrait') },
        title: { en: 'Spot road pickups sooner', 'zh-TW': '道路道具更容易辨識' },
        description: { en: 'Pickup markers are easier to spot from a distance, on dark tracks and on smaller screens, helping you plan your next move.', 'zh-TW': '遠處、昏暗賽道與小螢幕上的道路道具更容易辨識，讓你提早掌握位置並規劃下一步。' }
      },
      {
        id: 'adaptive-graphics', kind: 'new', image: localizedMedia('adaptive-graphics', 'webp'),
        responsiveImages: { portrait: localizedMedia('adaptive-graphics', 'webp', 'portrait') },
        title: { en: 'Optional adaptive resolution', 'zh-TW': '可開啟自適應解析度' },
        description: { en: 'Turn on Adaptive resolution in Display settings, and resolution adjusts automatically when the frame rate stays low, helping keep the race smooth.', 'zh-TW': '在顯示設定中開啟「自適應解析度」，畫面持續掉幀時會自動調整解析度，讓競速更流暢。' }
      },
      {
        id: 'race-performance', kind: 'improvement', image: null,
        title: { en: 'Lighter on your device during races', 'zh-TW': '比賽更省裝置資源' },
        description: { en: 'Race scenery and effects use less of your device’s resources. Pausing or opening a full-screen menu gives it a further break.', 'zh-TW': '比賽中的景物與特效更省裝置資源，暫停或開啟全螢幕選單時也能進一步減輕負擔。' }
      },
      {
        id: 'neon-flight-clearance', kind: 'improvement', image: localizedMedia('neon-flight-clearance', 'webp'),
        responsiveImages: { portrait: localizedMedia('neon-flight-clearance', 'webp', 'portrait') },
        title: { en: 'More room to fly in Neon Downtown', 'zh-TW': '霓虹都會飛行空間改善' },
        description: { en: 'Fly with more room above the streets and around the rail crossing, while buildings and other solid obstacles still matter.', 'zh-TW': '在霓虹都會的街道與鐵路交會區飛行時，有更充裕的空間；仍須留意建築物及其他實體障礙。' }
      },
      {
        id: 'remembered-track', kind: 'improvement', image: localizedMedia('remembered-track', 'webp'),
        responsiveImages: { portrait: localizedMedia('remembered-track', 'webp', 'portrait') },
        title: { en: 'Your chosen track gets ready on startup', 'zh-TW': '啟動時自動準備上次選擇的賽道' },
        description: { en: 'The game gets your last selected track ready as it starts, so you can get racing sooner.', 'zh-TW': '遊戲啟動時會先準備好你上次選擇的賽道，讓你更快開跑。' }
      },
      {
        id: 'race-restart', kind: 'fix', image: null,
        title: { en: 'Smoother restarts and trips Home', 'zh-TW': '重新比賽與返回首頁更順暢' },
        description: { en: 'Return Home without reloading the game. The route map now updates when you restart, and Driving Controls can be opened after you finish.', 'zh-TW': '返回首頁不必重新載入遊戲；重新比賽時路線圖會正確更新，完賽後也能開啟駕駛操作設定。' }
      }
    ]
  },
  ...LATEST_ARCHIVED_RELEASE_NOTES,
  ...NEWER_ARCHIVED_RELEASE_NOTES,
  ...RECENT_ARCHIVED_RELEASE_NOTES,
  ...ARCHIVED_RELEASE_NOTES,
]);
