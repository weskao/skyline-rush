// Kart handling (owner, 2026-11-28): steering turns the nose and the car runs along it. Released, the nose keeps its
// direction, not its lane: nothing lines it back up, and a bend turns the road away from it. Only AUTO, after
// ASSIST_IDLE with no driving input, lines the nose up and follows the road. Full lock is limited by grip, so a slight
// press is a slight move; a lock into a bend follows the bend, and steering back toward the road's line is quick.
import { CROSSWIND_SPEED, ROAD_LIMIT } from './game.js'; // read only inside functions, so an import cycle cannot hit the TDZ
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
// Owner, 2026-11-28 (fifth report): 2 rad/s at any speed was 176 m/s2 sideways at 88 m/s, and a slight press crossed the road.
const GRIP = 30; // m/s2 sideways at full lock: a press builds the same slide at any road speed (a lane change takes .8 s)
const CRAWL_TURN = .1; // rad/s per m/s: slower than about 17 m/s the nose turns in proportion, and a stopped car does not turn
const RIGHTING = 2; // rad/s full lock turns the nose back toward the road's line: getting straight is quick, leaving it is gentle
const RIGHTING_FULL = .08; // rad off the road's line where steering back has all of RIGHTING
/** The lock into a bend that carries the car all the way round it: a full press at the lowest sensitivity setting. */
export const FOLLOW_LOCK = .4;
// shortcut: authored kinks (Stormline turns 115 degrees in 4 m) would spin the nose, so the road turns it at most
// 1/60 rad/m (a 60 m radius) and the rest stays road-relative. Upgrade if a course gets real hairpins tighter than that.
const MAX_BEND = 1 / 60;
const MAX_HEADING = .5; // rad, about 29 degrees off the road
// Owner, 2026-11-28 (third report): a road gentler than a 700 m radius reads straight and never turns away from the nose.
// Only 0-51% of each track is exactly straight; unthresholded, Tokyo's 9.5 km opening curve put a released car in the rail.
const STRAIGHT_TURN = 1 / 700;
/** s the nose takes to line up with the road once AUTO's lane keeping takes over. */
const NOSE_SETTLE = .1;
/** s with no driving input before AUTO keeps the lane; any press hands the nose straight back. */
export const ASSIST_IDLE = 1.5;

