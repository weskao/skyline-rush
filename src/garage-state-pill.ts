import type { DemoItemStatus } from './wave3-demo-catalog.ts';
import { demoItemStatusText } from './wave3-demo-catalog.ts';
import type { GarageStateTone } from './garage-design-tokens.ts';

export type GarageItemState = DemoItemStatus | 'equipped';

/** Reuses the collectible UI icons already shipped for the Collection filters. */
export const GARAGE_STATE_ICON: Record<GarageItemState, string> = {
  'preview-only': 'inspect',
  trial: 'pending',
  'demo-unlocked': 'unlocked',
  locked: 'locked',
  equipped: 'check',
};

export const GARAGE_STATE_TONE: Record<GarageItemState, GarageStateTone> = {
  'preview-only': 'neutral',
  trial: 'trial',
  'demo-unlocked': 'owned',
  locked: 'neutral',
  equipped: 'owned',
};

export const garageStateLabel = (state: GarageItemState, locale: string): string =>
  state === 'equipped'
    ? (locale === 'zh-TW' ? '試玩已裝備' : 'Demo equipped')
    : demoItemStatusText(state, locale);
