import { GARAGE_RELEASE_MODE } from '#garage-release-config';

/** Garage panel labels; `demoStore` names the Wave 3 demo store when it ships. */
export function garagePanelCopy(isChinese: boolean, demoStore: boolean) {
  return isChinese ? {
    showroomShort: '展示間', studioLabel: '展示區 / 01', brandSection: '01 / 賽車工作室', vehicle: '展示車輛', shown: '目前顯示', showroom: '3D 車輛展示間', title: '車庫', open: '檢視模式', back: '結束檢視',
    trial: '試用中', finish: '目前車漆', access: '車款資格', included: '標準配備', starGate: (need: number) => `${need} 顆星解鎖`,
    doorUnavailable: '此車款不支援開門展示',
    hint: '拖曳旋轉，雙指或滾輪縮放', angles: ['車頭', '車尾', '側面', '俯視', '斜後方'], free: '自由視角', angle: '鏡頭角度', prevAngle: '上一個角度', nextAngle: '下一個角度',
    zoomIn: '放大', zoomOut: '縮小', viewOptions: '視角選項', camera: '鏡頭控制', pose: '車輛姿態',
    auto: '環繞', reset: '重設鏡頭', undo: '復原車漆', ground: '地面', flight: '飛行', wing: '尾翼', roof: '開篷', collection: '車漆收藏',
    coming: GARAGE_RELEASE_MODE === 'coming-soon' ? '外觀特效即將推出' : GARAGE_RELEASE_MODE === 'trial' ? '外觀特效免費試用中：重新載入後記住此帳號最後的選擇；不代表永久擁有' : '外觀特效已開放，裝備須具備擁有權', equipped: '已裝備', owned: '已擁有', locked: '未解鎖',
    cosmetic: '外觀不影響車輛性能', restore: '恢復預設車漆',
    preview: '試看', previewing: '試看中', cars: '車款', paints: '車漆', effects: '特效', missions: '任務',
    store: demoStore ? '試玩商城' : '商店展示', collectionTab: '試玩收藏', claimReady: (count: number) => `${count} 項可領取`,
  } : {
    showroomShort: 'Showroom', studioLabel: 'ATELIER / 01', brandSection: '01 / SKYLINE STUDIO', vehicle: 'Showcase vehicle', shown: 'On display', showroom: '3D vehicle showroom', title: 'Garage', open: 'Inspect', back: 'Done',
    trial: 'On trial', finish: 'Current finish', access: 'Vehicle access', included: 'Standard issue', starGate: (need: number) => `${need} stars to unlock`,
    doorUnavailable: 'Door preview unavailable',
    hint: 'Drag to rotate. Pinch or scroll to zoom.', angles: ['Front', 'Rear', 'Side', 'Top', '3/4 view'], free: 'Free view', angle: 'Camera angle', prevAngle: 'Previous angle', nextAngle: 'Next angle',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', viewOptions: 'View options', camera: 'Camera controls', pose: 'Vehicle pose',
    auto: 'Orbit', reset: 'Reset camera', undo: 'Undo paint', ground: 'Ground', flight: 'Flight', wing: 'Wing', roof: 'Roof down', collection: 'Paint collection',
    coming: GARAGE_RELEASE_MODE === 'coming-soon' ? 'Cosmetic VFX coming soon' : GARAGE_RELEASE_MODE === 'trial' ? 'Try VFX for free. Your last pick is remembered on reload for this account; no permanent ownership.' : 'Cosmetic VFX is available; equip requires ownership', equipped: 'Equipped', owned: 'Owned', locked: 'Locked',
    cosmetic: 'Appearance does not change performance', restore: 'Restore default paint',
    preview: 'Preview', previewing: 'Previewing', cars: 'Cars', paints: 'Paints', effects: 'Effects', missions: 'Missions',
    store: demoStore ? 'Demo Store' : 'Store Preview', collectionTab: 'Collection', claimReady: (count: number) => `${count} ready to claim`,
  };
}
