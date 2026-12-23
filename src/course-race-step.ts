import { tokyoShortcutGap } from './tokyo-shortcuts.ts';
// Glue between the shared race loop (game.js, car-collisions.js, race-finish.js) and the per-car CourseGraph
// runtime (spec §5.3, H1–H7). Every hook is `race.course ? <graph path> : <legacy expression, verbatim>`.
import { physicalGap } from './circuit-track.ts';
import { chooseCourseNextEdge } from './course-ai-standings.ts';
import { roadAdvance } from './nose-steer.ts';
import { routeLength, sampleRouteCurvature } from './course-route-frame.ts';
import { COURSE_RUNTIMES, isCourseRuntime } from './course-runtimes.ts';
import { chooseBranchByLateral, carOf, courseCarsGap, courseNoRoadAt, courseRemaining, createCourseRuntime, placeCourseCar,
  moveFinishedCourseCar, rankCourseRuntime, recoverCourseCar, solidFlightPadAt, setCourseContact, stepCourseCar, type CourseHazard, type CourseRuntime, type CourseStepEvent } from './course-race.ts';
import { RESET_BACKTRACK, startRoadRecovery, type FallingCar, type RecoverySeat } from './road-falls.ts';
import { knock } from './car-collisions.js';
import { isParkedRival, parkFinishedRival } from './finished-rival.js';
import { attachCourseItems, groundAt, groundOffset, projectCourseItems, type CourseItem } from './course-items.ts';
import { placeSectionBurst } from './shortcut-rewards.ts';
import { raceTrack } from './race-tracks.ts';
import { rivalTakes, type RivalCollector, type TakeItem } from './rival-items.ts';
// Read only inside functions, so the game.js ↔ course-race-step.ts import cycle cannot hit the TDZ.
import { FLY_DRAIN, GAP_CLEARANCE, GAP_LIFT_RESERVE, GAP_SLOWDOWN, GAP_WARN_DISTANCE, GLIDE_FUEL_REGEN, ROAD_LIMIT } from './game.js';

interface Car { distance: number; id?: string; tokyoShortcut?: string }
interface RaceCar extends Car { x: number; altitude: number; finishTime?: number | null }
type Player = RaceCar & FallingCar & { fuel: number; effects?: { ghost: number } };
type Rival = RaceCar & RivalCollector & { pace: number; speed: number; cooldown?: number };
interface CourseRef { course?: CourseRuntime; player: object }
interface CourseHost extends CourseRef {
  trackId: string; seed: number; elapsed: number; length: number; player: Player; rivals: Rival[]; result: { time: number } | null;
  rings: CourseItem[]; pickups: CourseItem[]; traffic: (RaceCar & { speed: number })[]; hazards: unknown[]; sections: unknown[];
  mode: string; endless?: object; config: { difficulty?: string; itemRules?: string };
}
type Contact = (race: CourseHost, kind: 'barrier', obstacleX: number, intensity: number, retention: number) => void;

export const PLAYER_ID = 'YOU';
export const BRANCH_DEADBAND = 2.5; // m, one lane: inside it the player keeps the ground route (§6)
// Rivals and traffic carry `id` (traffic gets `traffic-<i>` in attachCourseItems).
const idOf = (race: CourseRef, car: Car): string => car === race.player ? PLAYER_ID : car.id as string;
const travelOf = (rt: CourseRuntime, id: string) => {
  const car = rt.cars.get(id);
  if (!car) throw new Error(`Unknown course car: ${id}`);
  return car.travel;
};

export function syncCourseContact(race: CourseRef, car: RaceCar): void {
  const id = idOf(race, car);
  if (isParkedRival(car)) moveFinishedCourseCar(race.course!, id, car);
  else setCourseContact(race.course!, id, car.x, car.distance);
}

/** H1: graph courses get a runtime; rings, pickups and traffic move onto its edges (Q3 follow-up), hazards and sections
 * come from the spec. Every other track is left untouched. */
