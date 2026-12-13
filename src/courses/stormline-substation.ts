import * as THREE from 'three';
import type { RoadSampler } from './stormline-scenery.ts';

const CITY_FLOOR = -.25; // same vertical datum as the measured race scene's ground mesh
const FIRST = 132, SPACING = 270, HALF_YARD = 46;
const STEEL = 0x6b828f, EDGE = 0x9caab6, FOOT = 0x606878, DARK = 0x253846, AMBER = 0xf5af50;
const WET_FIN = 0x8ba1b2, SHADED_FIN = 0x4c6374;
const CABLE = 0x394653, PORCELAIN = 0xb6c6c0, BRONZE = 0xbea66f;
type Point = readonly [x: number, y: number, z: number];
type Part = { matrix: THREE.Matrix4; color: number };

/** Anchor whole yard cells using edge metres, never relative to chunk size or tier spacing. */
export function stormlineSubstationAnchors(edgeId: string, limit: number): number[] {
  if (edgeId !== 'skyline-finish' && edgeId !== 'final-interchange') return [];
  const cells: number[] = [];
  for (let at = edgeId === 'skyline-finish' ? FIRST : 750; at + HALF_YARD < limit; at += SPACING) cells.push(at);
  return cells;
}

export function stormlineSubstationParts(edgeId: string, cells: readonly number[], roadWidth: number,
  sample: RoadSampler): { primary: Part[]; detail: Part[] } {
  const primary: Part[] = [], detail: Part[] = [], up = new THREE.Vector3(0, 1, 0);
  for (const at of cells) {
    const pose = sample(edgeId, at), right = new THREE.Vector3(pose.right[0], 0, pose.right[2]).normalize();
    const back = new THREE.Vector3().crossVectors(right, up);
    const origin = new THREE.Vector3(pose.point[0], CITY_FLOOR -.015, pose.point[2]).addScaledVector(right, -roadWidth / 2 - 37);
    const yaw = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, back));
    const point = ([x,y,z]: Point) => origin.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(back,z);
    const box = (p: Point, size: Point, color: number, optional = false) =>
      (optional ? detail : primary).push({ matrix: new THREE.Matrix4().compose(point(p), yaw, new THREE.Vector3(...size)), color });
    const beam = (a: Point, b: Point, gauge: number, color = STEEL, optional = false) => {
      const start = point(a), end = point(b), span = end.clone().sub(start);
      const rotation = new THREE.Quaternion().setFromUnitVectors(up, span.clone().normalize());
      (optional ? detail : primary).push({ matrix: new THREE.Matrix4().compose(start.lerp(end, .5), rotation,
        new THREE.Vector3(gauge,span.length(),gauge)), color });
    };

    const sagSpan = (a: Point, b: Point, drop: number, count: number, width: number) => {
      const atFraction = (t: number): Point => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - 4 * drop * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
      let start = a;
      for (let i = 1; i <= count; i++) {
        const end = atFraction(i / count);
        beam(start, end, width, CABLE, true);
        start = end;
      }
    };

    // Road-facing perimeter has real openings, never a transparent card. Return fences taper into the yards.
    for (const z of [-24,-16,-8,0,8,16,24]) {
      box([5,.17,z],[.62,.35,.73],FOOT);
      box([5,1.5,z],[.20,3,.20],STEEL);
    }
    for (const y of [.64,2.72]) box([5,y,0],[.19,.12,48],STEEL);
    for (let z = -23, i = 0; z < 24; z += 1.55, i++) box([5,1.65,z],[.115,2.13,.13],EDGE,i % 2 === 1);
    for (const z of [-24,24]) {
      box([-2,1.5,z],[.2,3,.22],STEEL);
      box([-2,.16,z],[.58,.32,.74],FOOT);
      for (const y of [.64,2.72]) box([1.5,y,z],[7,.12,.16],STEEL);
      beam([-2,.65,z],[5,2.6,z],.11,STEEL,true);
    }

    // Reachable from the chase view: broad amber service panels sit against alternating
    // wet steel fins, while their metal end caps remain in the existing detail tier.
    for (const z of [-14,11]) {
      box([-2,.22,z],[5.7,.44,9.6],FOOT);
      box([-2,2.65,z],[4.8,4.45,7.8],DARK);
      for (let k = -3; k <= 3; k++) {
        const shaded = k % 2 === 0;
        box([.6,2.45,z+k*.9],[.52,3.48,.29],shaded ? SHADED_FIN : WET_FIN,shaded);
      }
      box([.76,4.2,z],[.30,.78,3.25],AMBER);
      for (const end of [-1.70,1.70]) box([.75,4.2,z+end],[.35,.90,.18],WET_FIN,true);
      for (const column of [-2.2,2.2]) {
        box([-3,5.8,z+column],[.29,2.4,.29],EDGE);
        for (let i = 0; i < 5; i++) {
          const width = .98-i*.11;
          box([-3,5.1+i*.32,z+column],[width,.16,width],i%2===0?PORCELAIN:EDGE,i >= 3);
        }
        box([-3,6.98,z+column],[.48,.22,.48],BRONZE,true);
      }
    }

    // Tall, tapered lightning arrestor gantry: spaced diagonal braces silhouette against the storm sky.
    for (const z of [-17,17]) {
      box([-9,.22,z],[1.3,.44,1.3],FOOT);
      beam([-9,0,z],[-8.2,35,z*.86],.76);
      beam([-6.8,0,z],[-7.65,35,z*.86],.46);
      for (let row = 0; row < 4; row++) {
        const y = 7 + row * 7, depth = z * (1 - y * .0045);
        beam([-8.65,y-5,depth],[-7.3,y,depth],.24,EDGE,row % 2 === 1);
      }
      beam([-8,34,z*.86],[-8,41,z*.86],.37,EDGE);
      beam([-12.5,34.5,z*.86],[-1.0,34.5,z*.86],.46,EDGE);
      for (const x of [-12.5,-2.4]) beam([x,34.5,z*.86],[x,37,z*.86],.3,EDGE);
    }
    for (const y of [23,30,35]) {
      beam([-8,y,-14.6],[-8,y,14.6],.5);
      beam([-8,y-3,-13.8],[-8,y,13.8],.27,STEEL,true);
    }
    // Cable chords share the opaque yard batch and are omitted with other low-detail yard trim.
    for (const x of [-10.4,-8.5,-6.6]) sagSpan([x,34.5,-14.62],[x,34.5,14.62],4.5,6,.16);
    for (const offset of [-2.2,2.2]) sagSpan([-3,6.85,-14+offset],[-3,6.85,11+offset],1.65,8,.13);
  }
  return { primary, detail };
}

/** Leave the ordinary towers on the opposite side alone; clear only nearby yard-side cells. */
export function stormlineYardReplacesTower(cells: readonly number[], metres: number, side: number): boolean {
  return side < 0 && cells.some(cell => Math.abs(metres - cell) < HALF_YARD);
}
