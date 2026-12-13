import { skipsCountdown } from './frame-pacing.ts';

export interface CinematicRaceClock {
  readonly phase: string;
  readonly trackId?: string;
  readonly countdown?: number;
  readonly mode?: string;
  readonly standingStart?: boolean;
  readonly result?: { readonly position?: number; readonly success?: boolean } | null;
  readonly rivals?: readonly unknown[];
  readonly grid?: readonly { id: string; x: number }[];
  /** Read only: the finish film picks its side of the road and its last move from the real finish. */
  readonly player?: { readonly x?: number };
}

/** Sample the camera from the authoritative, already-warmed grid clock. Never advance it. */
export function preRaceCinematicTime(race: CinematicRaceClock, motion: boolean): number | null {
  if (!motion || race.phase !== 'countdown' || skipsCountdown(race)) return null;
  const remaining = race.countdown;
  if (typeof remaining !== 'number' || !Number.isFinite(remaining) || remaining <= 0) return null;
  return Math.max(0, 3000 - remaining * 1000);
}
