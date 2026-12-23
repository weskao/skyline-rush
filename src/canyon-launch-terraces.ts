// Broaden the lower sandstone shoulders beside the broken bridge without
// adding a cliff, moving the bridge, or pulling either shoulder toward traffic.
export const CANYON_TERRACE_FIRST = 3525, CANYON_TERRACE_LAST = 4050;
type TerracePlacement = { metres: number; width: number; length: number; base: number };

export function canyonLaunchTerrace<T extends TerracePlacement>(stock: T, enabled: boolean): T {
  if (!enabled || stock.metres < CANYON_TERRACE_FIRST || stock.metres > CANYON_TERRACE_LAST) return stock;
  const blend = stock.metres >= 3600 && stock.metres <= 3975 ? 1 : .5;
  return { ...stock, length: stock.length * (1 + 1.68 * blend),
    width: stock.width * (1 + .2016 * blend), base: stock.base - 8 * blend };
}

export const CANYON_LANDING_FIRST = 4050, CANYON_LANDING_LAST = 5325;
type LandingPlacement = TerracePlacement & { lane: number; height: number };

/** Join the stones after the landing: one inland wall, one low terrace on the valley side. */
export function canyonLandingWall<T extends LandingPlacement>(stock: T, side: -1 | 1, enabled: boolean): T {
  const { metres } = stock;
  // The hairpin's own bank takes over the valley side after 5.025 km.
  const last = side < 0 ? CANYON_LANDING_LAST : 5175;
  if (!enabled || metres <= CANYON_LANDING_FIRST || metres >= last) return stock;
  const ease = (v: number) => { const x = Math.min(1, v); return x * x * (3 - 2 * x); };
  const blend = ease((metres - CANYON_LANDING_FIRST) / 150) * ease((last - metres) / 150);
  const layer = .5 + .5 * Math.sin(metres * .0131), to = (base: number, value: number) => base + (value - base) * blend;
  // The tapered tops of 112 m stones let slits of sky through the tall inland wall.
  const joined = { ...stock, length: side < 0 ? 155 : 112 };
  if (side < 0) return { ...joined, lane: to(stock.lane, -60 - layer * 4) };
  return { ...joined, lane: to(stock.lane, 70 + layer * 6), width: to(stock.width, 32), height: to(stock.height, 19 + layer * 5) };
}
