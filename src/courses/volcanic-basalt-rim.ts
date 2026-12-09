import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';

const STEP = 10, JOINTS = 6;
const slopeColor = new THREE.Color('#1b1b20');
const lithology = ['#242127', '#30272b', '#4b312e', '#24232b', '#302c33'].map(hex => new THREE.Color(hex));

export function hasVolcanicBasaltRim(edge: string): boolean {
  return edge === 'ground-0' || edge === 'ground-1';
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
  for (let row = 0; row < 2; row++) {
    // Stations are edge-relative, not relative to streaming chunks. The phase
    // alternates on the far bank to make formations less repetitive.
    const phase = 2.5 + row * 5 + (side > 0 ? 1 : 0);
    for (let ordinal = Math.ceil((from - phase) / STEP); ordinal * STEP + phase < to; ordinal++) {
      const s = ordinal * STEP + phase;
      const group = Math.floor((s + row * 8) / 37);
      if ((group + row * 3 + (side > 0 ? 2 : 0)) % 7 >= 5) continue;
      const seed = ordinal * 31 + row * 17 + (side > 0 ? 43 : 0);
      const lateral = 13 + row * 10 + (seed % 11) * .42;
      const foot = -1 - (lateral - 2) * 18 / 48 - 3.5;
      const height = 8 + row * 3 + (seed % 13) * 1.05 + (group % 3 === 1 ? 3 : 0);
      const radius = 3.1 + (seed % 9) * .21;
      const f = sampleVolcanicRoute(edge, s);
      const start = positions.length / 3;
      const angle = (seed % 31) * .13;
      const color = lithology[seed % lithology.length];
      for (let ring = 0; ring < 3; ring++) for (let j = 0; j < JOINTS; j++) {
        const theta = angle + j * Math.PI / 3;
        const r = radius * (ring === 0 ? 1.08 : ring === 1 ? 1 : .76);
        const across = side * (half + lateral + Math.cos(theta) * r + ring * .37);
        const along = Math.sin(theta) * r;
        const up = foot + (ring === 0 ? 0 : height * (ring === 1 ? .79 : 1) +
          Math.sin(j * 2.4 + seed) * .55);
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
