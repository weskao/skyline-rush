// A moving solid prop (Tokyo's deck train) that hits a car carries it. Shared by rivals and traffic (and non-train moving props for the player): the
// hit itself is the ordinary `knock` (player-contacts.js `contact`, car-collisions.js `aiImpacts`); this module only
// holds the car against the prop's face at the prop's speed while they touch, then ends the carry.
import { clearOf, propTouches } from './car-collisions.js';
import { requestRaceReset, ROAD_LIMIT } from './game.js';

/** Seconds a car stays carried before it is let go: the player is reset as by R, a rival or traffic car is set beside the prop. */
export const PROP_HIT_RESET = 1.2;

const FACE = .8; // m from a crossing prop's leading edge: inside the .85 m body half width, so the carry keeps touching
type MovingProp = { from: number; to: number; left: number; right: number; bottom: number; top: number; speed?: number; drift?: number };
type Carry = { prop: MovingProp; offset: number; x: number; time: number };
type CarriedCar = { distance: number; x: number; altitude?: number; body?: { front: number; rear: number }; recovery?: unknown; carry?: Carry };
type CarryRace = { player: CarriedCar; rivals: CarriedCar[]; traffic: CarriedCar[] };

/** Start carrying `car` after `prop` knocked it; false (nothing to carry) when the prop stands still. */
export function carryOn(car: CarriedCar, prop: MovingProp): boolean {
  if (!prop.speed && !prop.drift) return false;
  // A swept hit can end beyond the nose. Keep the carried body inside the contact boundary on the next step.
  const offset = car.distance - prop.from;
  const held = prop.speed
    ? Math.max(0.01 - (car.body?.front ?? 2.2), Math.min(offset, prop.to - prop.from + (car.body?.rear ?? 2.2) - 0.01))
    : offset;
  // A prop crossing the road (`drift`, a Tokyo line train) pushes the car sideways: `x` is then its offset to the prop's edge.
  car.carry = { prop, offset: held, x: prop.drift ? (prop.drift > 0 ? Math.min(FACE, car.x - prop.right) : Math.max(-FACE, car.x - prop.left)) : car.x, time: 0 };
  return true;
}

function stepCarry(race: CarryRace, car: CarriedCar, dt: number) {
  const carry = car.carry!, { prop } = carry;
  if (car.recovery || !(prop.speed || prop.drift)) return void delete car.carry; // a reset or fall takes over; the pass has ended
  car.distance = prop.from + carry.offset; car.x = prop.drift ? (prop.drift > 0 ? prop.right : prop.left) + carry.x : carry.x; // held against the face: steering and avoidance cannot slip out
  carry.time += dt;
  // Climbing above it or dropping below it (carried off an open deck end) is an ordinary flight or fall, no reset.
  if (!propTouches(prop, car, car.distance)) return void delete car.carry;
  if (carry.time < PROP_HIT_RESET - 1e-9 && Math.abs(car.x) <= ROAD_LIMIT) return; // pushed past the kerb: let go at once
  delete car.carry;
  if (car !== race.player || !requestRaceReset(race)) car.x = clearOf(prop, car.x);
}

/** Once per step, after every car has moved and met the props (end of `stepRaceWorld`). Allocates nothing. */
export function stepCarries(race: CarryRace, dt: number) {
  if (race.player.carry) stepCarry(race, race.player, dt);
  for (const car of race.rivals) if (car.carry) stepCarry(race, car, dt);
  for (const car of race.traffic) if (car.carry) stepCarry(race, car, dt);
}
