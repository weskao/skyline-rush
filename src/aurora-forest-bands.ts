/** Hillside fir shapes follow absolute 60 m stations, not draw-buffer slots. */
export function auroraForestBand(distance: number) {
  if (distance < 1990 || distance >= 4000) return undefined;
  const sector = Math.round(distance / 60);
  const phase = sector % 11;
  const height = [14,15.8,22,26,23,17.5,16,20,28,24,18][phase]!;
  return {
    lane: (sector % 2 ? 1 : -1) * (49 + sector * 17 % 31),
    height,
    radius: height * (.195 + .015 * (sector % 3)),
    trunkHeight: Math.max(4.4, height * .26),
    trunkWidth: .95 + height * .047,
  };
}
