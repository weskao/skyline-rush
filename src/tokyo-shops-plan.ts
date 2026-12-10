import { clearsTokyoSideStreet, type TokyoPlacement } from './tokyo-layout.ts';
import { TOKYO_SHOP_EXTENSIONS } from './tokyo-street-density.ts';
import type { TokyoShopVariant } from './tokyo-shop-variants.ts';
import { TOKYO_SHOP_PIECES } from './tokyo-shops-manifest.ts';

export { TOKYO_SHOP_PIECES };

export const TOKYO_SHOP_STREETS = [[540, 880], [4620, 5300]] as const;
export const TOKYO_SHOP_FRONT_REACH = 3.8;
export const TOKYO_KOBAN_AT = 655;
const SHOP_CYCLE = TOKYO_SHOP_PIECES.filter(piece => piece !== 'shop_koban');

type ShopPiece = typeof TOKYO_SHOP_PIECES[number];
type Species = 'lantern' | 'noren' | 'menu_board' | 'potted_plant' | 'ac_unit' | 'vending_machine';
type Attachment = { species: Species; x: number; y: number; z: number; yaw?: number; node?: string };
export type TokyoShop = Omit<TokyoPlacement, 'piece' | 'branch'> & { piece: ShopPiece; replaces: TokyoPlacement; variant?: TokyoShopVariant };

export const TOKYO_SHOP_ATTACHMENTS: Record<ShopPiece, readonly Attachment[]> = {
  shop_ramen: [
    { species: 'lantern', x: -3.1, y: 2.45, z: 3.02 },
    { species: 'menu_board', x: 1.45, y: .02, z: 3.03, yaw: -.15 },
  ],
  shop_konbini: [
    { species: 'vending_machine', x: 3.25, y: 0, z: 3.06 },
    { species: 'ac_unit', x: -3.35, y: 3.05, z: 2.68 },
  ],
  shop_izakaya: [
    { species: 'lantern', x: -3.05, y: 2.5, z: 3.03, node: 'paper_lantern_izakaya' },
    { species: 'lantern', x: 3.05, y: 2.5, z: 3.03, node: 'paper_lantern_izakaya' },
    { species: 'noren', x: -2.3, y: 2.25, z: 2.93, node: 'noren_curtain_izakaya' },
  ],
  arcade_canopy: [
    { species: 'lantern', x: -2.3, y: 3.05, z: 3.6 },
    { species: 'lantern', x: 2.3, y: 3.05, z: 3.6 },
  ],
  shop_shutter: [
    { species: 'ac_unit', x: -3.25, y: 3.12, z: 2.65 },
    { species: 'potted_plant', x: 3.08, y: 0, z: 3.03 },
  ],
  shop_soba: [
    { species: 'noren', x: -2.3, y: 2.25, z: 2.93 },
    { species: 'menu_board', x: 1.45, y: 0, z: 3.03, yaw: .15 },
    { species: 'potted_plant', x: 3.08, y: 0, z: 3.03 },
  ],
  shop_koban: [
    { species: 'potted_plant', x: -2.14, y: 0, z: 2.24 },
  ],
};

export function tokyoShopPlan(layout: readonly TokyoPlacement[]): TokyoShop[] {
  const rows = layout.filter(item => (item.piece === 'house_gable' || item.piece === 'house_hip') &&
    !item.branch && Math.abs(item.lateral) < 30 && clearsTokyoSideStreet(item)).sort((a, b) => a.at - b.at);
  const original = rows.filter(item => TOKYO_SHOP_STREETS.some(([from, to]) => item.at >= from && item.at <= to));
  return [-1, 1].flatMap((side, offset) => {
    const onSide = (item: TokyoPlacement) => Math.sign(item.lateral) === side;
    const shops: TokyoShop[] = original.filter(onSide).map((replaces, index) => {
      const { piece: _, ...plot } = replaces;
      const piece = side < 0 && replaces.at === TOKYO_KOBAN_AT ? 'shop_koban' : SHOP_CYCLE[(index + offset * 3) % SHOP_CYCLE.length]!;
      return { ...plot, piece, replaces };
    });
    for (const { from, to, shops: palette } of TOKYO_SHOP_EXTENSIONS) {
      const district = rows.filter(item => onSide(item) && item.at >= from && item.at <= to);
      let medium = offset, high = 1 - offset;
      for (const replaces of district) {
        const { piece: _, ...plot } = replaces;
        const variant = palette[(replaces.highOnly ? high++ : medium++) % palette.length]!;
        shops.push({ ...plot, piece: 'shop_shutter', replaces, variant });
      }
    }
    return shops;
  });
}

export const tokyoFallbackShops = (shops: readonly TokyoShop[]): TokyoShop[] => shops.filter(shop =>
  shop.lateral < 0 && (shop.at === 567 || shop.at === 583 || shop.at === TOKYO_KOBAN_AT));

export function tokyoShopAttachments(shop: TokyoShop) {
  const yaw = shop.yaw ?? 0, sin = Math.sin(yaw), cos = Math.cos(yaw);
  const [sx, sy, sz] = shop.scale ?? [1, 1, 1];
  return TOKYO_SHOP_ATTACHMENTS[shop.piece].map(point => {
    const x = sx * point.x, z = sz * point.z;
    return {
      species: point.species,
      node: point.node,
      at: shop.at + sin * x - cos * z,
      lateral: shop.lateral + cos * x + sin * z,
      height: (shop.height ?? 0) + sy * point.y,
      yaw: yaw + (point.yaw ?? 0),
    };
  });
}
