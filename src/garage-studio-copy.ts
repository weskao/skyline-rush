import type { garageSections } from './garage-view-state.ts';

export const garageSectionGlyph = { cars: '▱', paints: '◈', effects: '✦', missions: '⚑', store: '▣', collection: '▦' };

const SECTIONS = {
  cars: ['PRIVATE BAY / 01', '專屬車位 / 01', 'Choose, inspect and personalize your car.', '選車、檢視與個人化你的車輛。'],
  paints: ['PAINT LAB / 02', '車漆工坊 / 02', 'Compare finishes on the live car before applying.', '在實車上比較車漆，確認後再套用。'],
  effects: ['AERO LAB / 03', '特效工坊 / 03', 'Preview your signature effects on the live car.', '在實車上預覽你的外觀特效。'],
  missions: ['PADDOCK / 04', '賽事後勤 / 04', 'Track your progress and claim eligible rewards.', '查看任務進度並領取符合資格的獎勵。'],
  store: ['DEMO LAB / 05', '試玩展區 / 05', 'Local trial, resettable. No real payments.', '本機試玩、可重設；無任何真實付費。'],
  collection: ['VAULT / 06', '收藏庫 / 06', 'Review what you have unlocked and equipped.', '查看已取得及已裝備的試玩外觀。'],
} as const;

export function studioChapter(section: (typeof garageSections)[number], inspection: boolean, isChinese: boolean) {
  const [englishKicker, chineseKicker, en, zh] = inspection
    ? ['INSPECTION / STUDIO', '工作室 / 檢視', 'Inspect the live vehicle from any angle.', '從各個角度檢視實際車輛。'] as const
    : SECTIONS[section];
  return { kicker: isChinese ? chineseKicker : englishKicker, description: isChinese ? zh : en };
}
