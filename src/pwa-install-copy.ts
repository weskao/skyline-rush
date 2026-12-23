import type { Locale } from './locale-preference.ts';

export const INSTALL_COPY = {
  en: {
    kicker: 'PIT LANE / QUICK LAUNCH',
    title: 'Your next race, one tap away.',
    description: 'Add Skyline Rush to your device and launch straight from your own app icon.',
    benefit: 'Standalone window',
    benefit2: 'Your own game shortcut',
    native: 'Install Skyline Rush',
    manual: 'Add Skyline Rush to your device',
    later: 'Not now',
    close: 'Dismiss install invitation',
    done: 'Got it',
    guides: {
      ios: ['Open the browser Share menu.', 'Choose Add to Home Screen. If it is not offered, open Skyline Rush in Safari.', 'Turn on Open as Web App if shown, then tap Add.'],
      android: ['Open the browser menu.', 'Choose Install app or Add to Home screen if available.', 'Confirm to add the game icon.'],
      desktop: ['Open the browser menu or address bar install action.', 'Choose Install Skyline Rush if offered.', 'Confirm to launch in a standalone window.'],
      mac: ['In Safari, open the File menu.', 'Select Add to Dock.', 'Confirm to launch from the Dock.'],
    },
  },
  'zh-TW': {
    kicker: '維修站 / 快速啟動',
    title: '下一場比賽，一點即達。',
    description: '將 Skyline Rush 加到你的裝置，透過專屬遊戲圖示直接開啟。',
    benefit: '獨立遊戲視窗',
    benefit2: '專屬遊戲捷徑',
    native: '安裝 Skyline Rush',
    manual: '將 Skyline Rush 加到裝置',
    later: '稍後再說',
    close: '關閉安裝提示',
    done: '知道了',
    guides: {
      ios: ['開啟瀏覽器的分享選單。', '選擇「加入主畫面」。若沒有這個選項，請使用 Safari 開啟 Skyline Rush。', '若畫面有「以網頁 App 開啟」，請開啟它，再點選「加入」。'],
      android: ['開啟瀏覽器選單。', '若有提供「安裝應用程式」或「加到主畫面」，請選取。', '確認後即可加入遊戲圖示。'],
      desktop: ['開啟瀏覽器選單或網址列的安裝功能。', '若有提供「安裝 Skyline Rush」，請選取。', '確認後即可用獨立視窗開啟遊戲。'],
      mac: ['在 Safari 開啟「檔案」選單。', '選擇「加入 Dock」。', '確認後即可從 Dock 開啟遊戲。'],
    },
  },
} as const satisfies Record<Locale, object>;
