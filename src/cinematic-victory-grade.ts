import type { Color } from 'three';

interface FinishOutcome {
  readonly result?: { readonly position?: number; readonly success?: boolean } | null;
  readonly rivals?: readonly unknown[];
}

/** Only the live rear-flank shot of a genuine competitive winner earns the warmer grade. */
export function makeVictoryGrade(tint?: Color) {
  return <T>(race: FinishOutcome, shot: string | null, progress: number, draw: () => T): T => {
    if (!tint || shot !== '21-post-race' || !race.rivals?.length
      || race.result?.success !== true || race.result.position !== 1 || !Number.isFinite(progress) || progress <= 0) return draw();
    const t = Math.min(1, progress * 2);
    const warm = t * t * (3 - 2 * t);
    const { r, g, b } = tint;
    tint.setRGB(r * (1 + .075 * warm), g * (1 + .008 * warm), b * (1 - .065 * warm));
    try { return draw(); } finally { tint.setRGB(r, g, b); }
  };
}
