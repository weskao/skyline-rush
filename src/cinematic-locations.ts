import { OPENING, sampleCinematic, type CinematicShot } from './cinematic-shots.ts';
import { TOKYO_RAIL, TOKYO_TOWER } from './tokyo-layout.ts';
import { openingSceneTime, overtakenRival, towerField, type StagedRival } from './cinematic-world-beats.ts';

type RoadVenue = 'coast' | 'tokyo';
interface RoadShot {
  venue: RoadVenue;
  distance: number;
  x: number;
  speed: number;
  altitude: number;
  verticalSpeed: number;
  steering: number;
  /** NITRO, BOOST and FLY are separate beats: at most one is lit at a time. */
  nitro: boolean;
  boosting: boolean;
  thrusting: boolean;
  landed?: boolean;
  protectHighlights?: boolean;
  /** The shot table's staged road pickup: where it lies and whether the car has taken it. Never a race item. */
  pickup?: Readonly<StagedPickup & { taken: boolean }>;
  /** Present once the car is down: where and how hard it met the road. One object for the whole film. */
  touchdown?: Readonly<{ distance: number; speed: number }>;
  /** Seconds on the scene clock (trains, sea) for this film frame. */
  sceneTime: number;
  /** Cars the film stages in place of Home showcase rivals, by grid rival index: the tower field, then the rival the NITRO run overtakes. */
  rivals?: readonly (StagedRival | undefined)[];
}
type StagedPickup = { distance: number; x: number; tier: NonNullable<CinematicShot['pickup']>['tier'] };
export type OpeningLocation = { venue: 'garage'; ignition: boolean } | { venue: 'home' } | RoadShot;
const road = (venue: RoadVenue, travel: Partial<RoadShot>): RoadShot => ({
  venue, sceneTime: 0, distance: 0, x: 0, speed: 0, altitude: 0, verticalSpeed: 0, steering: 0, nitro: false, boosting: false, thrusting: false, ...travel,
});

// Film ms at which each shot starts, and the shot ms of its first camera hit, read from the one shot table.
const starts: Record<string, number> = {}, hits: Record<string, number> = {};
{
  let at = 0;
  for (const shot of OPENING as readonly CinematicShot[]) {
    starts[shot.id] = at;
    hits[shot.id] = shot.impact?.[0]?.at ?? 0;
    at += shot.ms;
  }
}
const ms = (id: string) => OPENING.find(shot => shot.id === id)!.ms, seconds = (id: string) => ms(id) / 1000;

// Tokyo, tower approach: from a crawl to cruise during the launch, then through the establishing wide.
const CRUISE = 58, CRAWL = 10, LAUNCH = seconds('05-launch'), TOWER_LANE = -1.4;
const launchTravel = (CRAWL + CRUISE) / 2 * LAUNCH;
const towerStart = TOKYO_TOWER.preview - 22 - CRUISE * seconds('06-tokyo-night') - launchTravel;
function tokyoTower(t: number): RoadShot {
  const launch = Math.min(t, LAUNCH), cruise = t - launch, gain = (CRUISE - CRAWL) / LAUNCH;
  return road('tokyo', { distance: towerStart + CRAWL * launch + gain * launch * launch / 2 + CRUISE * cruise, x: TOWER_LANE, speed: CRAWL + gain * launch,
    rivals: towerField(towerStart, t) });
}

// Tokyo, station: one run under the rail lights. Drift, then NITRO on its camera hit, then BOOST on its own.
const DRIFT = seconds('07-drift'), NITRO = seconds('08-nitro'), NITRO_GAIN = 24, BOOST_GAIN = 30;
// Whole-ms sums: a trigger lands on exactly the frame of its camera hit.
const STATION = TOKYO_RAIL.from - 4, nitroAt = (ms('07-drift') + hits['08-nitro']) / 1000, nitroEnd = DRIFT + NITRO, boostAt = (ms('07-drift') + ms('08-nitro') + hits['08b-boost']) / 1000;
function tokyoStation(t: number): RoadShot {
  const slide = t < DRIFT + .1 ? Math.sin((t + .25) / (DRIFT + .35) * Math.PI) : 0;
  const burn = Math.min(Math.max(0, t - nitroAt), nitroEnd - nitroAt), held = Math.max(0, t - nitroEnd), boost = Math.max(0, t - boostAt);
  const nitroSpeed = NITRO_GAIN * burn;
  return road('tokyo', {
    distance: STATION + CRUISE * t + NITRO_GAIN * burn * burn / 2 + nitroSpeed * held + BOOST_GAIN * boost * boost / 2,
    x: slide * 1.75 - 1.4, steering: .6 * slide, speed: CRUISE + nitroSpeed + BOOST_GAIN * boost,
    nitro: t >= nitroAt && t < nitroEnd, boosting: t >= boostAt, pickup: staged && staged[t >= pickupAt ? 1 : 0],
    rivals: [overtakenRival(STATION, t)],
  });
}
// The pickup lies where the car is on its take frame, in the car's lane: [ahead, taken], built once.
const pickupShot = (OPENING as readonly CinematicShot[]).find(shot => shot.pickup)!;
const pickupAt = (starts[pickupShot.id] - starts['07-drift'] + pickupShot.pickup!.at) / 1000;
let staged: readonly [StagedPickup & { taken: boolean }, StagedPickup & { taken: boolean }] | undefined;
{
  const { distance, x } = tokyoStation(pickupAt), lying = { distance, x, tier: pickupShot.pickup!.tier };
  staged = [Object.freeze({ ...lying, taken: false }), Object.freeze({ ...lying, taken: true })];
}

