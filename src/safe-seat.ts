// One safe seat for every road reset (rule: .claude/rules/safe-respawn.md). R, the automatic reset after a moving prop's
// hit, gap falls and span falls all reseat in stepRace's recovery branch, which passes the chosen distance through here.
import { hazardReach, type RaceHazard } from './hazard-race.ts';
import { LAND_HEIGHT, LAND_TIME } from './road-falls.ts';

type SeatProp = { from: number; to: number; left: number; right: number; bottom: number; top: number; speed?: number };
type SeatRace = { props?: readonly SeatProp[]; hazards?: readonly RaceHazard[] };

// The reseated car: x = 0, the ordinary body (±2.2 m long, ±.85 m wide, 1.8 m tall as in propTouches), from the road
// up to LAND_HEIGHT while it settles. A moving prop counts over the whole path it sweeps until touchdown, plus a frame.
const LENGTH = 2.2, HALF_WIDTH = .85, TOP = LAND_HEIGHT + 1.8, SWEEP = LAND_TIME + .1, MARGIN = .1, PASSES = 64;

/** `distance`, or the nearest station behind it where the landing car meets no solid prop, moving prop or hazard. */
export function clearSeat(race: SeatRace, distance: number): number {
  let d = distance;
  for (let pass = 0; pass < PASSES; pass++) {
    const before = d;
    for (const p of race.props ?? []) {
      if (p.right <= -HALF_WIDTH || p.left >= HALF_WIDTH || p.bottom >= TOP || p.top <= 0) continue;
      const travel = (p.speed ?? 0) * SWEEP, from = Math.min(p.from, p.from + travel), to = Math.max(p.to, p.to + travel);
      if (from <= d + LENGTH && to > d - LENGTH) d = from - LENGTH - MARGIN;
    }
    for (const h of race.hazards ?? []) {
      const reach = hazardReach(h);
      if (reach && Math.abs(h.x ?? 0) < reach + HALF_WIDTH && Math.abs(h.distance - d) <= LENGTH) d = h.distance - LENGTH - MARGIN;
    }
    if (d === before || d <= 0) break;
  }
  return Math.max(0, d);
}
