import { OPENING, sampleCinematic } from './cinematic-shots.ts';
import { TOKYO_RAIL, TOKYO_TOWER } from './tokyo-layout.ts';

type RoadVenue = 'coast' | 'tokyo';
interface RoadShot {
  venue: RoadVenue;
  distance: number;
  x: number;
  speed: number;
  altitude: number;
  verticalSpeed: number;
  steering: number;
  boosting: boolean;
  thrusting: boolean;
  protectHighlights?: boolean;
}
export type OpeningLocation = { venue: 'garage'; ignition: boolean } | { venue: 'home' } | RoadShot;
const coast = (travel: Partial<RoadShot> = {}): RoadShot => ({
  venue: 'coast', distance: 920, x: 0, speed: 0, altitude: 0, verticalSpeed: 0, steering: 0, boosting: false, thrusting: false, ...travel,
});

const FLIGHT_CREST = 2.75, FLIGHT_END = 4, FLIGHT_HEIGHT = 14;
const flightTravel = (seconds: number) => 68 * seconds + 4 * seconds * seconds;
const climbTravel = flightTravel(FLIGHT_CREST), climbSpeed = 68 + 8 * FLIGHT_CREST;
const glideDuration = FLIGHT_END - FLIGHT_CREST, glideTravel = 270 - climbTravel;

/** Continuous forward velocity and altitude up to the grounded title composition. */
function coastFlight(t: number): RoadShot {
  const rising = t <= FLIGHT_CREST;
  const p = rising ? t / FLIGHT_CREST : (t - FLIGHT_CREST) / glideDuration, left = 1 - p;
  const eased = p * p * (3 - 2 * p), slope = 6 * p * left;
  // Hermite deceleration starts at the approach speed and stops at the overlook.
  const distance = rising ? flightTravel(t) : climbTravel + glideTravel * eased + climbSpeed * glideDuration * p * left * left;
  const speed = rising ? 68 + 8 * t : glideTravel / glideDuration * slope + climbSpeed * left * (1 - 3 * p);
  return coast({ distance: 1080 + distance, speed, altitude: FLIGHT_HEIGHT * (rising ? eased : 1 - eased),
    verticalSpeed: FLIGHT_HEIGHT * slope / (rising ? FLIGHT_CREST : -glideDuration), thrusting: t < 3.1,
    protectHighlights: true });
}

/** The animation owns its own road station and actor, never the Home track choice or live race. */
export function openingLocation(elapsedMs: number): OpeningLocation | null {
  const frame = sampleCinematic(OPENING, elapsedMs);
  if (!frame) return null;
  if (frame.index < 4) return { venue: 'garage', ignition: frame.shot.id === '01-awakening' };
  if (frame.index === 4) {
    const t = Math.max(0, elapsedMs - 6000) / 1000;
    return coast({ distance: 920 + 9 * t + 20 * t * t, speed: 9 + 40 * t });
  }
  if (frame.index <= 7) {
    const t = (elapsedMs - 7200) / 1000;
    const drift = t >= 1 && t < 2.6 ? Math.sin((t - 1) / 1.6 * Math.PI) : 0;
    const boosting = frame.index === 7;
    const boostTime = Math.max(0, t - 2.5);
    // An establishing shot from the actual tower approach, then a hard cut to
    // one continuous drift and nitro pass under the station's lights.
    const start = frame.index === 5 ? TOKYO_TOWER.preview - 95 : TOKYO_RAIL.from - 76;
    return coast({ venue: 'tokyo', distance: start + 58 * t + 12 * boostTime ** 2,
      x: drift * 1.75 - 1.4, steering: .6 * drift, speed: 58 + 24 * boostTime, boosting });
  }
  if (frame.index <= 9) return coastFlight((elapsedMs - 11000) / 1000);
  if (frame.index === 10) return coast({ distance: 1350, protectHighlights: true });
  return { venue: 'home' };
}

export const isOpeningRoad = (location: OpeningLocation | null): location is RoadShot =>
  location?.venue === 'coast' || location?.venue === 'tokyo';
