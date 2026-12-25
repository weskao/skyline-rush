import type { Locale } from './locale-preference.ts';

export const INSTALL_COPY = {
  en: {
    title: 'Install Skyline Rush',
    benefit: 'Launch straight from your app icon.',
    install: 'Install',
    help: 'How to install',
    cancel: 'Cancel',
    manual: 'Install Skyline Rush',
    guideTitle: 'Install with your browser',
    done: 'Close',
    guides: {
      ios: ['Share → Add to Home Screen → Add.', 'If shown, enable Open as Web App. If unavailable, open this page in Safari.'],
      android: ['Browser menu → Install app / Add to Home screen → Confirm.'],
      desktop: ['Use the address-bar install icon or browser menu → Install app → Confirm, if offered.'],
      mac: ['Safari Share or File menu → Add to Dock → Add.'],
      'firefox-android': ['Firefox menu → Install → Add.'],
      'firefox-windows': ['Select the web app icon in Firefox’s address bar and confirm.', 'Requires Firefox 143+ (150+ from Microsoft Store). If missing, update Firefox or use Chrome/Edge.'],
      unsupported: ['This browser may not support installation here. Use Chrome or Edge, or Safari on a supported Mac.'],
    },
  },
  'zh-TW': {
    title: '安裝 Skyline Rush',
    benefit: '透過專屬遊戲圖示直接開啟。',
    install: '安裝',
    help: '安裝方式',
    cancel: '取消',
    manual: '安裝 Skyline Rush',
    guideTitle: '透過瀏覽器安裝',
    done: '關閉',
    guides: {
      ios: ['分享 → 加入主畫面 → 加入。', '若有「以網頁 App 開啟」，請開啟。若無此功能，請用 Safari 開啟此頁。'],
      android: ['瀏覽器選單 → 安裝應用程式／加到主畫面 → 確認。'],
      desktop: ['若有提供安裝功能，請使用網址列圖示或瀏覽器選單 → 安裝應用程式 → 確認。'],
      mac: ['Safari 分享或檔案選單 → 加入 Dock → 加入。'],
      'firefox-android': ['Firefox 選單 → 安裝 → 加入。'],
      'firefox-windows': ['點選 Firefox 網址列的網頁 App 圖示並確認。', '需 Firefox 143 以上版本（Microsoft Store 版需 150 以上）。若未顯示，請更新或改用 Chrome／Edge。'],
      unsupported: ['此瀏覽器可能不支援安裝。請改用 Chrome、Edge，或支援此功能的 Mac Safari。'],
    },
  },
} as const satisfies Record<Locale, object>;
