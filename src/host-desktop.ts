import type * as Host from './host-web.ts';
import './host-desktop.css';

export const TRACK_DOWNLOADS: typeof Host.TRACK_DOWNLOADS = false;
export const HOST_COPY: typeof Host.HOST_COPY = {
  en: {
    'cloud.title': 'Backup files',
    'cloud.imported': 'Backup imported and saved on this device.',
    'photo.ready': 'PNG prepared. Choose where to save it.',
    'vfx.fps.note': 'Auto holds a steady 60 FPS and drops to 30 only after sustained missed frames. 90/120 FPS are manual and need display support; Quality stays independent.',
    'error.webgl': 'WebGL 2 could not start. Update your system, then open the game again.',
    'error.contextLost': 'The WebGL graphics connection was lost. Quit and open the game again to start a new race.',
  },
  'zh-TW': {
    'cloud.title': '備份檔案',
    'cloud.imported': '已匯入備份，並儲存在本裝置。',
    'photo.ready': 'PNG 已產生，請選擇儲存位置。',
    'vfx.fps.note': '自動模式維持穩定 60 FPS，只在持續掉幀時才降到 30；90／120 FPS 為手動選項，需螢幕支援，畫質仍可獨立選擇。',
    'error.webgl': '無法啟動 WebGL 2。請更新系統，然後重新開啟遊戲。',
    'error.contextLost': 'WebGL 圖形連線已中斷。請結束並重新開啟遊戲，即可開始新的比賽。',
  },
};