export function attachCourse(race: CourseHost): void {
  // Both streaming modes use the shared highway, never a finite CourseGraph FINISH gate.
  if (race.endless) return;
  if (!isCourseRuntime(race.trackId)) {
    if (raceTrack(race.trackId)?.topology === 'course-graph') placeSectionBurst(race.rings, race.pickups, race.sections);
    return;
  }
  const grid = [race.player, ...race.rivals].map(car => ({ id: idOf(race, car), distance: car.distance, x: car.x }));
  race.course = createCourseRuntime(COURSE_RUNTIMES[race.trackId].spec, grid);
  race.hazards = []; race.sections = [];
  attachCourseItems(race, race.course);
}

// `travelled` is this frame's physical speed·dt (pace·dt for rivals), never the odometer delta: an odometer rewrite
// (a 1D respawn setting `distance`) then sweeps further than the bound and is rejected, not silently accepted.
function stepCar(rt: CourseRuntime, id: string, car: RaceCar, travelled: number, chooseEdge: (node: string) => string | null): CourseStepEvent {
  const course = rt.cars.get(id)!, { travel, last } = course;
  if (travel.finished) return 'finished';
  const curvature = sampleRouteCurvature(rt.spec.graph, travel.currentEdgeId, travel.localS);
  // Spec §5.3: speed·dt·(1 + |x|·curvature) + |Δx| + |Δaltitude| + 0.01. stepCourseCar adds the sampled frame's
  // discrete turn under the lever.
  const maxStep = travelled * (1 + Math.abs(car.x) * curvature) +
    Math.abs(car.x - last.x) + Math.abs(car.altitude - last.altitude) + 0.01;
  return stepCourseCar(rt, id, car, maxStep, chooseEdge);
}

const HAZARD_HEIGHT = 2.4; // m: a car at or above it clears a hazard (hazard-race.ts barrier height)
/** The first hazard swept from (prevEdge, prevS) to the car's travel at lane `x`, across at most one node. */
function hazardCrossed(rt: CourseRuntime, id: string, prevEdge: string, prevS: number, x: number, altitude: number): CourseHazard | null {
  const { travel } = rt.cars.get(id)!;
  if (altitude >= HAZARD_HEIGHT) return null;
  for (const h of rt.spec.hazards) {
    const from = h.edgeId === prevEdge ? prevS : h.edgeId === travel.currentEdgeId ? -1 : NaN; // NaN: another edge
    const to = h.edgeId === travel.currentEdgeId ? travel.localS : Infinity;
    if (h.localS > from && h.localS <= to && Math.abs(x - h.lateral) < h.radius) return h;
  }
  return null;
}

const CAR_CLEARANCE = 4.4; // m: the engine's car-vs-car contact length
/** §8: re-seat through placeCourseCar at the first slot clear of other cars on that edge and of hazard footprints. */
function recover(rt: CourseRuntime, id: string): { edgeId: string; localS: number; odometer: number } {
  const isClear = (edgeId: string, s: number): boolean =>
    [...rt.cars].every(([other, c]) => other === id || c.travel.currentEdgeId !== edgeId || Math.abs(c.travel.localS - s) >= CAR_CLEARANCE) &&
    rt.spec.hazards.every(h => h.edgeId !== edgeId || Math.abs(h.localS - s) >= h.radius);
  return recoverCourseCar(rt, id, isClear) ?? recoverCourseCar(rt, id, () => true)!; // all slots taken: the first, with respawn grace
}

/**
 * H2 + H6 for the player, called right after its odometer integration (game.js `gapNow`): measured step; over a flight
 * gap below GAP_CLEARANCE, or on a rejected sweep, start recovery using `recoverCourseCar` — that frame sweeps
 * no gate, hazard or score; else the hazard sweep. Returns false: the legacy 1D gap drop never runs on a course.
 */
