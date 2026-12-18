/** Shared across pricing, generation, preview and rendering. IDs are persisted in the Wave 3 checkpoint. */
export const WHEEL_RIMS = [
  { id: 'rim-arc-3', file: 'arc-3', name: { en: 'Crescent Arc', 'zh-TW': '裂月三孔' }, finish: { en: 'Cobalt and teal', 'zh-TW': '鈷藍・青綠切邊' }, cost: 160 },
  { id: 'rim-fork-6', file: 'fork-6', name: { en: 'Champagne Fork', 'zh-TW': '六組分叉輻' }, finish: { en: 'Satin champagne', 'zh-TW': '香檳緞金' }, cost: 260 },
  { id: 'rim-bridge-5', file: 'bridge-5', name: { en: 'Silver Bridge', 'zh-TW': '五橋式肋' }, finish: { en: 'Diamond-cut silver', 'zh-TW': '鑽石切削銀' }, cost: 340 },
  { id: 'rim-lattice', file: 'lattice', name: { en: 'Cross Lattice', 'zh-TW': '雙層網格' }, finish: { en: 'Teal and copper', 'zh-TW': '青綠・暖銅' }, cost: 460 },
  { id: 'rim-slot-8', file: 'slot-8', name: { en: 'Octane Eight', 'zh-TW': '八窗厚盤' }, finish: { en: 'Plum and copper', 'zh-TW': '梅紫・銅橘中心環' }, cost: 580 },
] as const;

export type WheelRimId = typeof WHEEL_RIMS[number]['id'];
export type WheelRimPick = WheelRimId | 'factory';
const byId = new Map<string, typeof WHEEL_RIMS[number]>(WHEEL_RIMS.map(rim => [rim.id, rim]));
export const wheelRim = (id: string) => byId.get(id);
export const RIM_MODEL_DIR = 'models/wheel-rims/';
