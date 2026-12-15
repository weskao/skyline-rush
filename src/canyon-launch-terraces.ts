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