export function stepCoursePlayer(race: CourseHost, dt: number, contact: Contact): false {
  const rt = race.course!, player = race.player, { travel, edgeStart } = rt.cars.get(PLAYER_ID)!;
  const prevEdge = travel.currentEdgeId, prevS = travel.localS;
  const event = stepCar(rt, PLAYER_ID, player, roadAdvance(player, dt),
    () => chooseBranchByLateral(rt.spec.graph, prevEdge, player.x, BRANCH_DEADBAND));
  if (event === 'rejected' || (courseNoRoadAt(rt, PLAYER_ID) && player.altitude < GAP_CLEARANCE)) {
    const seat = recover(rt, PLAYER_ID);
    if (event === 'rejected') player.distance = rt.cars.get(PLAYER_ID)!.last.distance;
    startRoadRecovery(player, { distance: seat.odometer, course: seat }, player.distance, race.elapsed, GAP_SLOWDOWN, 'fall', event !== 'rejected');
    return false;
  }
  if (event === 'crossed') projectCourseItems(race, prevEdge, edgeStart); // before game.js's ring/pickup loops
  const hazard = event !== 'finished' && !(player.effects && player.effects.ghost > 0) ? hazardCrossed(rt, PLAYER_ID, prevEdge, prevS, player.x, player.altitude) : null;
  if (hazard) {
    contact(race, 'barrier', hazard.lateral, 0.7, 0.6);
    const side = hazard.safePassSide === 'left' ? -1 : 1;
    player.x = Math.max(-ROAD_LIMIT, Math.min(ROAD_LIMIT, hazard.lateral + side * (hazard.radius + 0.86)));
    syncCourseContact(race, player);
  }
  return false;
}

export function courseResetSeat(rt: CourseRuntime, player: RaceCar): RecoverySeat {
  const car = rt.cars.get(PLAYER_ID)!, { currentEdgeId, localS } = car.travel;
  if (rt.spec.recoveryEdge[currentEdgeId]) {
    const pad=player.altitude===0?solidFlightPadAt(rt.spec,currentEdgeId,localS,player.x):undefined;
    if(pad)return {distance:player.distance,coursePad:{...pad,edgeId:currentEdgeId,localS,x:player.x,
      edgeStart:car.edgeStart,distance:player.distance,checkpoint:car.travel.nextCheckpoint}};
    const seat = recover(rt, PLAYER_ID);
    return { distance: seat.odometer, course: seat };
  }
  const s = Math.max(0, localS - RESET_BACKTRACK);
  return { distance: car.edgeStart + s, course: { edgeId: currentEdgeId, localS: s } };
}

export function placeCourseRecovery(race: CourseHost, seat: NonNullable<RecoverySeat['course']>): void {
  placeCourseCar(race.course!, PLAYER_ID, seat.edgeId, seat.localS, { ...race.player, altitude: 0 }, seat.checkpoint);
  projectCourseItems(race);
}

/** H2 for rivals, after this frame's distance integration: poses, gates, hazards, branch choice, finish times, standings. */
export function stepCourseCars(race: CourseHost, dt: number): void {
  const rt = race.course;
  if (!rt) return;
  const graph = rt.spec.graph, finishTimes: Record<string, number> = {};
  race.rivals.forEach((rival, i) => {
    const id = idOf(race, rival), { travel } = rt.cars.get(id)!, prevEdge = travel.currentEdgeId, prevS = travel.localS;
    // Q8: rivals are ground-only; seeded per driver so both ground alternates are raced.
    const event = stepCar(rt, id, rival, rival.pace * dt, node => chooseCourseNextEdge(graph, node, i + 1, false, race.seed));
    if (event === 'rejected') {
      const seat = recover(rt, id);
      rival.distance = seat.odometer;
      placeCourseCar(rt, id, seat.edgeId, seat.localS, rival);
    } else if (event !== 'finished' && !(rival.cooldown! > 0)) {
      const hazard = hazardCrossed(rt, id, prevEdge, prevS, rival.x, rival.altitude);
      if (hazard) knock(race, rival, Math.sign(rival.x - hazard.lateral) || -1, 0.7, 0.6); // aiImpacts' block response
    }
    if (event !== 'rejected' && event !== 'finished') rivalSweepsItems(race, rt, id, rival, prevEdge, prevS);
    if (event === 'finished' && rival.finishTime === null) {
      rival.finishTime = race.elapsed - dt + dt * rt.cars.get(id)!.finishFraction!;
      parkFinishedRival(rival);
      syncCourseContact(race, rival);
    }
    if (rival.finishTime != null) finishTimes[id] = rival.finishTime;
  });
  for (const car of race.traffic) { // ground route only; the bound is this frame's odometer move (no 1D respawns)
    const id = car.id!, course = rt.cars.get(id)!;
    if (course.travel.finished) continue;
    const event = stepCar(rt, id, car, Math.max(0, car.distance - course.last.distance), node =>
      graph.edges.find(e => e.from === node && graph.groundRoute.includes(e.id))?.id ?? null);
    if (event === 'rejected') {
      const seat = recover(rt, id);
      car.distance = seat.odometer;
      placeCourseCar(rt, id, seat.edgeId, seat.localS, car);
    }
  }
  if (race.result) finishTimes[PLAYER_ID] = race.result.time;
  rankCourseRuntime(rt, finishTimes);
}