interface ForceRace { trackId: string; elapsed: number; course?: CourseRuntime; endless?: { practice?: boolean } }
interface ForceCar {
  distance: number; x: number; speed: number; altitude: number; steering: number; cooldown: number; impact?: { time: number } | null;
  span?: boolean; inShortcut?: boolean; section?: string | null; heading?: number; idle?: number;
}
/** `laneAssist` is AUTO with the throttle untouched (src/main.js). */
interface ForceInput { steer?: number; brake?: boolean; fly?: boolean; boost?: boolean; nitro?: boolean; laneAssist?: boolean }

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const yaw = (forward: readonly number[]): number => Math.atan2(forward[0], -forward[2]);
// Series, not Math.sin/cos: engines differ in their last bit and the replay hashes must not. Error < 2e-6 within MAX_HEADING.
const sine = (h: number): number => h * (1 - h * h / 6 * (1 - h * h / 20));
const cosine = (h: number): number => 1 - h * h / 2 * (1 - h * h / 12);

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
function edgeTurn(graph: CourseGraph, edgeId: string, localS: number): number {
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

/** rad/s a held full lock turns the nose against the road at this speed (grip-limited); a part lock turns it in proportion. */
export const turnAuthority = (speed: number): number => Math.min(CRAWL_TURN * Math.max(0, speed), GRIP / Math.max(0, speed));

// A knocked car is never turned back into what it hit during the knock's grace (clamp -> shove loop).
const knocked = (race: ForceRace, car: ForceCar): boolean => car.cooldown > 0 && race.elapsed - (car.impact?.time ?? -Infinity) < KNOCK_GRACE;

/**
 * rad/s the road turns away from the nose, now or `ahead` metres on (a graph course stops at its edge's end), 0 on
 * road gentler than `STRAIGHT_TURN`: test bots steer against it and turn in early, as a player does.
 */
export function cornerRate(race: ForceRace, car: ForceCar, ahead = 0): number {
  const turn = cornerTurn(race, car, ahead);
  return Math.abs(turn) < STRAIGHT_TURN ? 0 : -car.speed * clamp(turn, -MAX_BEND, MAX_BEND);
}

/** The road's turn under the car in rad/m, 0 where the car keeps the road's line (knock, span, shortcut, practice). */
function cornerTurn(race: ForceRace, car: ForceCar, ahead = 0): number {
  if (knocked(race, car) || car.span || car.inShortcut || race.endless?.practice) return 0;
  if (race.course) {
    const { travel } = race.course.cars.get('YOU')!;
    return edgeTurn(race.course.spec.graph, travel.currentEdgeId, travel.localS + ahead);
  }
  // Endless replaces a long-form course's route with the shared highway.
  if (race.endless && Object.hasOwn(COURSE_TRACKS, race.trackId)) return turnOver(legacyClassicRoad.heading, car.distance + ahead, Infinity);
  return roadTurn(race.trackId, car.distance + ahead);
}

/** The car's x after this step's move, stopped at the rail. Nothing steers it back: `resolveRail` places it. */
export function meetRail(car: ForceCar, lateralPosition: number): number {
  if (Math.abs(lateralPosition) <= ROAD_LIMIT) return lateralPosition;
  car.heading = 0; // the rail lines the nose up with the road
  return Math.sign(lateralPosition) * ROAD_LIMIT;
}

/** Metres along the road this step: a car angled across the road covers less of it. */
export const roadAdvance = (car: { speed: number; heading?: number }, dt: number): number => car.speed * cosine(car.heading ?? 0) * dt;

/**
 * Metres of sideways travel this step. Steering turns the nose (`heading`, rad, positive toward +x) at up to
 * `turnAuthority`, and a bend turns the road away from it at `cornerRate`, less the share a lock into the bend
 * follows (`FOLLOW_LOCK` follows all of it); the car runs along the nose and the nose keeps its direction. With AUTO on and no driving input for `ASSIST_IDLE`, the nose lines up with the road over
 * `NOSE_SETTLE` and follows it instead. A drift keeps the road's line and slides sideways by the lock; crosswind
 * moves every car.
 */
export function roadDrift(race: ForceRace, car: ForceCar, section: { dir?: number } | undefined, drifting: boolean, dt: number, input?: ForceInput, steeringWas = car.steering): number {
  const wind = car.section === 'crosswind' ? (section?.dir ?? 1) * CROSSWIND_SPEED : 0;
  const driving = !input?.laneAssist || input.steer || input.brake || input.fly || input.boost || input.nitro;
  car.idle = driving ? 0 : (car.idle ?? 0) + dt;
  if (drifting) { car.heading = 0; return (car.steering * Math.min(9, car.speed * 0.22) * DRIFT_LATERAL + wind) * dt; }
  const assist = car.idle >= ASSIST_IDLE, from = car.heading ?? 0;
  // Trapezoid step of heading' = -heading / NOSE_SETTLE while assisting: the same line-up at any frame rate.
  const settle = assist ? dt / NOSE_SETTLE / 2 : 0;
  // The turn builds by the square of the lock's ramp toward the held input, so a tap is a small turn and the
  // sensitivity setting stays a plain factor; letting go stops the turn at once.
  // Read at the step's midpoint lock, so a tap turns the nose the same at any frame rate.
  const held = Math.abs(input?.steer ?? 0), mid = (steeringWas + car.steering) / 2, lock = held ? mid * Math.min(1, Math.abs(mid) / held) : 0;
  // Grip is far below what a bend needs at these speeds, so the lock into a bend carries the car round it instead.
  const away = cornerRate(race, car), follow = clamp(-lock * Math.sign(away) / FOLLOW_LOCK, 0, 1);
  const grip = turnAuthority(car.speed), back = clamp(-from * Math.sign(lock) / RIGHTING_FULL, 0, 1);
  const turn = assist ? 0 : lock * (grip + back * Math.max(0, Math.min(CRAWL_TURN * car.speed, RIGHTING) - grip)) + away * (1 - follow);
  const heading = clamp((from * (1 - settle) + turn * dt) / (1 + settle), -MAX_HEADING, MAX_HEADING);
  car.heading = heading;
  // The midpoint heading keeps the slide the same per second at any frame rate.
  return (car.speed * sine((from + heading) / 2) + wind) * dt;
}
