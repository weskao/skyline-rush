import { SKIN_CATEGORIES } from './garage-skin-catalog.ts';
import type { SkinCategory } from './garage-skin-catalog.ts';
import { GARAGE_ICONS } from './garage-icon-map.ts';
import type { GarageIcon } from './garage-icon-map.ts';

/** Runtime Trial Shop categories: "all", the five VFX catalog categories and the rim catalog. */
export type ShopCategoryId = 'all' | SkinCategory | 'wheel-rims';
type Label = Readonly<{ en: string; 'zh-TW': string }>;
export type ShopCategory = Readonly<{ id: ShopCategoryId; kind: 'skins' | 'rims'; label: Label }>;

const LABELS: Record<ShopCategoryId, Label> = {
  all: { en: 'All', 'zh-TW': '全部' },
  thruster: { en: 'Thrusters', 'zh-TW': '推進器' },
  airflow: { en: 'Airflow', 'zh-TW': '氣流' },
  'nitro-trail': { en: 'NITRO trails', 'zh-TW': '氮氣尾跡' },
  'launch-flare': { en: 'Launch flares', 'zh-TW': '起跑閃焰' },
  'drift-trail': { en: 'Drift trails', 'zh-TW': '甩尾痕跡' },
  'wheel-rims': { en: 'Wheel rims', 'zh-TW': '輪框' },
};

const category = (id: ShopCategoryId): ShopCategory =>
  Object.freeze({ id, kind: id === 'wheel-rims' ? 'rims' : 'skins', label: LABELS[id] });

export const GARAGE_SHOP_CATEGORIES: readonly ShopCategory[] = Object.freeze(
  (['all', ...SKIN_CATEGORIES, 'wheel-rims'] as const).map(category),
);

export const shopCategoryLabel = (id: ShopCategoryId, locale: string): string =>
  LABELS[id][locale === 'zh-TW' ? 'zh-TW' : 'en'];

export const shopCategoryIcon = (id: ShopCategoryId): GarageIcon => GARAGE_ICONS[`shop:${id}`];
