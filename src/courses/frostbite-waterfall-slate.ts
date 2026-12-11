import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { frostbiteFrame } from './frostbite-race.ts';

const graphite = new Color('#435361'), blueStone = new Color('#667f8e');
const frost = new Color('#d4eaf4');
const cross = [45, 49, 53, 57, 66, 78, 99] as const;
const profile = [-8, 8, 17, 18, 28, 26, -12] as const;
const stations = [3474, 3504, 3530, 3568, 3612, 3670, 3730, 3790, 3840, 3890, 3930] as const;
const crests = [0, .87, .91, .63, 1, .76, .88, .57, .82, .49, 0] as const;

/** Show the darker bedrock across from the curtain, within its original terrain tile. */
export function buildFrostbiteWaterfallSlate(ground: (x: number, z: number, fallback: number) => number) {
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], faces: number[] = [];
  const stride = cross.length, paint = new Color();
  for (const [i, station] of stations.entries()) {
    const { point, right, forward } = frostbiteFrame(station), crest = crests[i]!;
    for (const [j, offset] of cross.entries()) {
      const notch = Math.sin(i * 2.17 + j * .8), rough = Math.cos(i * 1.77 + j * 1.3);
      const o = offset + (j === 0 || j === stride - 1 ? 0 : notch * 3.6);
      const along = j > 0 && j < stride - 1 ? rough * 4.8 : 0;
      const x = point.x + right[0] * o + forward[0] * along;
      const z = point.z + right[2] * o + forward[2] * along;
      const rise = profile[j]!;
      const y = ground(x, z, point.y) + (rise < 0 ? rise : -8 + (rise + 8 + rough * 3.8) * crest);
      positions.push(x, y, z);
      const rock = j === 1 || j === 2 || j === 4;
      paint.copy(graphite).lerp(blueStone, .37 + .23 * notch).lerp(frost, rock ? .13 + .42 * (1 - crest) : .73);
      paint.toArray(colors, colors.length);
      // Above the original terrain UV band. Only the rock wall receives bedding.
      uv.push(0, 2 + (rock ? .9 : .12) * crest);
      if (i && j) {
        const a = (i - 1) * stride + j - 1, b = a + stride;
        faces.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const bank = new BufferGeometry();
  bank.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bank.setAttribute('color', new Float32BufferAttribute(colors, 3));
  bank.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  bank.setIndex(faces);
  bank.computeVertexNormals();
  return bank;
}