// Coast: lift-off on the take-off hit, crest, a descent that still has weight at touchdown, then a roll to rest under the title.
const LIFT = hits['09-rocket-flight'] / 1000, CREST = 2.1, TOUCHDOWN = (ms('09-rocket-flight') + hits['10-skyline-reveal']) / 1000;
const REST = seconds('09-rocket-flight') + seconds('10-skyline-reveal') + seconds('11-logo-reveal') - .3;
const FLIGHT_HEIGHT = 14, SINK = 2.5, climbSpeed = 68 + 8 * CREST, climbTravel = 68 * CREST + 4 * CREST * CREST;
const brakeTravel = climbSpeed * (REST - CREST) / 2.5;
function coastFlight(t: number): RoadShot {
  const flying = t >= LIFT && t < TOUCHDOWN, rising = t <= CREST;
  const p = rising ? Math.max(0, t - LIFT) / (CREST - LIFT) : (t - CREST) / (TOUCHDOWN - CREST);
  // Rise eases both ends; the fall (SINK < 3) reaches the road still descending.
  const shape = rising ? p * p * (3 - 2 * p) : 1 - p * p * (SINK - (SINK - 1) * p);
  const slope = rising ? 6 * p * (1 - p) / (CREST - LIFT) : -p * (2 * SINK - 3 * (SINK - 1) * p) / (TOUCHDOWN - CREST);
  const left = 1 - Math.min(1, Math.max(0, t - CREST) / (REST - CREST));
  return road('coast', {
    distance: 1350 - climbTravel - brakeTravel + (rising ? 68 * t + 4 * t * t : climbTravel + brakeTravel * (1 - left ** 2.5)),
    speed: rising ? 68 + 8 * t : climbSpeed * left ** 1.5,
    altitude: flying ? FLIGHT_HEIGHT * shape : 0, verticalSpeed: flying ? FLIGHT_HEIGHT * slope : 0,
    thrusting: flying && t < CREST + .4, landed: t >= TOUCHDOWN || undefined, protectHighlights: true,
    touchdown: t >= TOUCHDOWN ? touchdown : undefined,
  });
}
let touchdown: RoadShot['touchdown'];
touchdown = Object.freeze({ distance: coastFlight(TOUCHDOWN).distance, speed: Math.abs(coastFlight(TOUCHDOWN - .001).verticalSpeed) });

/** The animation owns its own road station and actor, never the Home track choice or live race. */
export function openingLocation(elapsedMs: number): OpeningLocation | null {
  const frame = sampleCinematic(OPENING, elapsedMs);
  if (!frame) return null;
  const since = (id: string) => (elapsedMs - starts[id]) / 1000;
  if (elapsedMs < starts['05-launch']) return { venue: 'garage', ignition: frame.shot.id === '01-awakening' };
  const timed = (shot: RoadShot) => Object.assign(shot, { sceneTime: openingSceneTime(elapsedMs) });
  if (elapsedMs < starts['07-drift']) return timed(tokyoTower(since('05-launch')));
  if (elapsedMs < starts['09-rocket-flight']) return timed(tokyoStation(since('07-drift')));
  if (elapsedMs < starts['12-main-menu']) return timed(coastFlight(since('09-rocket-flight')));
  return { venue: 'home' };
}

export const isOpeningRoad = (location: OpeningLocation | null): location is RoadShot =>
  location?.venue === 'coast' || location?.venue === 'tokyo';
