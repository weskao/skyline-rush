import { firstProp, propTouches } from './car-collisions.js';
import { physicalGap } from './circuit-track.ts';
import { courseCarsGap, type CourseRuntime } from './course-race.ts';
import { hazardPose, type RaceHazard } from './hazard-race.ts';
import { OBJECT_CATALOG } from './object-catalog.ts';
import { tokyoShortcutGap } from './tokyo-shortcuts.ts';
import { bodiesShareHeight, vehicleContactSize } from './vehicle-contact-size.js';

interface Vehicle {
  distance: number;
  x: number;
  altitude?: number;
  id?: string;
  finishTime?: number | null;
  tokyoShortcut?: string;
}
type Prop = Parameters<typeof propTouches>[0];
export interface FinishCoastRace {
  trackId?: string;
  elapsed?: number;
  course?: CourseRuntime;
  player: Partial<Vehicle> & { recovery?: unknown; carry?: unknown };
  traffic?: Vehicle[];
  rivals?: Vehicle[];
  props?: Prop[];
  hazards?: RaceHazard[];
}

const BUMPER_CLEARANCE = 0.03;

/** Bound the cosmetic roll against the frozen, collision-resolved finish snapshot. */
export function finishCoastLimit(race: FinishCoastRace, travel: number): number {
  const { player, course, props } = race;
  const { distance, altitude = 0, x = 0 } = player;
  if (player.recovery || player.carry) return 0;
  if (distance === undefined || travel <= 0) return travel;
  const body = vehicleContactSize(race, player);
  let limit = travel;
  const graphPlayer = course?.cars.get('YOU');
  for (const fleet of [race.traffic, race.rivals]) for (const car of fleet ?? []) {
    if (car.tokyoShortcut !== player.tokyoShortcut || !bodiesShareHeight(player, car)) continue;
    const size = vehicleContactSize(race, car);
    if (Math.abs(x - car.x) >= body.halfWidth + size.halfWidth) continue;
    const graphCar = car.id ? course?.cars.get(car.id) : undefined;
    // Graph traffic that ran out of road is hidden. Parked rivals stay solid.
    if (course && (!graphCar || !graphPlayer || (graphCar.travel.finished && car.finishTime == null))) continue;
    const gap = course && graphPlayer && graphCar ? courseCarsGap(course, graphPlayer, graphCar) :
      player.tokyoShortcut ? tokyoShortcutGap(player.tokyoShortcut, car.distance - distance) :
        physicalGap(race.trackId ?? '', distance, car.distance);
    if (gap !== null && gap >= 0) limit = Math.min(limit, gap - size.rear - body.front - BUMPER_CLEARANCE);
  }
  // The Tokyo shortcuts use a separate deck from the main road's scene props.
  if (props?.length && !player.tokyoShortcut && limit > 0) {
    const probe = { distance: distance + limit, altitude, x, body };
    for (let i = firstProp(props, distance - body.rear); i < props.length; i++) {
      const part = props[i]!;
      if (part.from > probe.distance + body.front) break;
      if (part.to > distance && propTouches(part, probe, distance)) {
        limit = Math.min(limit, part.from - distance - body.front - BUMPER_CLEARANCE);
      }
    }
  }
  for (const hazard of race.hazards ?? []) {
    if (hazard.placement && OBJECT_CATALOG[hazard.placement.type].effect !== 'block') continue;
    const halfLength = hazard.halfLength ?? 0.65;
    const gap = physicalGap(race.trackId ?? '', distance, hazard.distance);
    if (gap + halfLength <= 0 || gap - halfLength > limit + body.front) continue;
    const pose = hazardPose(hazard, race.elapsed ?? 0);
    if (pose.active && pose.altitude + (hazard.height ?? 2.5) > altitude && pose.altitude < altitude + 1.8 &&
        Math.abs(x - pose.x) < body.halfWidth + (hazard.halfWidth ?? 1.55)) {
      limit = Math.min(limit, gap - halfLength - body.front - BUMPER_CLEARANCE);
    }
  }
  return Math.max(0, limit);
}
