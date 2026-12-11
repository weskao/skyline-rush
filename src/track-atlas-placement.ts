import { COURSE_RUNTIMES } from './course-runtimes.ts';
import type { CourseGraph } from './course-graph.ts';
import { edgeOf, routeLength, sampleRoute } from './course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as monsoon } from './courses/monsoon-ruins-runtime-adapter.ts';
import { STORMLINE_COURSE_GRAPH as stormline } from './courses/stormline-course-graph.ts';
import { VOLCANIC_CROWN_COURSE_GRAPH as volcanic } from './courses/volcanic-crown.ts';
import { FROSTBITE_CANYON_GRAPH as frostbite } from './courses/frostbite-canyon.ts';
import { raceTrack } from './race-tracks.ts';
import { TRACK_DETAIL_STATIONS } from './track-detail-look.ts';
import { trackFrame } from './track-paths.ts';

export interface AtlasAnchor {
  metres: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  side: number;
  lateral: number;
}
type Frame = ReturnType<typeof trackFrame>;
type Segment = { ax: number; az: number; bx: number; bz: number; half: number };
const measured: Readonly<Record<string, CourseGraph>> = {
  'monsoon-ruins': monsoon, 'stormline-megacity': stormline, 'volcanic-crown': volcanic, 'frostbite-canyon': frostbite,
};
const memo = new Map<string, { corridors: Segment[]; plans?: AtlasAnchor[][] }>();
const STEP = 10;
export const ATLAS_MARGIN = 12;
const EMPTY: readonly (readonly AtlasAnchor[])[] = [];
const LONG_PORTRAIT_OPENING = new Set(['coastal', 'cosmic', 'dune-tempest', 'monsoon-ruins', 'volcanic-crown']);
const graphOf = (id: string): CourseGraph | undefined => COURSE_RUNTIMES[id]?.spec.graph ?? measured[id];

function frameAt(id: string, s: number): Pick<Frame, 'point' | 'right'> {
  const graph = COURSE_RUNTIMES[id]?.spec.graph;
  if (!graph) return trackFrame(id, s);
  for (const edgeId of graph.groundRoute) {
    const length = routeLength(graph, edgeId);
    if (s <= length || edgeId === graph.groundRoute.at(-1)) {
      const f = sampleRoute(graph, edgeId, s);
      return { point: { x: f.point[0], y: f.point[1], z: f.point[2] }, right: [...f.right] };
    }
    s -= length;
  }
  return trackFrame(id, 0);
}

function corridorsFor(id: string): Segment[] {
  const saved = memo.get(id);
  if (saved) return saved.corridors;
  const corridors: Segment[] = [];
  const append = (length: number, point: (s: number) => { x: number; z: number }, half: number): void => {
    let a = point(0);
    for (let s = STEP; ; s += STEP) {
      const b = point(Math.min(length, s));
      corridors.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, half });
      if (s >= length) break;
      a = b;
    }
  };
  const graph = graphOf(id), track = raceTrack(id);
  if (track) {
    append(track.length, s => frameAt(id, s).point, 13);
    for (const section of track.sections) {
      if (section.type !== 'shortcut') continue;
      const offset = section.x ?? 0;
      append(section.to - section.from, s => {
        const f = frameAt(id, section.from + s);
        return { x: f.point.x + offset * f.right[0], z: f.point.z + offset * f.right[2] };
      }, 13);
    }
  }
  // Include ground AND flight alternatives independently. Never connect unrelated branch endpoints.
  for (const edge of graph?.edges ?? []) {
    const g = graph!;
    const width = edgeOf(g, edge.id)!.width;
    append(routeLength(g, edge.id), s => {
      const { point } = sampleRoute(g, edge.id, s);
      return { x: point[0], z: point[2] };
    }, width / 2 + 1);
  }
  memo.set(id, { corridors });
  return corridors;
}

export function atlasCorridorClearance(id: string, x: number, z: number): number {
  let allowance = Infinity;
  for (const p of corridorsFor(id)) {
    const dx = p.bx - p.ax, dz = p.bz - p.az;
    const t = Math.max(0, Math.min(1, ((x - p.ax) * dx + (z - p.az) * dz) / (dx * dx + dz * dz || 1)));
    allowance = Math.min(allowance, Math.hypot(x - (p.ax + t * dx), z - (p.az + t * dz)) - p.half);
  }
  return allowance;
}

export function atlasPlans(id: string): readonly (readonly AtlasAnchor[])[] {
  if (!Object.hasOwn(TRACK_DETAIL_STATIONS, id)) return EMPTY;
  const track = raceTrack(id);
  if (!track) return EMPTY;
  corridorsFor(id);
  const item = memo.get(id)!;
  if (item.plans) return item.plans;
  const stations = TRACK_DETAIL_STATIONS[id];
  item.plans = stations.map(([start], i) => {
    const end = stations[i + 1]?.[0] ?? track.length;
    const options: AtlasAnchor[] = [];
    // These approaches leave the near shoulder outside the portrait chase
    // view. Preserve it as a fallback instead of anchoring there first.
    const advances = i === 0 && LONG_PORTRAIT_OPENING.has(id) ? [145, 225, 315, 485, 85] : [85, 145, 225, 315, 485];
    for (const advance of advances) {
      const metres = Math.min(end - 35, start + advance);
      if (metres < start || track.sections.some(s => s.type === 'gap' && metres >= s.from - 30 && metres <= s.to + 30)) continue;
      const f = frameAt(id, metres);
      for (const lateral of [29, 37, 47, 58, 72]) for (const side of [i % 2 ? -1 : 1, i % 2 ? 1 : -1]) {
        const x = f.point.x + f.right[0] * lateral * side;
        const z = f.point.z + f.right[2] * lateral * side;
        if (atlasCorridorClearance(id, x, z) < ATLAS_MARGIN) continue;
        options.push({ metres, x, z, y: f.point.y, side, lateral, yaw: Math.atan2(-f.right[0] * side, -f.right[2] * side) });
      }
    }
    return options;
  });
  return item.plans;
}
