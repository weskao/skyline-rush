import type * as THREE from 'three';
import { addVolcanicFumaroles } from './volcanic-fumaroles.ts';
import { addVolcanicGroundSkirt } from './volcanic-ground-skirt.ts';
import { addVolcanicLavaFalls, addVolcanicLavaHillside } from './volcanic-lava-hillside.ts';

/** Rock and lava added to the foundation and river draws. Low draws only the part that was there before. */
export function addVolcanicBankScenery(bed: THREE.BufferGeometry, river: THREE.BufferGeometry,
  edge: string, from: number, to: number, half: number): (detailed: boolean) => void {
  const parts = [bed, river].map(g => {
    g.userData.stock = g.index!.count;
    g.computeBoundingSphere();
    return { g, stock: g.boundingSphere!.clone() };
  });
  addVolcanicGroundSkirt(bed, edge, from, to, half);
  addVolcanicLavaHillside(bed, edge, from, to, half);
  addVolcanicFumaroles(bed, edge, from, half);
  addVolcanicLavaFalls(river, edge, from, to, half);
  // Each tier is culled by what it draws, so Low submits exactly the draws it had.
  const full = parts.map(({ g }) => { g.computeBoundingSphere(); return g.boundingSphere!; });
  return detailed => {
    for (const [i, { g, stock }] of parts.entries()) {
      g.setDrawRange(0, detailed ? Infinity : g.userData.stock);
      g.boundingSphere = detailed ? full[i]! : stock;
    }
  };
}