/** Rival takes on the graph: the items on the edges this step swept, with the 1D take rules (rival-items.ts). */
function rivalSweepsItems(race: CourseHost, rt: CourseRuntime, id: string, rival: Rival, prevEdge: string, prevS: number): void {
  const { travel } = rt.cars.get(id)!;
  let rowTaken = NaN; // a full-width ring row pays once per car
  for (const ring of [false, true]) for (const item of ring ? race.rings : race.pickups) {
    if (item.edgeId !== prevEdge && item.edgeId !== travel.currentEdgeId) continue; // another edge: `from` would be NaN, so never swept
    const from = item.edgeId === prevEdge ? prevS : item.edgeId === travel.currentEdgeId ? -1 : NaN; // NaN: another edge
    const to = item.edgeId === travel.currentEdgeId ? travel.localS : Infinity;
    if (!(item.localS! > from && item.localS! <= to) || (ring && (item as { row?: boolean }).row && item.localS === rowTaken)) continue;
    if (rivalTakes(race, rival, item as TakeItem, ring) && ring) rowTaken = item.localS!;
  }
}

/** game.js traffic recycle on a graph course: a car 60 m behind the player re-seats 1400 m further up the ground route
 * (the legacy +1400 m); none past FINISH. Returns whether game.js adds the 1400 m to its odometer. */
export function recycleCourseTraffic(race: CourseHost, car: RaceCar): boolean {
  const rt = race.course!, graph = rt.spec.graph, { travel } = rt.cars.get(car.id!)!;
  if (travel.finished || progressGap(race, car, race.player) <= 60) return false;
  const target = groundOffset(graph, travel.currentEdgeId, travel.localS) + 1400;
  if (target > race.length - 100) return false;
  const seat = groundAt(graph, target);
  placeCourseCar(rt, car.id!, seat.edgeId, seat.localS, { distance: car.distance + 1400, x: car.x, altitude: car.altitude });
  return true;
}

/** AI avoidance (car-collisions.js): within a hazard's aiPreview ahead on the car's edge, block its unsafe side to the road edge. */
export function courseHazardBlockers(race: CourseRef, car: Car, out: number[]): void {
  const rt = race.course!, { travel } = rt.cars.get(idOf(race, car))!;
  for (const h of rt.spec.hazards) {
    const ahead = h.localS - travel.localS;
    if (h.edgeId !== travel.currentEdgeId || ahead < -2.2 || ahead > h.aiPreview) continue;
    if (h.safePassSide === 'right') out.push(-Infinity, h.lateral + h.radius); // right = +x (the road frame's right)
    else out.push(h.lateral - h.radius, Infinity);
  }
}

