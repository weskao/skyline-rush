import { profileRoad } from './track-profile-road.ts';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from './tokyo-shortcuts.ts';
import { groundBelow } from './tokyo-shortcut-road.ts';
import type { TokyoPlacement } from './tokyo-layout.ts';

/**
 * Street walls for the blank stretches the 2026-12-05 review found against the Tokyo references
 * (docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-references.md): the rail underpass,
 * Shortcut B's main road and viaduct, the worksite back street and the outer kerb past the tower plaza.
 * Only shipped kit pieces, each row cycling three frontages with per-plot scale (prop-reuse.md item 4).
 */
const FRONTAGES = ['house_gable', 'noren_shop', 'house_hip'] as const;
const FRONTAGE = new Set<string>(FRONTAGES);
const PLOT = 18;
const SHOP_PLOTS = ['house_gable', 'house_hip'] as const;
export const TOKYO_SHOP_EXTENSIONS = [
  { from: 6250, to: 6550, shops: ['bakery', 'konbini'] },
  { from: 7390, to: 7900, shops: ['pharmacy', 'bookshop'] },
  { from: 9250, to: 9550, shops: ['kissaten', 'greengrocer'] },
] as const;

/** An existing home or shop already stands on this plot. */
const occupied = (rows: readonly TokyoPlacement[], at: number, lateral: number) => rows.some(item =>
  FRONTAGE.has(item.piece) && !item.branch && Math.abs(item.at - at) < 13 && Math.abs(item.lateral - lateral) < 7);

/** Narrow plots facing the road; every seventh plot is an alley mouth, every other plot High only. */
function streetWall(rows: TokyoPlacement[], from: number, to: number, side: -1 | 1, kerb: number, seed: number, frontages: readonly TokyoPlacement['piece'][] = FRONTAGES) {
  const wall: TokyoPlacement[] = [];
  for (let at = from, plot = 0; at < to; at += PLOT, plot++) {
    if (plot % 7 === 6) continue;
    const wobble = Math.sin(plot * 2.3 + seed), lateral = side * (kerb + .6 * wobble);
    if (occupied(rows, at, lateral)) continue;
    wall.push({ piece: frontages[(plot + seed) % frontages.length]!, at, lateral, yaw: -side * Math.PI / 2,
      scale: [1.02 + .1 * wobble, .9 + .08 * Math.cos(plot + seed), 1], ...(plot % 2 ? { highOnly: true as const } : {}) });
  }
  rows.push(...wall);
}

/** Main-road rows, added before the shortcut corridor filter so Shortcut B's mouths stay clear. */
export function addTokyoStreetDensity(rows: TokyoPlacement[]): void {
  for (const side of [-1, 1] as const) streetWall(rows, 4886, 5300, side, 24, side > 0 ? 1 : 2);
  // Shortcut B: the right kerb throughout, the left kerb where the branch has swung away.
  streetWall(rows, 7150, 8150, 1, 23, 0);
  streetWall(rows, 7150, 8150, -1, 23, 1);
  // The site's back street on the island platform, beyond the halls and cranes, facing the race road.
  streetWall(rows, 3790, 4480, 1, 80, 2);
  // The outer kerb picks up again once the tower plaza is behind the driver.
  streetWall(rows, 4170, 4620, -1, 23, 0);
  for (const { from, to } of TOKYO_SHOP_EXTENSIONS) {
    for (const side of [-1, 1] as const) streetWall(rows, from + 6, to - 6, side, 24, side + 2, SHOP_PLOTS);
  }
}

/** Homes along both sides of Shortcut B's viaduct, standing on the street below it. */
export function addTokyoViaductStreets(rows: TokyoPlacement[]): void {
  const road = profileRoad('tokyo')!, viaduct = TOKYO_SHORTCUTS[1];
  for (let at = viaduct.from + 40, plot = 0; at < viaduct.to - 40; at += PLOT, plot++) {
    if (plot % 7 === 6) continue;
    const frame = tokyoShortcutFrame(viaduct, at);
    for (const side of [-1, 1] as const) {
      const lateral = side * (15 + Math.sin(plot * 1.7 + side));
      const { point: p, right, forward } = frame;
      if (road.offset!(p.x + right[0] * lateral, p.z + right[2] * lateral, 40) < 30) continue; // the mouths and the main road's kerb stay open
      // The home inherits the viaduct's grade: sink it until neither end of its base (±5.3 m along the road) floats.
      // A wide search: the viaduct swings 118 m out, so the nearest main-road station drifts from `at`.
      const height = Math.min(...[-5.3, 5.3].map(along => groundBelow(road, { point: {
        x: p.x + right[0] * lateral + forward[0] * along, y: p.y + forward[1] * along, z: p.z + right[2] * lateral + forward[2] * along,
      } }, { station: at }, 200, 200)));
      rows.push({ piece: FRONTAGES[(plot + (side > 0 ? 1 : 0)) % 3]!, branch: 'B', at, lateral, height,
        yaw: -side * Math.PI / 2, scale: [1.04, .92 + .1 * Math.cos(plot), 1], ...(plot % 2 ? { highOnly: true as const } : {}) });
    }
  }
}

/** Parked bicycles beside every third shop, in the gap before the next plot (High only; a rack is 632 triangles). */
export function addTokyoShopBicycles(rows: TokyoPlacement[]): void {
  const racks: TokyoPlacement[] = [];
  let shops = 0;
  for (const shop of rows) {
    if (shop.piece !== 'noren_shop' || shop.branch || Math.abs(shop.lateral) > 30 || shops++ % 3) continue;
    const side = Math.sign(shop.lateral);
    racks.push({ piece: 'station_bicycle_rack', at: shop.at + 9, lateral: side * 21, yaw: -side * Math.PI / 2, highOnly: true });
  }
  rows.push(...racks);
}
