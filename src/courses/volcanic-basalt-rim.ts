import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';

const STEP = 10, JOINTS = 6;
const slopeColor = new THREE.Color('#1b1b20');
const lithology = ['#242127', '#30272b', '#4b312e', '#24232b', '#302c33'].map(hex => new THREE.Color(hex));

const lavaSideRidge = (edge: string) => edge === 'ground-3' || edge === 'ground-4' || edge === 'ground-5' || edge === 'ground-6';
export function hasVolcanicBasaltRim(edge: string, side = 0): boolean {
  return edge === 'ground-0' || edge === 'ground-1' || (side < 0 && lavaSideRidge(edge));
}

/** Compact indexed basalt prisms sit in the original slope batch. Feet follow
 * the exact shoulder cross-section and sit below it, leaving no floating rock. */
export function dressVolcanicBasaltRim(
  slope: THREE.BufferGeometry, edge: string, from: number, to: number, side: number, half: number,
): THREE.BufferGeometry {
  const positions = Array.from(slope.getAttribute('position').array);
  const indices = Array.from(slope.index!.array);
  const colors: number[] = [];
  for (let i = 0; i < positions.length; i += 3) colors.push(slopeColor.r, slopeColor.g, slopeColor.b);
  const ridge = lavaSideRidge(edge), step = ridge ? 32 : STEP;
  for (let row = 0; row < (ridge ? 1 : 2); row++) {
    // Stations are edge-relative, not relative to streaming chunks. The phase
    // alternates on the far bank to make formations less repetitive.
    const phase = ridge ? 13 : 2.5 + row * 5 + (side > 0 ? 1 : 0);
    for (let ordinal = Math.ceil((from - phase) / step); ordinal * step + phase < to; ordinal++) {
      const s = ordinal * step + phase;
      const group = Math.floor((s + row * 8) / 37);
      if ((group + row * 3 + (side > 0 ? 2 : 0)) % 7 >= 5) continue;
      const seed = ordinal * 31 + row * 17 + (side > 0 ? 43 : 0);
      const lateral = (ridge ? 24 : 13) + row * 10 + (seed % 11) * (ridge ? .58 : .42);
      const foot = -1 - (lateral - 2) * 18 / 48 - 3.5;
      // An asymmetric outer ridge frames the opening while the original footing
      // and road-side row remain unchanged. Blend the crest into the old banks.
      const entrance = edge === 'ground-0' && side < 0 && row === 1
        ? THREE.MathUtils.smoothstep(111 - Math.abs(s - 1264), 0, 111) : 0;
      const height = (ridge ? 16 : 8) + row * 3 + (seed % 13) * (ridge ? 1.45 : 1.05) +
        (group % 3 === 1 ? 3 : 0) + entrance * (17 + seed % 5);
      const radius = (ridge ? 4.9 : 3.1) + (seed % 9) * (ridge ? .39 : .21);
      const f = sampleVolcanicRoute(edge, s);
      const start = positions.length / 3;
      const angle = (seed % 31) * .13;
      const color = lithology[seed % lithology.length];
      for (let ring = 0; ring < 3; ring++) for (let j = 0; j < JOINTS; j++) {
        const theta = angle + j * Math.PI / 3;
        const r = radius * (ring === 0 ? 1.08 : ring === 1 ? (ridge ? .83 : 1) : (ridge ? .48 : .76 - .15 * entrance));
        const lean = ridge ? (2.5 + (seed % 9) * .39) * ring / 2 : ring * (.37 + 1.35 * entrance);
        const across = side * (half + lateral + Math.cos(theta) * r + lean);
        const along = Math.sin(theta) * r + (ridge ? ((seed % 9) - 4) * ring * .48 : 0);
        const up = foot + (ring === 0 ? 0 : height * (ring === 1 ? (ridge ? .65 : .79) : 1) +
          Math.sin(j * 2.4 + seed) * (ridge ? 1.3 : .55 + 1.25 * entrance));
        positions.push(...f.point.map((v,k) => v + f.forward[k]*along + f.right[k]*across + f.up[k]*up));
        const shade = (ring === 0 ? .67 : ring === 1 ? .94 : 1.19) + Math.sin(theta * 2 + seed) * .09;
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
      const face = (a: number, b: number, c: number) => {
        if (side > 0) indices.push(start + a, start + b, start + c);
        else indices.push(start + c, start + b, start + a);
      };
      for (let j = 0; j < JOINTS; j++) {
        const next = (j + 1) % JOINTS;
        for (const k of [0, JOINTS]) {
          face(k+j, k+next, k+j+JOINTS);
          face(k+next, k+next+JOINTS, k+j+JOINTS);
        }
      }
      for (let j = 1; j < JOINTS - 1; j++) face(12, 12+j, 12+j+1);
    }
  }
  slope.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  slope.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  slope.setIndex(indices);
  slope.deleteAttribute('normal');
  slope.computeVertexNormals();
  return slope;
}

/** Bare road edges as [side, first, last] in edge metres. Left out: every stretch that looks down on lava,
 * the branch mouths and landings, the gallery and the finish. */
const STONES: Readonly<Record<string, readonly (readonly [number, number, number])[]>> = {
  'ground-2': [[-1, 64, 945], [1, 430, 945]], 'ground-3': [[1, 40, 1400]], 'ground-4': [[1, 1380, 1580]],
  'ground-5': [[1, 20, 1330]], 'ground-7': [[1, 200, 820]], 'ground-8': [[1, 60, 620], [1, 1000, 1330]],
  'ground-9': [[1, 880, 1230]],
};
/** Low broken basalt beside those edges, packed into the opaque foundation draw. Every stone stays 3 m outside
 * the road and under 2.5 m. */
export function addVolcanicApproachStones(bed: THREE.BufferGeometry, edge: string, from: number, to: number, half: number): void {
  const banks = STONES[edge], shift = Number(edge.slice(-1)) - 2;
  if (!banks) return;
  const positions = Array.from(bed.getAttribute('position').array), uvs = Array.from(bed.getAttribute('uv').array);
  const indices = Array.from(bed.index!.array);
  for (const [side, first, last] of banks) for (let s = first, group = shift; s < last; group++) {
    for (let n = 0; n < 2 + (group * 5 + (side > 0 ? 1 : 0)) % 3; n++) {
      const seed = group * 23 + n * 7 + (side > 0 ? 11 : 0), length = 3.4 + seed % 5 * .8, centre = s + length / 2;
      s += length + .25;
      if (centre < from || centre >= to) continue;
      const f = sampleVolcanicRoute(edge, centre), start = positions.length / 3;
      const lateral = half + 5.9 + (seed % 7 - 3) * .17, width = 1.2 + seed % 4 * .13;
      const height = .75 + seed % 6 * .27, turn = (seed % 9 - 4) * .015;
      for (const crown of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const across = side * (lateral + b * width * (crown ? .66 : 1)) + a * length * turn;
        const along = a * length * (crown ? .43 : .5), up = crown ? height + a * (seed % 5 - 2) * .1 - b * .12 : -2.6;
        positions.push(...f.point.map((v, k) => v + f.forward[k] * along + f.right[k] * across + f.up[k] * up));
        uvs.push(0, 0);
      }
      for (const [i, j, k, l] of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
        const quad = side > 0 ? [i, k, j, i, l, k] : [i, j, k, i, k, l];
        for (const corner of quad) indices.push(start + corner);
      }
    }
    s += 9 + group % 4 * 3;
  }
  bed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bed.setIndex(indices);
  bed.computeVertexNormals();
}