// Pulsed FLY hover (§11), the engine's stepRace physics: thrust adds FLY_THRUST m/s² while burning FLY_DRAIN; released FLY
// glides at GLIDE_GRAVITY m/s² regaining GLIDE_FUEL_REGEN. Holding height needs thrust duty g / (a + g) = 7/26, so the net
// burn is duty·FLY_DRAIN − (1 − duty)·GLIDE_FUEL_REGEN ≈ 1.12 fuel/s (not the continuous FLY_DRAIN of 1D bridges).
const FLY_THRUST = 19, GLIDE_GRAVITY = 7; // m/s², inline literals in game.js stepRace (no line headroom to export them)
const PULSE_MARGIN = 1.5; // × the hover burn: covers pulse overshoot and a less even rhythm than the scripted bot's
const pulsedBurn = (): number => {
  const duty = GLIDE_GRAVITY / (FLY_THRUST + GLIDE_GRAVITY);
  return duty * FLY_DRAIN - (1 - duty) * GLIDE_FUEL_REGEN;
};

/** First no-road interval on `edgeId` (starting `offset` m past the player's edge start) not yet passed at `s`. */
function gapWarning(race: CourseHost, edgeId: string | null, offset: number, s: number): { from: number; need: number } | null | undefined {
  const car = race.player, rt = race.course!;
  for (const [from, to] of (edgeId && rt.spec.noRoad[edgeId]) || []) {
    if (offset + to <= s) continue;
    if (offset + from - s > GAP_WARN_DISTANCE) return undefined;
    const seconds = (offset + to - Math.max(s, offset + from)) / Math.max(car.speed, 18);
    const need = PULSE_MARGIN * pulsedBurn() * seconds + (car.altitude >= GAP_CLEARANCE ? 0 : GAP_LIFT_RESERVE);
    return car.fuel < need ? { from: rt.cars.get(PLAYER_ID)!.edgeStart + offset + from, need } : null;
  }
  return undefined;
}
/** §11 gapChargeWarning on the graph (need from pulsed FLY): the next gap within GAP_WARN_DISTANCE on the player's edge, else on the branch its lane picks. */
export function courseGapWarning(race: CourseHost): { from: number; need: number } | null {
  const rt = race.course!, { travel } = rt.cars.get(PLAYER_ID)!, graph = rt.spec.graph;
  if (travel.finished) return null;
  const next = chooseBranchByLateral(graph, travel.currentEdgeId, race.player.x, BRANCH_DEADBAND);
  const here = gapWarning(race, travel.currentEdgeId, 0, travel.localS); // null: a gap in range, enough charge
  return here !== undefined ? here : gapWarning(race, next, routeLength(graph, travel.currentEdgeId), travel.localS) ?? null;
}

/** H3: signed metres from `a` to `b`; null = no interaction (another branch, or traffic that has left at FINISH). */
export function carGap(race: CourseRef & { trackId: string }, a: Car & { finishTime?: number | null }, b: Car & { finishTime?: number | null }): number | null {
  const rt = race.course;
  if (a.tokyoShortcut !== b.tokyoShortcut) return null;
  if (a.tokyoShortcut) return tokyoShortcutGap(a.tokyoShortcut, b.distance - a.distance);
  if (!rt) return physicalGap(race.trackId, a.distance, b.distance);
  const start = carOf(rt, idOf(race, a)), end = carOf(rt, idOf(race, b));
  if (start.travel.finished && !isParkedRival(a) && !(a === race.player && isParkedRival(b))) return null;
  if (end.travel.finished && !isParkedRival(b) && !(b === race.player && isParkedRival(a))) return null;
  return courseCarsGap(rt, start, end);
}

/** H4: how far `to` is ahead of `from` in race progress (remaining metres to FINISH on the graph). */
export function progressGap(race: CourseRef, from: Car, to: Car): number {
  const rt = race.course;
  return rt ? courseRemaining(rt, idOf(race, from)) - courseRemaining(rt, idOf(race, to)) : to.distance - from.distance;
}

/** H5: crossed FINISH (graph gate) / reached the race length (legacy). */
export function courseFinished(race: CourseRef & { length: number }, car: Car): boolean {
  const rt = race.course;
  return rt ? travelOf(rt, idOf(race, car)).finished : car.distance >= race.length;
}
