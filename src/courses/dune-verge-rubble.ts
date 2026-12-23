import { Color, IcosahedronGeometry } from 'three';
import { routeLength, sampleRoute } from '../course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph, DUNE_TEMPEST_RUNTIME_METADATA as metadata } from './dune-tempest-runtime-adapter.ts';

type Vec3 = readonly [number, number, number];
type Frame = { readonly point: Vec3; readonly right: Vec3; readonly forward: Vec3 };
type Verge = { readonly from: number; readonly every: number; readonly left: number; readonly tones: readonly number[] };

const RED = [0x8f4f36, 0xa7603f, 0x7c4431, 0xb9764d], SHALE = [0x5f4438, 0x745141, 0x4f3a31, 0x8a6550];
/** `left` is the share of falls on the left bank: below the red shelf first, then the crest's broken shale. */
const VERGES: Readonly<Record<string, Verge>> = {
  'sunset-start': { from: 420, every: 38, left: .72, tones: RED },
  'dune-s-bends': { from: 40, every: 34, left: .72, tones: RED },
  'winding-wadi': { from: 40, every: 34, left: .66, tones: RED },
  'dune-crest-cut': { from: 60, every: 36, left: .5, tones: RED },
  'canyon-switchbacks': { from: 60, every: 25, left: .68, tones: SHALE },
  'stone-ring-corridor': { from: 40, every: 27, left: .62, tones: SHALE },
};
// One broken slab, two or three blocks at its foot, then gravel strewn toward the shoulder.
const FALL = [[13.6, 2.1], [11.4, 1.15], [15.7, 1.3], [9.2, .55], [10.1, .42], [8.1, .33], [12.3, .48]] as const;
const SAND = new Color(0xb77b49), SHOULDER = 6.4;
export const duneRand = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

const rand = duneRand;
/** The plain shoulder colour for the `count` ribbon vertices that come before any added stone. */
export const duneShoulderSand = (count: number) => Array.from({ length: count }, () => [SAND.r, SAND.g, SAND.b]).flat();

/** Faceted shell without the faces that always sit under the sand. */
const SHELL = (() => {
  const geometry = new IcosahedronGeometry(1, 0), p = geometry.getAttribute('position'), faces: Vec3[][] = [];
  for (let i = 0; i < p.count; i += 3) {
    const face = [0, 1, 2].map(k => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)] as Vec3);
    if (face.reduce((sum, v) => sum + v[1], 0) / 3 > -.7) faces.push(face);
  }
  geometry.dispose();
  return faces;
})();

export const RUBBLE_FACES = SHELL.length;

// Stations and rule of the terrain grid (dune-tempest-terrain.ts), so a fall is seated on the sand that is drawn.
const CELL = 8;
type Road = { x: number; y: number; z: number; half: number; air: boolean };
let roads: Road[] | undefined;
const allRoads = () => roads ??= graph.edges.flatMap(edge => {
  const length = routeLength(graph, edge.id), count = Math.ceil(length / CELL);
  const solid = metadata.flightShortcuts.find(({ edgeId }) => edgeId === edge.id)?.solidRoadIntervals;
  return Array.from({ length: count + 1 }, (_, i) => {
    const s = length * i / count, { point: [x, y, z] } = sampleRoute(graph, edge.id, s);
    return { x, y, z, half: edge.width / 2, air: !!solid && !solid.some(([from, to]) => s >= from && s <= to) };
  });
});
export const withinDuneRoad = (road: Road, x: number, z: number, reach: number) =>
  (x - road.x) ** 2 + (z - road.z) ** 2 < (road.half + reach) ** 2;
const within = withinDuneRoad;
export const duneRoadsAround = ([x, , z]: Vec3, reach: number) => allRoads().filter(road => within(road, x, z, reach));
function sandHeight(near: readonly Road[], x: number, z: number): number {
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL), u = x / CELL - gx, v = z / CELL - gz;
  const corner = (i: number, k: number) => near.reduce((low, road) =>
    !road.air && within(road, (gx + i) * CELL, (gz + k) * CELL, 24) ? Math.min(low, road.y - .65) : low, Infinity);
  return (corner(0, 0) * (1 - u) + corner(1, 0) * u) * (1 - v) + (corner(0, 1) * (1 - u) + corner(1, 1) * u) * v;
}

/** Append broken sandstone on the sand verge to the existing opaque shoulder mesh. */
export function duneVergeRubble(edge: string, from: number, to: number, length: number, width: number,
  sample: (edge: string, station: number) => Frame, positions: number[], indices: number[]): number[] | undefined {
  const verge = VERGES[edge];
  if (!verge) return;
  const base = positions.length / 3, colors: number[] = [], tint = new Color();
  const near = duneRoadsAround(sample(edge, (from + to) / 2).point, (to - from) / 2 + 80);
  for (let slot = Math.ceil(from / verge.every); slot * verge.every < to; slot++) {
    const at = slot * verge.every;
    // Wind keeps some of the verge swept clean, so the falls never read as an even row.
    if (at < verge.from || at > length - 40 || rand(slot * 3) < .22) continue;
    const side = rand(slot * 7 + 1) < verge.left ? -1 : 1;
    for (const [part, [out, size]] of FALL.entries()) {
      const seed = slot * 31 + part * 5, scale = size * (.72 + .56 * rand(seed));
      const frame = sample(edge, at + (rand(seed + 1) - .5) * (4 + 9 * rand(seed + 2)));
      const lateral = side * (width / 2 + out + 1.8 * (rand(seed + 3) - .5));
      const x = frame.point[0] + frame.right[0] * lateral, z = frame.point[2] + frame.right[2] * lateral;
      // Hairpin legs, forks and flight pads all keep their own shoulder free.
      const ground = sandHeight(near, x, z);
      if (!Number.isFinite(ground) || near.some(road => within(road, x, z, SHOULDER + scale * 1.25))) continue;
      const yaw = rand(seed + 4) * Math.PI, cos = Math.cos(yaw), sin = Math.sin(yaw);
      const lean = (rand(seed + 2) - .5) * .7, high = scale * (.46 + .3 * rand(seed + 1)), deep = scale * (.6 + .3 * rand(seed + 3));
      const y = ground + high * .22;
      const tone = verge.tones[(slot + part) % verge.tones.length]!;
      for (const [f, face] of SHELL.entries()) {
        // Each face keeps its own vertices, so the shared smooth material still shows broken facets.
        tint.setHex(tone).multiplyScalar(.86 + .26 * rand(seed + f * 3));
        for (const [vx, vy, vz] of face) {
          const px = vx * scale * (1 + .14 * Math.sin(vy * 5 + part)), pz = vz * deep;
          positions.push(x + px * cos - pz * sin, y + vy * high + px * lean * .3, z + px * sin + pz * cos);
          colors.push(tint.r, tint.g, tint.b);
          indices.push(positions.length / 3 - 1);
        }
      }
    }
  }
  if (!colors.length) return;
  return duneShoulderSand(base).concat(colors);
}
