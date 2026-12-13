import type { DemoItemStatus } from './wave3-demo-catalog.ts';
import { demoItemStatusText } from './wave3-demo-catalog.ts';
import { formatDate } from './i18n.ts';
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
  equipped: 'equipped',
};

export const garageStateLabel = (state: GarageItemState, locale: string): string =>
  state === 'equipped'
    ? (locale === 'zh-TW' ? '試玩已裝備' : 'Demo equipped')
    : demoItemStatusText(state, locale);

const TIME = { hour: 'numeric', minute: '2-digit' } as const;
const DATE_TIME = { month: 'short', day: 'numeric', ...TIME } as const;

/** When a timed trial ends, in the player's local time; null for no trial, an ended one or the unlimited dev trial. */
export function trialEndsLabel(
  expiresAt: number | undefined, locale: string, now = Date.now(),
): { datetime: string; text: string } | null {
  if (expiresAt === undefined || expiresAt <= now || expiresAt >= Number.MAX_SAFE_INTEGER) return null;
  const end = new Date(expiresAt);
  const sameDay = end.toDateString() === new Date(now).toDateString();
  const lang = locale === 'zh-TW' ? 'zh-TW' : 'en';
  const when = formatDate(end, sameDay ? TIME : DATE_TIME, lang);
  return { datetime: end.toISOString(), text: lang === 'zh-TW' ? `試用至 ${when}` : `Trial ends ${when}` };
}
