// Nose steering (owner, 2026-11-29, seventh report): on a straight a press moves the car a little and the nose stays
// straight (the v0.33.0 lateral model). Released, the nose keeps its world direction: a bend turns the road away from
// it and the car runs toward the outer rail; AUTO (F2) never changes this. A held lock turns the nose back with the
// road, limited by grip, so a hairpin at speed needs the brake or a drift (a drift keeps the road's line). The optional rail assist (off by default,
// like a kart racer's smart steering) only straightens a nose that would reach the rail; it never takes the bend.
import { CROSSWIND_SPEED } from './game.js'; // read only inside functions, so an import cycle cannot hit the TDZ
import { endlessGraphRoad } from './endless-opening.ts';
import { legacyClassicRoad } from './classic-road-routes.ts';
import type { CourseGraph } from './course-graph.ts';
import type { CourseRuntime } from './course-race.ts';
import { DRIFT_LATERAL } from './drive-rules.ts';
import { routeLength, sampleRoute } from './course-route-frame.ts';
import { COURSE_TRACKS, raceTrack } from './race-tracks.ts';
import { trackFrame } from './track-paths.ts';

const CELL = 4; // m per cached curvature sample
const REACH = 8; // m either side: reads the bend rather than a frame seam on measured routes
const TURN_STEPS = 2 ** 30; // per rad/m
const KNOCK_GRACE = 1.5; // s, the cooldown `knock` grants
/** m/s2 sideways a held full lock turns the car with the road: every classic bend holds at 88 m/s, a 60 m hairpin at 62. */
export const GRIP = 65;
const CRAWL_TURN = .1; // rad/s per m/s: below about 17 m/s the nose turns in proportion, and a stopped car does not turn
// shortcut: authored kinks (Stormline turns 115 degrees in 4 m) would spin the nose, so the road turns it at most
// 1/60 rad/m (a 60 m radius) and the rest stays road-relative. Upgrade if a course gets real hairpins tighter than that.
const MAX_BEND = 1 / 60;
const MAX_HEADING = .5; // rad, about 29 degrees off the road
// Owner, 2026-11-28 (third report): a road gentler than a 700 m radius reads straight and never turns away from the nose.
const STRAIGHT_TURN = 1 / 700;
/** s ahead the rail assist looks: a nose that would reach the rail sooner is straightened. */
export const ASSIST_HORIZON = .9;

