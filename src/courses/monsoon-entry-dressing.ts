import { Color } from 'three';
import { carveMonsoonLintel } from './monsoon-entry-engraving.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const stone = new Color('#525f53'), moss = new Color('#586844'), root = new Color('#394630');
const cutStone = new Color('#303e34'), cutLip = new Color('#737b59');
const ENGRAVED_CAPSTONES = new Set([4,8,12,17,24]);
const leaf = new Color('#3e6733'), fresh = new Color('#557b40'), litter = new Color('#756d42');
type Point = [number, number, number];

/** Weathered wall fragments, clustered broad leaves and vines baked into the opaque bank.
 * Locations are keyed by absolute distance so overlapping chunk requests do not move them. */
export function dressMonsoonEntry(from: number, to: number, side: -1 | 1,
  xyz: number[], colors: number[], faces: number[]): void {
  for (let s = Math.max(184, Math.ceil(from / 92) * 92); s < Math.min(2613, to); s += 92) {
    if ((s / 92 % 2 === 0 ? -1 : 1) !== side) continue;
    const { point, right, forward } = sampleMonsoonRoute('ground', s);
    const phase = Math.sin(s * .11);
    const lateral = 23 + phase * 1.3, floor = monsoonTerrainHeight(s, lateral * side);
    const add = ([x, y, z]: Point, c: Color) => {
      const index = xyz.length / 3, across = side * (lateral + x);
      xyz.push(point[0] + right[0] * across + forward[0] * z,
        floor + y + forward[1] * z,
        point[2] + right[2] * across + forward[2] * z);
      colors.push(c.r, c.g, c.b);
      return index;
    };
    const quad = ([a, b, c, d]: Point[], color: Color, accent = color) => {
      const i = add(a, color);
      add(b, color); add(c, accent); add(d, accent);
      faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const block = (x: number, z: number, width: number, depth: number, lo: number, hi: number, engraved = false) => {
      const a = x - width / 2, b = x + width / 2, c = z - depth / 2, d = z + depth / 2;
      const base: Point[] = [[a, lo, c], [b, lo, c], [b, lo, d], [a, lo, d]];
      const top: Point[] = [[a + .14, hi - .13, c + .19], [b - .18, hi + phase * .16, c + .06],
        [b - .28, hi - .05, d - .12], [a + .09, hi - phase * .23, d - .21]];
      for (let j = 0; j < 4; j++) {
        const next = (j + 1) % 4;
        const face=[base[j]!,base[next]!,top[next]!,top[j]!];
        if (engraved && j===3) {
          for (const {points,cut} of carveMonsoonLintel(face)) {
            if (cut==='inset') quad(points,cutStone);
            else if (cut==='bevel') quad(points,cutLip,stone);
            else quad(points,stone,moss);
          }
        } else quad(face,stone,moss);
      }
      quad(top, moss, stone);
      quad(base, stone);
    };
    block(.2, -3.2, 3.2, 3.5, -1.4, 2.65 + .38 * phase);
    block(.4, .7, 3.4, 4.1, -1.5, 2.8 - .22 * phase);
    block(.4 + phase * .13, -.6, 3.1, 5.9, 2.52, 3.33 + .19 * phase, ENGRAVED_CAPSTONES.has(s / 92));
    block(-2.3, 4.7, 2.3, 2.3, -1.8, .95);
    // The dark stems connect to the capstone; two leaflets on each create a descending profile.
    for (const z of [-2.5, -.7, 1.23]) {
      const lean = phase * .26 + z * .06;
      quad([[-.88, 3.3, z - .09], [-.88, 3.3, z + .08],
        [-1.49, 2.4, z + lean + .1], [-1.49, 2.4, z + lean - .09]], root, fresh);
      quad([[-1.49, 2.4, z + lean - .09], [-1.49, 2.4, z + lean + .1],
        [-1.51, 1.2, z + lean * .71 + .08], [-1.51, 1.2, z + lean * .71 - .09]], root, leaf);
      quad([[-1.52, 2.54, z], [-1.63, 2.49, z + .58], [-1.7, 2.24, z + .84], [-1.58, 2.23, z + .26]], leaf, fresh);
      quad([[-1.56, 1.91, z], [-1.65, 1.89, z - .48], [-1.67, 1.55, z - .67], [-1.6, 1.62, z - .17]], leaf, fresh);
    }
    for (const z of [-6.2, 6.1]) for (let i = 0; i < 5; i++) {
      const angle = i * 1.2566 + phase, dx = Math.cos(angle), dz = Math.sin(angle);
      const y = 1.42 + (i % 3) * .25;
      quad([[.2, -.21, z], [.2 + dx - dz * .33, y * .78, z + dz + dx * .33],
        [.2 + 1.95 * dx, y, z + 1.95 * dz], [.2 + dx + dz * .3, y * .65, z + dz - dx * .3]], leaf, fresh);
    }
    for (let i = 0; i < 4; i++) {
      const z = i * 1.38 - 2.05, x = -2.6 + Math.sin(phase + i * 5) * .29;
      const y = monsoonTerrainHeight(s, (lateral + x) * side) - floor + .13;
      quad([[x, y, z - .2], [x - .12, y + .03, z], [x + .04, y + .01, z + .28], [x + .18, y - .01, z]], litter);
    }
  }
}
