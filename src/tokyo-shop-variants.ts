import type { TokyoShop } from './tokyo-shops-plan.ts';

/** Stable authored plots, not random every frame. Signed station = road side.
 * Keep the existing shop plan and its cleared house footprint; preserve landmark shops
 * and sockets, using detailed geometry only where the shop fronts can be replaced.
 */
const PLOTS = {
  kissaten: [652, -747, 5138, 4976],
  greengrocer: [-735, 594, 814, 4958],
  bookshop: [769, -4886, 4922],
  konbini: [846, -4646, 4740, -4940],
  pharmacy: [-4628, 4668, -5048, 5084],
  bakery: [-4754, 4722, -4904, 5174],
} as const;

export type TokyoShopVariant = keyof typeof PLOTS;
export const TOKYO_SHOP_VARIANTS = Object.keys(PLOTS) as TokyoShopVariant[];
const byPlot = new Map<number, TokyoShopVariant>(
  TOKYO_SHOP_VARIANTS.flatMap(kind => PLOTS[kind].map(at => [at, kind] as const)),
);

export function tokyoShopVariant(shop: TokyoShop): TokyoShopVariant | undefined {
  return shop.variant ?? byPlot.get(Math.sign(shop.lateral) * shop.at);
}

export const shopVariantNode = (kind: TokyoShopVariant) => 'shop_detail_' + kind;