interface SteerRace { trackId: string; mode?: string; elapsed: number; course?: CourseRuntime; endless?: { practice?: boolean } }
interface SteerCar {
  distance: number; x: number; speed: number; steering: number; cooldown: number; impact?: { time: number } | null;
  span?: boolean; inShortcut?: boolean; tokyoShortcut?: string; section?: string | null; heading?: number;
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const yaw = (forward: readonly number[]): number => Math.atan2(forward[0], -forward[2]);
// Series, not Math.sin: engines differ in their last bit and the replay hashes must not. Error < 2e-6 within MAX_HEADING.
const sine = (h: number): number => h * (1 - h * h / 6 * (1 - h * h / 20));

function turnOver(heading: (s: number) => number, s: number, end: number): number {
  const from = Math.max(0, s - REACH), to = Math.min(end, s + REACH), delta = heading(to) - heading(from);
  // Snapped to 2^-30 rad/m: engines differ in the last bit of sin/cos/atan2, and the replay hashes must not.
  return to > from ? Math.round(Math.atan2(Math.sin(delta), Math.cos(delta)) / (to - from) * TURN_STEPS) / TURN_STEPS : 0;
}

// Lazily filled so a race start has no hitch. Track geometry is immutable, so a filled cell is never invalidated.
const roadTurns = new WeakMap<object, Float64Array>();
const edgeTurns = new WeakMap<CourseGraph, Map<string, Float64Array>>();
const blankCells = (metres: number): Float64Array => new Float64Array(Math.ceil(metres / CELL) + 1).fill(NaN);

/** Two track lengths cover Endless: odd runs mirror the road and loops repeat. */
function roadTurn(id: string, distance: number): number {
  const track = raceTrack(id)!, period = track.length * 2;
  let cells = roadTurns.get(track);
  if (!cells) roadTurns.set(track, cells = blankCells(period));
  const cell = Math.floor((((distance % period) + period) % period) / CELL), cached = cells[cell];
  if (cached === cached) return cached;
  return cells[cell] = turnOver(s => yaw(trackFrame(id, s, true).forward), (cell + .5) * CELL, Infinity);
}

/** Graph courses read the car's own edge, so an alternate branch gets its own curvature. */
export function edgeTurn(graph: CourseGraph, edgeId: string, localS: number): number {
  let edges = edgeTurns.get(graph);
  if (!edges) edgeTurns.set(graph, edges = new Map());
  let cells = edges.get(edgeId);
  if (!cells) edges.set(edgeId, cells = blankCells(routeLength(graph, edgeId)));
  const cell = Math.min(cells.length - 1, Math.floor(localS / CELL)), cached = cells[cell];
  if (cached === cached) return cached;
  return cells[cell] = turnOver(s => yaw(sampleRoute(graph, edgeId, s).forward), (cell + .5) * CELL, routeLength(graph, edgeId));
}

/** The road's turn in rad/m at a distance, capped at MAX_BEND (positive yaws the road toward +x). */
export const roadBend = (id: string, distance: number): number => clamp(roadTurn(id, distance), -MAX_BEND, MAX_BEND);

/** rad/s a held full lock turns the nose with the road at this speed (grip-limited); a part lock turns in proportion. */
export const turnAuthority = (speed: number): number => Math.min(CRAWL_TURN * Math.max(0, speed), GRIP / Math.max(1e-6, speed));

// A knocked car keeps the road's line through the knock's grace (no clamp -> shove loop).
const knocked = (race: SteerRace, car: SteerCar): boolean => car.cooldown > 0 && race.elapsed - (car.impact?.time ?? -Infinity) < KNOCK_GRACE;

/** The road's turn under the car in rad/m, 0 where the car keeps the road's line (knock, span, shortcut, practice). */
function cornerTurn(race: SteerRace, car: SteerCar, ahead: number): number {
  if (knocked(race, car) || car.span || car.inShortcut || car.tokyoShortcut || race.endless?.practice) return 0;
  if (race.course) {
    const { travel } = race.course.cars.get('YOU')!;
    return edgeTurn(race.course.spec.graph, travel.currentEdgeId, travel.localS + ahead);
  }
  // The streamed graph opening borrows the authored cornering; Elimination retains the legacy highway.
  if (race.endless && Object.hasOwn(COURSE_TRACKS, race.trackId)) {
    const road = race.mode === 'endless' ? endlessGraphRoad(race.trackId) ?? legacyClassicRoad : legacyClassicRoad;
    return turnOver(road.heading, car.distance + ahead, Infinity);
  }
  return roadTurn(race.trackId, car.distance + ahead);
}

/** rad/s the road turns away from a released nose, now or `ahead` metres on; 0 on road gentler than STRAIGHT_TURN. */
export function cornerRate(race: SteerRace, car: SteerCar, ahead = 0): number {
  const turn = cornerTurn(race, car, ahead);
  return Math.abs(turn) < STRAIGHT_TURN ? 0 : -car.speed * clamp(turn, -MAX_BEND, MAX_BEND);
}

/** The car's x after this step's move, stopped at the rail; the rail lines the nose up, so the car slides along it. */
export function meetRail(car: SteerCar, lateralPosition: number, roadLimit: number): number {
  if (Math.abs(lateralPosition) <= roadLimit) return lateralPosition;
  car.heading = 0;
  return Math.sign(lateralPosition) * roadLimit;
}

/** Metres along the road this step: a car angled across the road covers less of it. */
export const roadAdvance = (car: { speed: number; heading?: number }, dt: number): number => {
  const h = car.heading ?? 0;
  return car.speed * (1 - h * h / 2 * (1 - h * h / 12)) * dt;
};

/**
 * Metres of sideways travel this step. `heading` (rad, positive toward +x) is the nose's angle off the road: a bend
 * turns the road away from it at `cornerRate`. The lock first turns an angled nose back toward the road's line at up
 * to `turnAuthority` (never past it); whatever authority is left moves the car steering x min(9, .22 v) m/s as in
 * v0.33.0. With `railAssist`, a nose that would reach the rail within ASSIST_HORIZON is turned back as if the lock
 * pressed fully away from the rail, unless the driver steers toward that rail. A drift keeps the road's line and
 * slides sideways by the lock x DRIFT_LATERAL. Crosswind moves every car.
 */
export function noseStep(race: SteerRace, car: SteerCar, section: { dir?: number } | undefined, drifting: boolean, dt: number, roadLimit: number, railAssist = false): number {
  const wind = car.section === 'crosswind' ? (section?.dir ?? 1) * CROSSWIND_SPEED : 0;
  if (drifting) { car.heading = 0; return (car.steering * Math.min(9, car.speed * 0.22) * DRIFT_LATERAL + wind) * dt; }
  const from = car.heading ?? 0, free = clamp(from + cornerRate(race, car) * dt, -MAX_HEADING, MAX_HEADING);
  let lock = car.steering;
  if (railAssist && free !== 0) {
    const out = Math.sign(free), slide = car.speed * sine(free) * out, room = roadLimit - car.x * out;
    if (slide > 0 && room < slide * ASSIST_HORIZON && lock * out <= 0) lock = -out * Math.max(1, Math.abs(lock));
  }
  const authority = Math.abs(lock) * turnAuthority(car.speed) * dt;
  // Only a lock against the nose's angle turns it, and never past the road's line: no overshoot, no ping-pong.
  const used = lock * free < 0 ? Math.min(authority, Math.abs(free)) : 0;
  const heading = free + Math.sign(lock) * used;
  car.heading = heading;
  const share = authority > 0 ? 1 - used / authority : 1;
  const steer = car.steering * share * Math.min(9, car.speed * 0.22);
  // The midpoint heading keeps the slide the same per second at any frame rate.
  return (car.speed * sine((from + heading) / 2) + steer + wind) * dt;
}
