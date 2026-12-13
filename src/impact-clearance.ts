// A car thrown by an outside force is drawn where nothing solid is (rule: .claude/rules/impact-clearance.md).
// The crash slide (`RoadRecovery.slide`, road-falls.ts) is pushed out of every solid prop and other car it meets,
// along the shallower axis, and takes the pusher's velocity on that axis: a train's face carries the wreck with it,
// a standing prop or a stopped car stops it. Runs on every recovery step and allocates nothing.
import { firstProp } from './car-collisions.js';
import { carGap } from './course-race-step.ts';
import { vehicleContactSize } from './vehicle-contact-size.js';
import type { RoadRecovery } from './road-falls.ts';

type Solid = { from: number; to: number; left: number; right: number; bottom: number; top: number; speed?: number; drift?: number };
type Other = { distance: number; x: number; altitude?: number; speed?: number };
type Thrown = Other & { altitude: number; body?: { front: number; rear: number; halfWidth: number }; recovery?: RoadRecovery };
type ImpactRace = { trackId: string; player: Thrown; props: readonly Solid[]; rivals: readonly Other[]; traffic: readonly Other[] };

const HEIGHT = 1.8, CLEAR = .005, PASSES = 4;
const SCENERY_BODY = { front: 2.2, rear: 2.2, halfWidth: .85 }; // the box propTouches uses

let slide: NonNullable<RoadRecovery['slide']>, d = 0, x = 0, moved = false;
/** Push the slide out of one box (road interval [from, to], lateral [left, right]) moving at (speed, drift). */
function separate(from: number, to: number, left: number, right: number, front: number, rear: number, half: number, speed: number, drift: number) {
  const ahead = to - (d - rear), behind = d + front - from, outward = right - (x - half), inward = x + half - left;
  if (ahead <= 0 || behind <= 0 || outward <= 0 || inward <= 0) return;
  const along = Math.min(ahead, behind), across = Math.min(outward, inward);
  if (along <= across) {
    const sign = ahead < behind ? 1 : -1;
    slide.forward += sign * (along + CLEAR); d += sign * (along + CLEAR);
    slide.vf = sign > 0 ? Math.max(slide.vf, speed) : Math.min(slide.vf, speed);
  } else {
    const sign = outward < inward ? 1 : -1;
    slide.lateral += sign * (across + CLEAR); x += sign * (across + CLEAR);
    slide.vl = sign > 0 ? Math.max(slide.vl, drift) : Math.min(slide.vl, drift);
  }
  moved = true;
}

/** Keep the thrown player's drawn body out of race.props, rivals and traffic. No-op outside an impact slide. */
export function keepImpactClear(race: ImpactRace): void {
  const car = race.player, recovery = car.recovery;
  if (!recovery?.slide || recovery.reseated) return;
  slide = recovery.slide;
  const alt = car.altitude, prop = car.body ?? SCENERY_BODY, body = vehicleContactSize(race, car);
  d = car.distance + slide.forward; x = car.x + slide.lateral;
  for (let pass = 0; pass < PASSES; pass++) {
    moved = false;
    const { props } = race;
    for (let i = firstProp(props, d - prop.rear); i < props.length; i++) {
      const p = props[i]!;
      if (p.from > d + prop.front) break;
      if (p.top > alt && p.bottom < alt + HEIGHT) separate(p.from, p.to, p.left, p.right, prop.front, prop.rear, prop.halfWidth, p.speed ?? 0, p.drift ?? 0);
    }
    clearOfCars(race, race.rivals, body); clearOfCars(race, race.traffic, body);
    if (!moved) return;
  }
}

function clearOfCars(race: ImpactRace, cars: readonly Other[], body: { front: number; rear: number; halfWidth: number }) {
  const car = race.player;
  for (const other of cars) {
    if (Math.abs((other.altitude || 0) - car.altitude) >= HEIGHT) continue;
    const gap = carGap(race as never, car, other as never);
    if (gap === null) continue;
    const b = vehicleContactSize(race, other), at = car.distance + gap; // the other car's station in the thrown car's frame
    separate(at - b.rear, at + b.front, other.x - b.halfWidth, other.x + b.halfWidth, body.front, body.rear, body.halfWidth, other.speed ?? 0, 0);
  }
}
