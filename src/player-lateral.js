import { classicRoadRoute } from './classic-road-routes.ts';
import { CIRCUIT_ID } from './circuit-track.ts';
import { CROSSWIND_SPEED, LANES, ROAD_LIMIT } from './game.js';
import { DRIFT_LATERAL } from './drive-rules.ts';
import { isFollowingVehicle } from './player-contacts.js';
import { TOKYO_BRANCH_LIMIT } from './tokyo-shortcuts.ts';

/** The rail the player meets: Tokyo's shortcut branch is narrower than the main road. */
export const playerRoadLimit = car => car.tokyoShortcut ? TOKYO_BRANCH_LIMIT : ROAD_LIMIT;

// v0.33.0: grounded fast cars run slightly wide on the flat classic curves.
// Harbor Circuit had no corner push in that release, only optional lane assist.
function cornerPush(road, distance, speed) {
  if (!road || speed <= 35) return 0;
  const turn = (road.heading(distance + 2) - road.heading(distance - 2)) / 4;
  const push = -turn * .25 * (speed - 35) ** 2;
  return Math.max(-2.8, Math.min(2.8, push));
}

export function playerLateralPosition(race, input, steer, drifting, section, dt) {
  const car = race.player;
  const road = classicRoadRoute(race.trackId);
  const flatRoad = !race.endless?.practice && ((road && !road.elevation) || race.trackId === CIRCUIT_ID);
  let lateral = car.x + car.steering * Math.min(9, car.speed * 0.22) * (drifting ? DRIFT_LATERAL : 1) * dt;
  if (flatRoad && car.altitude < .1 && !drifting) lateral += cornerPush(road, car.distance, car.speed) * dt;
  if (car.section === 'crosswind') lateral += (section.dir ?? 1) * CROSSWIND_SPEED * dt;
  // Keep flight, drift grace, tutorial and contact recovery on the current model.
  if (flatRoad && car.altitude === 0 && !drifting && input.laneAssist === true && steer === 0 &&
      car.cooldown === 0 && car.speed > 5 && !isFollowingVehicle(car)) {
    const lane = LANES.reduce((best, centre) => Math.abs(centre - car.x) < Math.abs(best - car.x) ? centre : best);
    lateral += (lane - lateral) * (1 - Math.exp(-3 * dt));
  }
  return lateral;
}
