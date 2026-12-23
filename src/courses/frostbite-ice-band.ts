import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { routeLength, sampleRoute } from '../course-route-frame.ts';
import { FROSTBITE_CANYON_GRAPH as graph } from './frostbite-canyon.ts';
import { frostbiteFrame } from './frostbite-race.ts';

// One unbroken cut in the bank behind the anchored ledges, [from, to, side]. The side that falls away to the
// lower canyon (right of 4.38-6.05 km) stays open, and so does every stretch with a branch behind the bank.
export const FROSTBITE_ICE_BANDS = [
  [4090, 5108, -1], [5196, 6020, -1], [6060, 6205, 1], [6560, 9840, 1], [6780, 8660, -1], [9360, 9840, -1],
] as const;
const STEP = 16, CLEAR = 45;
// [distance from the centre line, height above the road, ice mask, colour]; the first and last row are buried.
const PROFILE = [
  [56.5, -4, -.16, '#4f93af'], [58.5, 8.6, -1, '#68aeca'], [59.6, 9.4, 0, '#e4f4fb'], [67, 10.2, 0, '#dceef6'],
  [68.5, 19.5, -1, '#74b6d4'], [69.8, 20.4, 0, '#e4f4fb'], [80, 21.6, 0, '#d0e5ef'], [92, -4, 0, '#d0e5ef'],
] as const;
const COLORS = PROFILE.map(row => new Color(row[3]));
const DEEP = new Color('#2b6690');
type Bucket = { position: number[]; colors: number[]; uv: number[]; faces: number[] };

/** The stepped ice wall that joins the separate ledges, split over the opaque terrain tiles it stands on. */
export function buildFrostbiteIceBands(
  tile: number, ground: (x: number, z: number, y: number) => number, ownerOf: (key: string) => string = key => key,
): Map<string, BufferGeometry> {
  const routes = graph.edges.flatMap(({ id }) => {
    const length = routeLength(graph, id), count = Math.ceil(length / 10);
    return Array.from({ length: count + 1 }, (_, i) => sampleRoute(graph, id, length * i / count).point);
  });
  const buckets = new Map<string, Bucket>();
  for (const [from, to, side] of FROSTBITE_ICE_BANDS) {
    const count = Math.ceil((to - from) / STEP);
    const rows = Array.from({ length: count + 1 }, (_, i) => {
      const s = from + (to - from) * i / count, { point, right, forward } = frostbiteFrame(s);
      const ends = Math.min(1, i / 3, (count - i) / 3), long = Math.sin(s * .011 + side) * .11 + Math.sin(s * .029) * .05;
      return PROFILE.map(([offset, level, mask], j) => {
        const upper = j > 3 ? 1 : 0, ice = mask === -1;
        const chip = Math.sin(i * 2.37 + upper * 1.9) * .9 + Math.sin(i * 5.11 + upper) * .6;
        const out = side * (offset + chip), along = j && j < 7 ? Math.sin(i * 1.7 + j * .9) * 1.8 : 0;
        const x = point.x + right[0] * out + forward[0] * along, z = point.z + right[2] * out + forward[2] * along;
        const bed = ground(x, z, point.y), rise = level * (.95 + long + (upper ? .1 : .05) * Math.sin(i * 1.31 + upper * 2));
        const y = level < 0 ? bed + level : bed + (Math.max(.35, point.y + rise - bed) + 1) * ends - 1;
        const color = COLORS[j]!.clone();
        if (ice) color.lerp(DEEP, .14 + .14 * Math.sin(i * 2.12 + j));
        return { x, y, z, color, v: mask * (ice ? ends : 1) };
      });
    });
    // A bend tighter than the wall, or a branch behind it, leaves the bank as it was.
    const open = rows.map(row => row.every(({ x, z }) => routes.every(p => Math.hypot(p[0] - x, p[2] - z) >= CLEAR)));
    for (let i = 1; i <= count; i++) {
      if (!open[i - 1] || !open[i]) continue;
      const a = rows[i - 1]!, b = rows[i]!, mid = a[4]!;
      const key = ownerOf(Math.floor(mid.x / tile) + ',' + Math.floor(mid.z / tile));
      const bucket = buckets.get(key) ?? { position: [], colors: [], uv: [], faces: [] }, first = bucket.position.length / 3;
      buckets.set(key, bucket);
      for (const { x, y, z, color, v } of [...a, ...b]) {
        bucket.position.push(x, y, z); color.toArray(bucket.colors, bucket.colors.length); bucket.uv.push(0, v);
      }
      for (let j = 1; j < PROFILE.length; j++) {
        const p = first + j - 1, q = p + PROFILE.length;
        if (side > 0) bucket.faces.push(p, p + 1, q, q, p + 1, q + 1); else bucket.faces.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
  }
  return new Map([...buckets].map(([key, { position, colors, uv, faces }]) => {
    const band = new BufferGeometry();
    band.setAttribute('position', new Float32BufferAttribute(position, 3));
    band.setAttribute('color', new Float32BufferAttribute(colors, 3));
    band.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    band.setIndex(faces); band.computeVertexNormals();
    return [key, band];
  }));
}
