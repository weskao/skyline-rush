import { Color, Euler, InstancedBufferAttribute, Matrix4, Quaternion, Vector3, type InstancedMesh } from 'three';
import { seededRng } from '../rng.ts';
import type { VfxQuality } from '../vfx-settings.ts';

/** Trees per outcrop, and leaf masses per tree. Medium plants the first trees of the High list. */
export const CRAG_TREES: Readonly<Record<VfxQuality, number>> = { low: 0, medium: 3, high: 4 };
export const LEAF_MASSES = 2;
const LEAVES = ['#4c6a35', '#5f7f3d', '#739247', '#8a9c4e', '#3f5f3c'].map(hex => new Color(hex));
const place = new Matrix4(), turn = new Quaternion(), spin = new Euler(), at = new Vector3(), size = new Vector3(), ink = new Color();

/** One leaf tone per canopy instance, so the shared material shows a mixed wood instead of one flat green. */
export function tintSkyfallLeaves(trees: InstancedMesh, count: number): void {
  const random = seededRng(61, 'skyfall-leaves');
  trees.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3); // also on an empty pool: one program
  for (let i = 0; i < count; i++) trees.setColorAt(i, ink.copy(LEAVES[i % LEAVES.length]).multiplyScalar(.86 + random() * .3));
}

/** Plants one outcrop top from the chunk's existing trunk and canopy pools. */
export function plantSkyfallCrag(trees: InstancedMesh, trunks: InstancedMesh, firstTree: number, firstTrunk: number,
  count: number, top: Vector3, width: number, depth: number, heading: number, seed: string): void {
  const random = seededRng(83, 'skyfall-crag:' + seed), cos = Math.cos(heading), sin = Math.sin(heading);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996 + random() * 1.1, reach = .18 + .44 * random();
    const x = Math.cos(angle) * reach * width, z = Math.sin(angle) * reach * depth;
    const tall = 2.8 + random() * 2.6, broad = .9 + random() * .55;
    at.set(top.x + x * cos + z * sin, top.y + tall * .5 - .3, top.z - x * sin + z * cos);
    turn.setFromEuler(spin.set(0, angle, 0));
    trunks.setMatrixAt(firstTrunk + i, place.compose(at, turn, size.set(1.1, tall, 1.1)));
    for (let k = 0; k < LEAF_MASSES; k++) {
      const side = k ? 1.9 * broad : -.7 * broad, lift = k ? -.9 : .8;
      at.set(top.x + x * cos + z * sin + Math.cos(angle) * side, top.y + tall + lift, top.z - x * sin + z * cos + Math.sin(angle) * side);
      turn.setFromEuler(spin.set(.25 * random(), random() * 6.28, .25 * random()));
      const span = (k ? 2.3 : 3.2) * broad;
      trees.setMatrixAt(firstTree + i * LEAF_MASSES + k, place.compose(at, turn, size.set(span, span * (.62 + .2 * random()), span * .94)));
    }
  }
}
