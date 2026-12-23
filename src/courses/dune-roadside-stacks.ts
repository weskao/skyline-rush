import { Color } from 'three';
import { duneRand as rand, duneRoadsAround, withinDuneRoad } from './dune-verge-rubble.ts';

type Vec3 = readonly [number, number, number];
type Frame = { readonly point: Vec3; readonly right: Vec3; readonly forward: Vec3 };
type Bed = readonly [height: number, reach: number, tone: number];
type Shape = { readonly beds: readonly Bed[]; readonly sides: number; readonly flute: number };
type Verge = { readonly from: number; readonly every: number; readonly left: number; readonly pillars: number;
  readonly tones: readonly number[] };
export type DuneStack = { readonly firstFace: number; readonly faces: number };

// Sand-blasted waist, hard cap: soft beds are cut back and the iron-rich beds keep their ledge.
const PILLAR: Shape = { sides: 8, flute: .17, beds: [
  [0, 1.14, 0], [.16, .96, 0], [.31, .72, 1], [.36, .84, 2], [.52, .62, 0], [.57, .74, 2], [.74, .50, 1], [.80, .70, 2], [.93, .60, 2], [1, .34, 3],
] };
// Broken crust: stepped slabs, long beside the road and shallow across it.
const LEDGE: Shape = { sides: 8, flute: .11, beds: [
  [0, 1.12, 0], [.34, 1.02, 2], [.38, .84, 1], [.66, .78, 2], [.70, .56, 1], [.95, .50, 3], [1, .40, 3],
] };
const RED = [0x7c4431, 0x6a3a2c, 0xa7603f, 0xc48a5c], SHALE = [0x76543f, 0x614535, 0x94694c, 0xb08a66];
/** `left` is the share on the left bank and `pillars` the share of tall stacks, as in the concept views. */
const VERGES: Readonly<Record<string, Verge>> = {
  'sunset-start': { from: 430, every: 66, left: .6, pillars: .55, tones: RED },
  'dune-s-bends': { from: 70, every: 58, left: .6, pillars: .62, tones: RED },
  'winding-wadi': { from: 60, every: 58, left: .56, pillars: .5, tones: RED },
  'dune-crest-cut': { from: 90, every: 62, left: .5, pillars: .45, tones: RED },
  'canyon-switchbacks': { from: 70, every: 46, left: .68, pillars: .2, tones: SHALE },
  'stone-ring-corridor': { from: 60, every: 52, left: .6, pillars: .28, tones: SHALE },
};
const ROOT = 1.6, FLAT = 24, KEEP_CLEAR = 8;

