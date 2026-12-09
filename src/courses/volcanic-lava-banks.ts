import * as THREE from 'three';
import { sampleVolcanicRoute, volcanicEdgeLength } from './volcanic-crown.ts';

const STEP = 12;
const BASE = new THREE.Color('#1b1b20');
const STONE = new THREE.Color('#30282c');
const CINDER = new THREE.Color('#57352f');
export const hasVolcanicLavaBanks = (edge: string) =>
  edge === 'ground-4' || edge === 'ground-5' || edge === 'ground-6';

/** Dark inner cap and hot fractured outer edge, folded into the right shoulder.
 * Cross sections are fixed in route metres, so neighbouring chunks share a seam. */
export function dressVolcanicLavaBanks(shoulder: THREE.BufferGeometry,
  edge: string, from: number, to: number, half: number): THREE.BufferGeometry {
  const before = shoulder.getAttribute('position');
  const start = before.count, positions = Array.from(before.array), indices = Array.from(shoulder.index!.array);
  const colors: number[] = [];
  for (let i = 0; i < start; i++) colors.push(BASE.r, BASE.g, BASE.b);
  const rows = [from], length = volcanicEdgeLength(edge);
  for (let at = (Math.floor(from / STEP) + 1) * STEP; at < to; at += STEP) rows.push(at);
  rows.push(to);
  const tone = new THREE.Color();
  for (const [i, s] of rows.entries()) {
    const f = sampleVolcanicRoute(edge, s);
    const wave = Math.sin(s * .079) + .47 * Math.sin(s * .173 + 1.4);
    const wider = 1.35 * Math.sin(s * .046 + 2.4);
    const taper = THREE.MathUtils.smoothstep(Math.min(s, length - s), 0, 44);
    const section = [
      [26, -11.5, 0], [31 + wider * .5, -11.65 + taper * (3.5 + wave), .07],
      [35 + wider, -17.2 + taper * (4.9 + wave * .55), .38], [39 + wider * .6, -19.9, .74],
      [54 + wider * .4, -20.15, .70], [59 + wider, -17.7 + taper * (3.9 + wave), .45],
      [64 + wider * .7, -16.8 + taper * (6.1 + wave * 1.2), .12], [71 + wider, -22.6, 0],
    ];
    for (const [across, y, heat] of section) {
      positions.push(...f.point.map((v, component) => v + f.right[component] * (half + across) + f.up[component] * y));
      tone.copy(STONE).lerp(CINDER, heat).multiplyScalar(.88 + .15 * Math.sin(s * .117 + across));
      colors.push(tone.r, tone.g, tone.b);
    }
    if (i === 0) continue;
    const row = start + (i - 1) * 8;
    for (const offset of [0, 4]) for (let j = 0; j < 3; j++) {
      const a = row + offset + j, b = a + 1;
      indices.push(a, b, a + 8, b, b + 8, a + 8);
    }
  }
  shoulder.userData.lavaBankStart = start;
  shoulder.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shoulder.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shoulder.setIndex(indices);
  shoulder.deleteAttribute('normal');
  shoulder.computeVertexNormals();
  return shoulder;
}
