import { legacyClassicRoad, type ClassicRoad } from './classic-road-routes.ts';
import type { TrackSection } from './game-types.ts';
import { COURSE_RUNTIMES } from './course-runtimes.ts';
import { routeLength, sampleRoute } from './course-route-frame.ts';

export const ENDLESS_OPENING_METRES = 1500;
const SOLID_SECTIONS = new Set(['tunnel', 'boost-tunnel', 'ice', 'uphill', 'crosswind']);

/** Keep safe authored roadside cues, but never introduce missing pavement or fork collisions into the highway. */
export function endlessOpeningSections(sections: readonly TrackSection[]): TrackSection[] {
  return sections.filter(s => s.from >= 0 && s.to <= ENDLESS_OPENING_METRES && SOLID_SECTIONS.has(s.type));
}
export function useEndlessOpeningScenery(authored: boolean, station: number): boolean {
  return authored && station >= 0 && station < ENDLESS_OPENING_METRES;
}

const graphRoads = new Map<string, ClassicRoad>();
const gradeBlend = 400;

/** The graph's first grounded edge, then the same unbounded highway in its outgoing frame (no origin switch). */
export function endlessGraphRoad(id: string): ClassicRoad | undefined {
  if (graphRoads.has(id)) return graphRoads.get(id);
  const spec = Object.hasOwn(COURSE_RUNTIMES, id) ? COURSE_RUNTIMES[id].spec : undefined;
  if (!spec) return undefined;
  const graph = spec.graph, edge = graph.groundRoute[0];
  if (!edge) return undefined;
  const firstGap = spec.noRoad[edge]?.[0]?.[0] ?? Infinity;
  // Merge before a junction or a flight break: neither has a procedural-road counterpart.
  const end = Math.min(ENDLESS_OPENING_METRES, routeLength(graph, edge) - 12, firstGap - 12);
  if (end <= 0) return undefined;
  const startFrame = sampleRoute(graph, edge, 0), join = sampleRoute(graph, edge, end);
  const legacyHeading = legacyClassicRoad.heading(0);
  const yaw = Math.atan2(join.forward[0], -join.forward[2]), delta = yaw - legacyHeading;
  const sin = Math.sin(delta), cos = Math.cos(delta);
  const horizontalScale = Math.hypot(join.forward[0], join.forward[2]) * Math.cos(legacyHeading);
  const centre = (s: number): readonly [number, number] => {
    if (s < 0) return [startFrame.point[0] + startFrame.forward[0] * s, startFrame.point[2] + startFrame.forward[2] * s];
    if (s <= end) {
      const frame = sampleRoute(graph, edge, s);
      return [frame.point[0], frame.point[2]];
    }
    const [x, z] = legacyClassicRoad.point(s - end);
    return [join.point[0] + (x * cos - z * sin) * horizontalScale,
      join.point[2] + (x * sin + z * cos) * horizontalScale];
  };
  const heading = (s: number) => {
    if (s <= end) {
      const f = s <= 0 ? startFrame : sampleRoute(graph, edge, s);
      return Math.atan2(f.forward[0], -f.forward[2]);
    }
    return legacyClassicRoad.heading(s - end) + delta;
  };
  const elevation = (s: number) => {
    if (s < 0) return startFrame.point[1] + startFrame.forward[1] * s;
    if (s <= end) return sampleRoute(graph, edge, s).point[1];
    const m = Math.min(s - end, gradeBlend), t = m / gradeBlend;
    return join.point[1] + join.forward[1] * m * (1 - t) ** 2;
  };
  const road: ClassicRoad = {
    point(s, lane = 0) {
      const [x, z] = centre(s);
      if (!lane) return [x, z];
      const angle = heading(s);
      return [x + lane * Math.cos(angle), z + lane * Math.sin(angle)];
    },
    heading, elevation,
    pitch: s => Math.asin(Math.max(-1, Math.min(1, (elevation(s + .1) - elevation(s - .1)) / .2))),
    offset(x, z, reach = 16) {
      const dx = (x - join.point[0]) / horizontalScale, dz = (z - join.point[2]) / horizontalScale;
      const legacyZ = -dx * sin + dz * cos;
      if (legacyZ < -reach) return horizontalScale * legacyClassicRoad.offset(dx * cos + dz * sin, legacyZ);
      let nearest = Infinity;
      for (let s = 0; s < end + 4; s += 4) {
        const [px, pz] = centre(Math.min(s, end));
        nearest = Math.min(nearest, Math.hypot(px - x, pz - z));
      }
      return nearest <= reach ? nearest : Infinity;
    },
  };
  graphRoads.set(id, road);
  return road;
}

export function endlessGraphFrame(road: ClassicRoad, station: number) {
  const [x, z] = road.point(station), yaw = road.heading(station), pitch = road.pitch?.(station) ?? 0;
  const sin = Math.sin(yaw), cos = Math.cos(yaw), rise = Math.sin(pitch), level = Math.cos(pitch);
  return { point: { x, y: road.elevation?.(station) ?? 0, z },
    forward: [sin * level, rise, -cos * level] as [number, number, number],
    right: [cos, 0, sin] as [number, number, number], up: [-sin * rise, level, cos * rise] as [number, number, number] };
}
