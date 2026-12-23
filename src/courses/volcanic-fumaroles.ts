import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';
import { appendVolcanicRock } from './volcanic-lava-hillside.ts';

export const FUMAROLE_OFFSET = 7, FUMAROLE_TOP = 1.5;
const SIDES = 7;
/** [from, to] in edge metres; the plain chunk on each side of the gallery keeps its heat card. */
const RUNS: Readonly<Record<string, readonly [number, number]>> = { 'ground-2': [240, 720], 'ground-3': [240, 1200] };

/** Stations of the two vents of a road chunk outside the gallery, or none. */
export function volcanicFumaroles(edge: string, from: number): number[] {
  const run = RUNS[edge];
  if (!run || from < run[0] || from >= run[1]) return [];
  const shift = Math.sin(from * .37) * 18;
  return [from + 58 + shift, from + 176 - shift];
}

/** A broken rock mouth under each plume, in the opaque foundation draw. */
export function addVolcanicFumaroles(bed: THREE.BufferGeometry, edge: string, from: number, half: number): void {
  const points: THREE.Vector3[] = [], faces: number[] = [];
  for (const s of volcanicFumaroles(edge, from)) {
    const { point, right, forward, up } = sampleVolcanicRoute(edge, s), first = points.length;
    for (let i = 0; i < SIDES; i++) {
      const turn = i / SIDES * Math.PI * 2, rough = Math.sin(i * 2.4 + s) * .5 + .5;
      // Foot in the bank, shoulder, rim, and the dark throat inside it.
      for (const [reach, height] of [[2.7 + rough * .5, -2.6], [1.9 + rough * .5, .1 + rough * .5], [1.15 + rough * .3, 1.2 + rough * .9], [.6, -1]] as const) {
        const across = -(half + FUMAROLE_OFFSET) + Math.cos(turn) * reach, along = Math.sin(turn) * reach;
        points.push(new THREE.Vector3(...point.map((v, n) => v + right[n]! * across + forward[n]! * along + up[n]! * height) as [number, number, number]));
      }
      const a = first + i * 4, b = first + (i + 1) % SIDES * 4;
      for (let j = 0; j < 3; j++) faces.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1);
    }
  }
  if (points.length) appendVolcanicRock(bed, points, faces);
}
