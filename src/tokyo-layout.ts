import type { TOKYO_PIECES } from './model-manifest-tokyo.ts';

type Piece = (typeof TOKYO_PIECES)[number];
export interface TokyoPlacement {
  piece: Piece;
  at: number;
  lateral: number;
  yaw?: number;
  height?: number;
  scale?: readonly [number, number, number];
}

export const TOKYO_CROSSING = 712;
export const TOKYO_RAIL = { from: 4880, to: 5300, heightScale: .64 } as const;
export const TOKYO_TOWER = { at: 4020, offset: 130, preview: 3580 } as const;
export const isTokyoStationDistrict = (at: number) => at >= 4750 && at <= 5400;
export const isTokyoLandmarkDistrict = (at: number) =>
  (at >= 535 && at < 835) || (at >= 3060 && at <= 4620) ||
  isTokyoStationDistrict(at) || (at >= 9080 && at <= 10_450);

export function tokyoPlacements(): TokyoPlacement[] {
  const rows: TokyoPlacement[] = [];
  for (const side of [-1, 1]) {
    for (let index = -1; index <= 1; index += 1) {
      rows.push({ piece: index === 0 ? 'crossing_podium' : 'retail_corner', at: TOKYO_CROSSING + index * 36,
        lateral: side * (32 + 2 * index + side), yaw: -side * Math.PI / 2,
        scale: [1 + index * .08, 1 + side * .14 + index * .06, 1] });
    }
    for (let station = 3140; station < 4590; station += 24) {
      rows.push({ piece: 'work_barrier', at: station, lateral: side * 14 });
    }
  }
  for (const [bay, at] of [3900, 4020, 4140, 4260, 4380].entries()) {
    rows.push({ piece: 'service_hall', at, lateral: 42 + bay % 3 * 5, yaw: Math.PI / 2,
      scale: [1 + bay % 2 * .17, .78 + bay % 3 * .22, 1] });
  }
  rows.push({ piece: 'work_crane', at: 4052, lateral: 61 }, { piece: 'work_crane', at: 4312, lateral: 66, yaw: Math.PI });
  for (let at = TOKYO_RAIL.from + 14; at < TOKYO_RAIL.to; at += 28) {
    rows.push({ piece: 'rail_span', at, lateral: 0, scale: [1, TOKYO_RAIL.heightScale, 1] });
  }
  rows.push(
    { piece: 'station_wayfinding_pylon', at: 4812, lateral: -17, yaw: Math.PI / 2 },
    { piece: 'station_stair_canopy', at: 4828, lateral: -19, yaw: Math.PI / 2 },
    { piece: 'station_kiosk', at: 4848, lateral: -19, yaw: Math.PI / 2 },
    { piece: 'station_wayfinding_pylon', at: 5316, lateral: 17, yaw: -Math.PI / 2 },
    { piece: 'station_stair_canopy', at: 5344, lateral: 19, yaw: -Math.PI / 2 },
    { piece: 'station_kiosk', at: 5378, lateral: 19, yaw: -Math.PI / 2 },
  );
  for (let index = 0, at = 140; at < 11_400; index += 1, at += 87) {
    for (const side of [-1, 1]) {
      if (side === -1 && at > TOKYO_TOWER.preview - 240 && at < TOKYO_TOWER.at + 120) continue; // Keep the tower plaza and its approach open.
      if (at > 620 && at < 820) continue; // Set back the tall row behind the crossing.
      const type = (index + (side === 1 ? 1 : 0)) % 3;
      const piece = type === 0 ? 'office_tall' : type === 1 ? 'office_mid' : 'retail_corner';
      const variation = 1 + Math.sin(index * 2.83 + side) * .18;
      rows.push({ piece, at: at + side * 14, lateral: side * (isTokyoStationDistrict(at) ? 46 + index % 3 * 7 : 63 + index % 4 * 14), yaw: -side * Math.PI / 2,
        scale: [1 + (index % 3) * .08, variation + side * .12, variation] });
    }
  }
  for (let at = 521; at < 850; at += 32) {
    const index = Math.round((at - 521) / 32);
    for (const side of [-1, 1]) {
      if (at > 650 && at < 780) {
        rows.push({ piece: index % 2 ? 'office_mid' : 'office_tall', at, lateral: side * 76,
          yaw: -side * Math.PI / 2, scale: [.84, .83 + (index % 3) * .17, .92] });
      } else {
        rows.push({ piece: 'retail_corner', at: at + (side === 1 ? 5 : -5), lateral: side * 34,
          yaw: -side * Math.PI / 2, scale: [.76, .73 + (index % 3) * .11, .82] });
      }
    }
  }
  for (let at = 9100; at < 10_600; at += 62) {
    rows.push({ piece: 'office_mid', at, lateral: 38, yaw: -Math.PI / 2, scale: [.89, .64 + (at % 190) / 210, .89] });
    rows.push({ piece: 'retail_corner', at: at + 28, lateral: 31, yaw: -Math.PI / 2, scale: [.74, .53, .78] });
  }
  for (let at = 9350; at < 10_630; at += 92) {
    rows.push({ piece: 'office_tall', at, lateral: -194 - at % 42, yaw: Math.PI / 2,
      scale: [1, .55 + (at % 210) / 280, 1] });
    rows.push({ piece: 'office_mid', at: at + 35, lateral: -154, yaw: Math.PI / 2, scale: [.84, .76, .72] });
  }
  return rows;
}
