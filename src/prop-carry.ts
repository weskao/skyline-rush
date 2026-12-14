// A moving solid prop (Tokyo's deck train) that hits a car carries it. Shared by rivals and traffic (and non-train moving props for the player): the
// hit itself is the ordinary `knock` (player-contacts.js `contact`, car-collisions.js `aiImpacts`); this module only
// holds the car against the prop's face at the prop's speed while they touch, then ends the carry.
import { clearOf, hitProp } from './car-collisions.js';
import { requestRaceReset, ROAD_LIMIT } from './game.js';

/** Seconds a car stays carried before it is let go: the player is reset as by R, a rival or traffic car is set beside the prop. */
export const PROP_HIT_RESET = 1.2;

type MovingProp = { from: number; to: number; left: number; right: number; bottom: number; top: number; speed?: number; drift?: number };
type Carry = { prop: MovingProp; offset: number; x: number; time: number };
type CarriedCar = { distance: number; x: number; altitude?: number; body?: { front: number; rear: number; halfWidth?: number }; recovery?: unknown; carry?: Carry };
type CarryRace = { player: CarriedCar; rivals: CarriedCar[]; traffic: CarriedCar[]; props: MovingProp[] };

const bodyOf = (car: CarriedCar) => ({ front: car.body?.front ?? 2.2, rear: car.body?.rear ?? 2.2, half: car.body?.halfWidth ?? .85 });
/** Out of a crossing prop's path along the road, to the nearer side: it never jumps the car through the train. */
function stepOutAlong(car: CarriedCar, prop: MovingProp) {
  const { front, rear } = bodyOf(car);
  car.distance = prop.to - (car.distance - rear) < car.distance + front - prop.from ? prop.to + rear : prop.from - front;
}

/**
 * After `prop` knocked `car`: a face moving into the car carries it, held touching that face and never inside the
 * prop (rule: .claude/rules/impact-clearance.md). A car driven into a crossing prop's side is set back out of its
 * path. False (the caller steps it out sideways) for a standing prop, a side-swipe, or a face moving away.
 */
export function carryOn(car: CarriedCar, prop: MovingProp): boolean {
  delete car.carry; // a new hit ends any earlier carry
  if (!prop.speed && !prop.drift) return false;
  const { front, rear, half } = bodyOf(car);
  const ahead = prop.to - (car.distance - rear), behind = car.distance + front - prop.from; // overlap to each face
  const outward = prop.right - (car.x - half), inward = car.x + half - prop.left;
  if (prop.drift) {
    if (Math.min(ahead, behind) <= Math.min(outward, inward) || (outward < inward) !== prop.drift > 0) return stepOutAlong(car, prop), true;
    car.carry = { prop, offset: car.distance - prop.from, x: prop.drift > 0 ? half : -half, time: 0 };
    return true;
  }
  if (Math.min(ahead, behind) > Math.min(outward, inward) || (ahead < behind) !== prop.speed! > 0) return false;
  car.carry = { prop, offset: prop.speed! > 0 ? prop.to - prop.from + rear : -front, x: car.x, time: 0 };
  return true;
}

/** Sets `car` beside `prop` (out of a crossing prop's path), then out of any part it lands in: never inside one. */
export function stepAside(race: { props: MovingProp[] }, car: CarriedCar, prop: MovingProp | null) {
  for (let i = 0; prop && i < 4; i++) {
    if (prop.drift) stepOutAlong(car, prop); else car.x = clearOf(prop, car.x);
    prop = hitProp(race.props, car, car.distance);
  }
}

let held: MovingProp | undefined;
const isHeld = (p: MovingProp) => p === held;
function stepCarry(race: CarryRace, car: CarriedCar, dt: number) {
  const carry = car.carry!, { prop } = carry;
  held = prop;
  if (car.recovery || !(prop.speed || prop.drift)) return void delete car.carry; // a reset or fall takes over; the pass has ended
  car.distance = prop.from + carry.offset; car.x = prop.drift ? (prop.drift > 0 ? prop.right : prop.left) + carry.x : carry.x; // held against the face: steering and avoidance cannot slip out
  carry.time += dt;
  // Held exactly on the face (no overlap), so it still touches while the other two axes overlap. Climbing above it,
  // dropping below it (carried off an open deck end) or the line curving away is an ordinary flight or fall, no reset.
  const { front, rear, half } = bodyOf(car), alt = car.altitude || 0;
  const against = prop.top > alt && prop.bottom < alt + 1.8 && (prop.drift
    ? prop.from < car.distance + front && prop.to > car.distance - rear
    : prop.right > car.x - half && prop.left < car.x + half);
  if (!against) return void delete car.carry;
  // Held on one part's face, it may meet another (the next car of a train on a curve): that part pushes it now.
  for (let i = 0, other; i < 3 && (other = hitProp(race.props, car, car.distance, isHeld)); i++) {
    held = other;
    if (!carryOn(car, other)) stepAside(race, car, other);
    else if (car.carry) car.carry.time = carry.time; // one hit, one carry time
  }
  held = undefined;
  if (car.carry !== carry) return;
  if (carry.time < PROP_HIT_RESET - 1e-9 && Math.abs(car.x) <= ROAD_LIMIT) return; // pushed past the kerb: let go at once
  delete car.carry;
  if (car !== race.player || !requestRaceReset(race)) stepAside(race, car, prop);
}

/** Once per step, after every car has moved and met the props (end of `stepRaceWorld`). Allocates nothing. */
export function stepCarries(race: CarryRace, dt: number) {
  if (race.player.carry) stepCarry(race, race.player, dt);
  for (const car of race.rivals) if (car.carry) stepCarry(race, car, dt);
  for (const car of race.traffic) if (car.carry) stepCarry(race, car, dt);
}
