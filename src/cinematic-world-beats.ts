import { TOKYO_LANE_CENTRES } from './tokyo-lane-paint.ts';

// World beats of the opening film. Presentation only: they move the film's own rehearsal race, never a user race.

/**
 * Scene seconds at film time 0 on the film's roads. The road scenes (Tokyo's line and deck trains, Coast's sea)
 * sample `film seconds + preroll` with the track's own seed, so every frame is a pure function of film time.
 * With Tokyo's seed this puts the 4277 m viaduct's train over the road ahead for the whole tower approach (05-06).
 */
export const OPENING_SCENE_PREROLL = 8.7;
export const openingSceneTime = (elapsedMs: number) => elapsedMs / 1000 + OPENING_SCENE_PREROLL;

/**
 * The rival the station run overtakes: it holds the outer left lane at a steady pace, seen ahead through the drift;
 * NITRO carries the player past it. The cameras of 07-08b all sit right of the car, so it never nears a lens.
 */
const OVERTAKE = { lead: 13.4, speed: 50, x: TOKYO_LANE_CENTRES.outerLeft } as const;
export interface StagedRival { distance: number; x: number; speed: number }
/** `t` seconds into the station run that starts at road distance `start`. */
export const overtakenRival = (start: number, t: number): StagedRival =>
  ({ distance: start + OVERTAKE.lead + OVERTAKE.speed * t, x: OVERTAKE.x, speed: OVERTAKE.speed });
