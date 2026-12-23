/** Extra setback (m, away from its own street) for the towers that would otherwise stand on a neighbouring street.
 * Guard: tests/track-atlas-stormline-tower-streets.test.js. */
const SHIFT: Readonly<Record<string, number>> = {
  's-boulevard:105': 50, 's-boulevard:189': -14,
  'surface-loop:63': 50, 'surface-loop:147': 64, 'surface-loop:693': 44,
  'neon-avenue:1071': 58, 'ground-detour:63': -10,
};
export const stormlineTowerShift = (edgeId: string, s: number): number => SHIFT[`${edgeId}:${s}`] ?? 0;
