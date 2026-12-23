import { Color } from 'three';
import { BEVEL, raisedBar } from './monsoon-entry-relief.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

type Point = [number, number, number];
type Block = { x: number; z: number; foot: number; long: number; high: number; deep: number; yaw: number; tilt: number };
// Open stretches between the standing ruins, portals, retaining walls and trunks.
const FALLEN = [[88, -1], [164, 1], [448, -1], [776, 1], [1096, 1], [1360, -1], [1668, 1], [2096, -1], [2412, 1]] as const;
// One square fret: a worn outer ring round a hooked inner one.
const FRET = [[0, 1, .87, 1], [0, 1, 0, .13], [0, .13, .13, .87], [.87, 1, .13, .87],
  [.28, .72, .61, .74], [.28, .41, .26, .61], [.41, .72, .26, .38]] as const;
const stone = new Color('#4d594d'), lit = new Color('#69745f'), foot = new Color('#2c352d');
const moss = new Color('#5c6f3c'), wornMoss = new Color('#77814f');

/** Great carved lintels that fell off their piers: one end bedded, the other still propped up, with the
 * broken blocks round them. Visual only, outside the shoulder, in the near-detail tail of the opaque bank. */
export function appendMonsoonEntrySlabs(from: number, to: number, side: -1 | 1,
  xyz: number[], rgb: number[], indices: number[], bank: Color) {
  const ranges: { station: number; firstVertex: number; vertices: number; slabVertices: number; firstFace: number; faces: number }[] = [];
  for (const [station, slabSide] of FALLEN) {
    if (slabSide !== side || station < from || station >= to) continue;
    const { point, right, forward } = sampleMonsoonRoute('ground', station);
    const firstVertex = xyz.length / 3, firstFace = indices.length / 3, vary = Math.sin(station * .37);
    // Local axes: x away from the road, y over the road, z along it.
    const quad = (points: readonly Point[], low: Color, high = low, tint = bank) => {
      const n = xyz.length / 3;
      points.forEach(([x, y, z], i) => {
        const c = i < 2 ? low : high;
        xyz.push(point[0] + right[0] * x * side + forward[0] * z, point[1] + y, point[2] + right[2] * x * side + forward[2] * z);
        rgb.push(c.r / tint.r, c.g / tint.g, c.b / tint.b);
      });
      if (side > 0) indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
      else indices.push(n, n + 2, n + 1, n, n + 3, n + 2);
    };
    const ground = (x: number, z: number) => monsoonTerrainHeight(station + z, x * side) - point[1];
    /** `u` runs from the bedded end to the raised one near the road, `v` up, `w` out of the carved face. */
    const block = ({ x, z, foot: base, long, high, deep, yaw, tilt }: Block) => {
      const [cy, sy, ct, st] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
      const at = (u: number, v: number, w: number): Point => {
        const a = (u - .5) * long, b = v * high, along = a * ct - b * st;
        return [x - along * cy - w * sy, base + (a + long / 2) * st + b * ct, z + along * sy - w * cy];
      };
      const h = deep / 2, chip = .045;
      const bottom = [at(0, 0, h), at(1, 0, h), at(1, 0, -h), at(0, 0, -h)];
      const top = [at(chip, .97, h - .12), at(1 - chip, 1, h - .2), at(1 - chip * .5, .94, .15 - h), at(chip, 1, .1 - h)];
      for (let j = 0; j < 4; j++) quad([bottom[j]!, bottom[(j + 1) % 4]!, top[(j + 1) % 4]!, top[j]!], j ? foot : stone, j ? stone : lit);
      quad(top, moss, wornMoss);
      quad([bottom[3]!, bottom[2]!, bottom[1]!, bottom[0]!], foot);
      return at;
    };
    const yaw = .62 + .1 * vary, tilt = .29 + .05 * Math.cos(station), long = 10.6 + .8 * vary, high = 3.5, deep = 2.3;
    const x = 23.4, z = 1, lowX = x + Math.cos(yaw) * long / 2, lowZ = z - Math.sin(yaw) * long / 2;
    const base = ground(lowX, lowZ) - .75;
    const at = block({ x, z, foot: base, long, high, deep, yaw, tilt });
    const slabVertices = xyz.length / 3 - firstVertex;
    // The side faces lean in towards the crest, so the carving follows the same lean.
    const face = (u: number, v: number, raise: number) => at(u, v, deep / 2 - .16 * v + raise);
    const plain = new Color(1, 1, 1); // the raised bars carry the bank-tinted colours of the standing ruins
    for (let fret = 0; fret < 3; fret++) for (const [i, [l, r, lo, hi]] of FRET.entries()) {
      if ((station + fret * 3 + i * 5) % 11 === 0) continue; // broken away
      const u0 = .09 + fret * .29, v0 = .17, across = .235, up = .66;
      for (const bar of raisedBar(face, [u0 + across * l, u0 + across * r, v0 + up * lo, v0 + up * hi], BEVEL / long, BEVEL / high))
        quad(bar.points as Point[], bar.low, bar.high, plain);
    }
    // Its pier under the raised end, a second broken length in front, then kerb blocks and receding stumps.
    const pier = at(.8, 0, 0);
    block({ x: pier[0], z: pier[2], foot: ground(pier[0], pier[2]) - .5, long: 2.1, deep: 2,
      high: pier[1] - ground(pier[0], pier[2]) + .6, yaw: yaw - .2, tilt: 0 });
    for (const [bx, bz, l, hgt, d, turn, lean] of [
      [22, -7.4, 5.2, 2.5, 2.2, .35, -.2], [19.1, -4.6, 1.5, 1.35, 1.2, .2, .1], [18.9, -9.4, 1.3, 1.1, 1.2, -.3, -.07],
      [19.3, 7.6, 1.3, 1.2, 1.2, .5, .06], [20.2, 12.5, 1.5, 2.9, 1.4, .1, 0], [20.4, 19, 1.4, 2.3, 1.4, .2, .03],
    ] as const) block({ x: bx, z: bz, foot: ground(bx, bz) - .5 - Math.max(0, -lean) * -l * .5, long: l, high: hgt, deep: d,
      yaw: turn + vary * .15, tilt: lean });
    ranges.push({ station, firstVertex, vertices: xyz.length / 3 - firstVertex, slabVertices,
      firstFace, faces: indices.length / 3 - firstFace });
  }
  return ranges;
}
