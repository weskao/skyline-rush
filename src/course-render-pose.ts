import type { CourseRuntime } from './course-race.ts';
import { chooseBranchByLateral } from './course-race.ts';
import { edgeOf, routeLength, sampleRoute, sampleRoutePoint } from './course-route-frame.ts';
import type { CoursePoint3 } from './course-graph.ts';
import { skyfallVisualFrame, skyfallVisualPosition } from './courses/skyfall-visual-surface.ts';

export interface GraphRenderTravel {
  edgeId: string; localS: number; lateral: number; altitude: number; runout: number; finished: boolean;
}
export interface GraphRenderSnapshot extends GraphRenderTravel { id: string; race: CourseRuntime }

/** Interpolate along the actual selected edge(s), never through empty world space.
 * Reject snapshots from another race, a recovery seat or an unrelated branch. */
export function graphRenderTravel(rt: CourseRuntime, id: string, previous?: GraphRenderSnapshot, alpha = 1): GraphRenderTravel | undefined {
  if (rt.spec.graph.id !== 'skyfall-archipelago') return;
  const car = rt.cars.get(id);
  if (!car) return;
  const graph = rt.spec.graph, travel = car.travel;
  const now = {edgeId: travel.currentEdgeId, localS: travel.localS,
    lateral: travel.finished ? car.last.x : travel.lateral,
    altitude: travel.finished ? car.last.altitude : travel.altitude,
    runout: car.runout, finished: travel.finished};
  if (!previous || previous.race !== rt || previous.id !== id || !Number.isFinite(alpha) || alpha >= 1 ||
      previous.finished !== now.finished || Math.abs(previous.lateral - now.lateral) > 10 ||
      Math.abs(previous.altitude - now.altitude) > 10) return now;
  const t = Math.max(0, alpha), mix = (a: number, b: number) => a + (b - a) * t;
  let edgeId = now.edgeId, localS = now.localS;
  if (previous.edgeId === now.edgeId) {
    if (Math.abs(previous.localS - now.localS) > 20 || Math.abs(previous.runout - now.runout) > 20) return now;
    localS = mix(previous.localS, now.localS);
  } else {
    const before = edgeOf(graph, previous.edgeId), after = edgeOf(graph, now.edgeId);
    if (!before || before.to !== after?.from) return now;
    const length = routeLength(graph, before.id), remaining = length - previous.localS;
    if (remaining < 0 || remaining + now.localS > 20) return now;
    const advance = (remaining + now.localS) * t;
    if (advance < remaining) { edgeId = before.id; localS = previous.localS + advance; }
    else localS = advance - remaining;
  }
  return {edgeId, localS, lateral: mix(previous.lateral, now.lateral),
    altitude: mix(previous.altitude, now.altitude), runout: mix(previous.runout, now.runout), finished: now.finished};
}
export function graphOrigin(rt: CourseRuntime, visual = graphRenderTravel(rt, 'YOU')): CoursePoint3 {
  if (visual) return skyfallVisualFrame(visual.edgeId, visual.localS).point;
  const car = rt.cars.get('YOU');
  if (!car) throw new Error('CourseGraph runtime has no player');
  return sampleRoutePoint(rt.spec.graph, car.travel.currentEdgeId, car.travel.localS);
}

/** The car and streamed road share a physical frame. Different branches never share a fake 1D coordinate. */
export function graphCarVisual(rt: CourseRuntime, id: string, origin: CoursePoint3, visual = graphRenderTravel(rt, id)) {
  const car = rt.cars.get(id), player = rt.cars.get('YOU');
  if (!car || !player) return null;
  const from = player.pose.point;
  if (visual) {
    const f = skyfallVisualFrame(visual.edgeId, visual.localS, visual.lateral);
    const world = skyfallVisualPosition(visual.edgeId, visual.localS, visual.lateral, visual.altitude).map((v,i)=>v+f.forward[i]!*visual.runout);
    return {position: world.map((v, i) => v - origin[i]!),
      frame: {point: world, right: [...f.right], up: [...f.up], forward: [...f.forward]},
      finished: visual.finished, separation: id === 'YOU' ? 0 : Math.hypot(world[0]! - from[0]!, world[1]! - from[1]!, world[2]! - from[2]!)};
  }
  const world = car.pose.point;
  return {
    position: [world[0] - origin[0], world[1] - origin[1], world[2] - origin[2]],
    frame: car.pose, finished: car.travel.finished,
    separation: Math.hypot(world[0] - from[0], world[1] - from[1], world[2] - from[2]),
  };
}

/** Follow the same lateral branch decision as the host physics; never look along a flattened route. */
export function graphLookAhead(rt: CourseRuntime, lateral: number, ahead: number, visual?: GraphRenderTravel) {
  const graph = rt.spec.graph, travel = rt.cars.get('YOU')?.travel;
  if (!travel) throw new Error('CourseGraph runtime has no player');
  let edgeId = visual?.edgeId ?? travel.currentEdgeId, s = visual?.localS ?? travel.localS, remaining = Math.max(0, ahead);
  const sample = (id: string, s: number) => graph.id === 'skyfall-archipelago' ? skyfallVisualFrame(id,s,lateral) : sampleRoute(graph,id,s);
  for (let i = 0; i <= graph.edges.length; i++) {
    const length = routeLength(graph, edgeId);
    if (s + remaining <= length) return sample(edgeId, s + remaining);
    const edge = edgeOf(graph, edgeId);
    const next = edge && chooseBranchByLateral(graph, edgeId, lateral, 2.5);
    if (!next) return sample(edgeId, length);
    remaining -= Math.max(0, length - s);
    edgeId = next; s = 0;
  }
  throw new Error('CourseGraph look-ahead exceeded acyclic route');
}

export function graphFinishVisual(rt: CourseRuntime, origin: CoursePoint3) {
  const graph = rt.spec.graph, last = graph.groundRoute.at(-1)!;
  const frame = sampleRoute(graph, last, routeLength(graph, last));
  const point = frame.point, player = rt.cars.get('YOU')?.pose.point ?? origin;
  return {
    frame, position: [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]],
    separation: Math.hypot(point[0] - player[0], point[1] - player[1], point[2] - player[2]),
  };
}
