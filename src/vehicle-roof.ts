// A traffic vehicle with a measured height (Tokyo's bus and taxi, tokyo-traffic-vehicles.ts) is solid up to its roof
// (bodiesShareHeight), and the roof is a moving surface: a car whose centre comes down over it lands with the ordinary
// touchdown, rides it at the vehicle's speed and lateral motion, and drops off its end or side under gravity.
// The structure roofs (neon-roof.ts) are checked first; a car is on one surface at a time.
import { carGap } from './course-race-step.ts';
import { onNeonRoof, supportNeonRoof } from './neon-roof.ts';
import type { VehicleBody } from './tokyo-traffic-vehicles.ts';

type RoofRace = Parameters<typeof carGap>[0] & Parameters<typeof onNeonRoof>[0] & { traffic: readonly Carrier[] };
type Carrier = { distance: number; x: number; altitude?: number; speed: number; body?: VehicleBody; tokyoShortcut?: string };
type Rider = { distance: number; x: number; altitude: number; tokyoShortcut?: string };
type Flyer = Rider & { verticalSpeed: number };

const top = (carrier: Carrier) => (carrier.altitude || 0) + carrier.body!.height!;
/** The vehicle whose roof is under the car's centre, if any. Allocation-free; returns at once on the road. */
function carrierUnder(race: RoofRace, car: Rider, altitude = car.altitude): Carrier | undefined {
  if (!(altitude > 0)) return undefined;
  for (const other of race.traffic) {
    const body = other.body;
    if (!body?.height || Math.abs(car.x - other.x) >= body.halfWidth) continue;
    const gap = carGap(race, other, car); // the car's centre ahead of the vehicle's pivot
    if (gap !== null && gap > -body.rear && gap < body.front) return other;
  }
  return undefined;
}
const carrierOf = (race: RoofRace, car: Rider) => { const c = carrierUnder(race, car); return c && car.altitude === top(c) ? c : undefined; };

/** On a drivable surface above the road: a structure's roof or a vehicle's. */
export const onRoof = (race: RoofRace, car: Rider): boolean => onNeonRoof(race, car) || !!carrierOf(race, car);

/** The slowest the car can go on its surface: braking and rolling resistance stop it relative to the roof it rests on. */
export const rideSpeed = (race: RoofRace, car: Rider): number => carrierOf(race, car)?.speed ?? 0;

// Where each carrier stood when the car last rested on it, so the car moves sideways with it (a lane change).
const rides = new WeakMap<object, { carrier: Carrier; x: number }>();
/** supportNeonRoof, then a vehicle roof: true while the car lands on or rests on one (the caller zeroes descent). */
export function supportRoof(race: RoofRace, car: Flyer, previousAltitude: number): boolean {
  if (supportNeonRoof(race, car, previousAltitude)) return true;
  const carrier = carrierUnder(race, car), ride = rides.get(car);
  const landed = !!carrier && previousAltitude >= top(carrier) && car.altitude <= top(carrier) && car.verticalSpeed <= 0;
  if (!landed) { rides.delete(car); return false; }
  if (ride?.carrier === carrier) car.x += carrier.x - ride.x;
  if (ride) { ride.carrier = carrier; ride.x = carrier.x; } else rides.set(car, { carrier, x: carrier.x }); // no per-frame allocation
  car.altitude = top(carrier);
  return true;
}

// A rival's hop is a scripted altitude with no vertical speed (race-rivals.js). Over a roof it comes down onto it; off
// one it falls at the player's unpowered gravity until the script is at or above it again.
const FALL = 7; // m/s², game.js: gravity with FLY released
const falls = new WeakMap<object, number>(); // rival → downward speed since it last rested on a roof
export function stepRivalRoof(race: RoofRace, rival: Rider, previousAltitude: number, dt: number): void {
  const fall = falls.get(rival);
  if (fall !== undefined) {
    const speed = fall + FALL * dt, altitude = previousAltitude - speed * dt;
    if (altitude > rival.altitude) { rival.altitude = altitude; falls.set(rival, speed); } else falls.delete(rival);
  }
  const carrier = carrierUnder(race, rival, previousAltitude);
  if (carrier && previousAltitude >= top(carrier) && rival.altitude < top(carrier)) { rival.altitude = top(carrier); falls.set(rival, 0); }
}
