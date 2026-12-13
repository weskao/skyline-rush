import { findDemoItem } from './wave3-demo-catalog.ts';
import type { Wave3DemoItem } from './wave3-demo-catalog.ts';
import type { SkinCategory, SkinId } from './garage-skin-catalog.ts';
import { demoBalance } from './wave3-demo-settlement.ts';
import { demoCurrencyLabel } from './wave3-currency-view.ts';
import type { ExperienceSnapshot } from './wave3-experience-contract.ts';

/** The card and category the Trial Shop opens on when another screen links to one item. */
export function storeEntryFor(id: unknown): { id: SkinId; category: SkinCategory } | null {
  const item = findDemoItem(id);
  return item ? { id: item.id, category: item.category } : null;
}

/** Demo currency still missing before an item can be redeemed; 0 when affordable or not for sale. */
export const demoShortfall = (item: Wave3DemoItem, snapshot: ExperienceSnapshot): number =>
  item.currency && item.demoPrice !== null ? Math.max(0, item.demoPrice - demoBalance(snapshot, item.currency)) : 0;

/** Coin and diamond balances shown beside demo points in the Trial Shop wallet. */
export const secondaryWalletRows = (snapshot: ExperienceSnapshot, locale: string) =>
  (['coins', 'diamonds'] as const).map(currency => ({
    currency, value: demoBalance(snapshot, currency), label: demoCurrencyLabel(currency, locale),
    art: currency === 'coins' ? 'wallet-coin' as const : 'wallet-diamond' as const,
  }));