/** Append wind-cut stone to the opaque shoulder mesh. Returns its colours and the faces of each formation. */
export function duneRoadsideStacks(edge: string, from: number, to: number, length: number, width: number,
  sample: (edge: string, station: number) => Frame, positions: number[], indices: number[]) {
  const verge = VERGES[edge];
  if (!verge) return;
  const colors: number[] = [], stacks: DuneStack[] = [], tint = new Color(), road = 1009 * Object.keys(VERGES).indexOf(edge);
  const near = duneRoadsAround(sample(edge, (from + to) / 2).point, (to - from) / 2 + 80);
  const add = (shape: Shape, seed: number, at: number, lateral: number, along: number, deep: number, height: number) => {
    const { point, right, forward } = sample(edge, at), reach = Math.max(along, deep) * 1.35;
    const x = point[0] + right[0] * lateral, z = point[2] + right[2] * lateral;
    if (near.some(road => withinDuneRoad(road, x, z, KEEP_CLEAR + reach))) return;
    // The sand is level at the lowest road within 24 m, so a foot below that never shows.
    const ground = near.reduce((low, road) =>
      !road.air && withinDuneRoad(road, x, z, FLAT + reach) ? Math.min(low, road.y - .65) : low, Infinity);
    if (!Number.isFinite(ground)) return;
    const yaw = (rand(seed + 4) - .5) * .9, cos = Math.cos(yaw), sin = Math.sin(yaw), lean = (rand(seed + 5) - .5) * .16;
    // One face is split away through every bed, the beds dip together and each one is worn by its own amount:
    // without that the ledges are level rings and the stone reads as a turned column.
    const split = Math.floor(rand(seed + 21) * shape.sides), dip = rand(seed + 22) * Math.PI * 2, spacing = .72 + .7 * rand(seed + 23);
    const ring = ([level, scale]: Bed, bed: number) => Array.from({ length: shape.sides }, (_, i): Vec3 => {
      const turn = (i + .6 * rand(seed + i * 3)) / shape.sides * Math.PI * 2, t = level ** spacing;
      const corner = (i === split ? .52 : 1 - shape.flute * 2 * rand(seed + i * 5 + 31)) + .16 * (rand(seed + i * 7 + bed * 19) - .5);
      const r = scale * (bed ? .86 + .3 * rand(seed + bed * 13 + 41) : 1) * corner, slip = t * .95;
      const u = (Math.cos(turn) * r + slip * (rand(seed + bed * 17 + 51) - .5)) * deep + t * lean * height;
      const v = (Math.sin(turn) * r + slip * (rand(seed + bed * 23 + 61) - .5)) * along;
      const a = u * cos - v * sin, b = u * sin + v * cos, tilt = Math.min(t, .5) * height * .11 * Math.cos(turn - dip);
      return [x + right[0] * a + forward[0] * b, ground - ROOT + t * (height + ROOT) + tilt, z + right[2] * a + forward[2] * b];
    });
    const firstFace = indices.length / 3, rings = shape.beds.map(ring);
    // Every face keeps its own vertices: the shared smooth material then shows broken facets.
    const face = (tone: number, k: number, ...corners: Vec3[]) => {
      tint.setHex(verge.tones[tone]!).multiplyScalar(.84 + .3 * rand(seed + k * 5));
      for (const corner of corners) {
        positions.push(...corner);
        colors.push(tint.r, tint.g, tint.b);
        indices.push(positions.length / 3 - 1);
      }
    };
    for (let bed = 1; bed < rings.length; bed++) {
      const low = rings[bed - 1]!, high = rings[bed]!, tone = shape.beds[bed]![2];
      for (let i = 0; i < shape.sides; i++) {
        const j = (i + 1) % shape.sides, k = bed * 11 + i;
        face(tone, k, low[i]!, high[i]!, low[j]!);
        face(tone, k, low[j]!, high[i]!, high[j]!);
      }
    }
    const top = rings.at(-1)!;
    for (let i = 1; i < top.length - 1; i++) face(shape.beds.at(-1)![2], i, top[0]!, top[i + 1]!, top[i]!);
    stacks.push({ firstFace, faces: indices.length / 3 - firstFace });
  };
  for (let slot = Math.ceil(from / verge.every); slot * verge.every < to; slot++) {
    const at = slot * verge.every, seed = road + slot * 53 + 7;
    if (at < verge.from || at > length - 50) continue;
    const side = rand(seed) < verge.left ? -1 : 1, edgeLine = width / 2;
    if (rand(seed + 1) < verge.pillars) {
      const height = 11 + 10 * rand(seed + 2), wide = 2.5 + height * .1;
      add(PILLAR, seed, at, side * (edgeLine + 15 + 5 * rand(seed + 3)), wide * 1.2, wide, height);
      // A lower stump in its lee, so a pillar never stands like a post in the sand.
      add(PILLAR, seed + 17, at + 9 + 5 * rand(seed + 6), side * (edgeLine + 13.5 + 7 * rand(seed + 8)), wide * .8, wide * .62, height * .45);
    } else {
      const height = 2.4 + 2 * rand(seed + 2);
      add(LEDGE, seed, at, side * (edgeLine + 17 + 3 * rand(seed + 3)), 4.4 + 2.4 * rand(seed + 9), 2.6 + 1.4 * rand(seed + 6), height);
      add(LEDGE, seed + 17, at + 11 + 3 * rand(seed + 7), side * (edgeLine + 14.5 + 4 * rand(seed + 8)), 3, 2.1, height * .6);
    }
  }
  return stacks.length ? { colors, stacks } : undefined;
}
