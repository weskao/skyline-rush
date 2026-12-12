import { Group, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Pack precisely the two opaque, already-world-positioned banks of a route chunk. */
export function packTourTerrainBanks(group: Group, sharedMaterial: () => MeshStandardMaterial): Group {
  const [left, right] = group.children;
  if (!(left instanceof Mesh && right instanceof Mesh) || group.children.length !== 2 ||
      !(left.material instanceof MeshStandardMaterial && right.material instanceof MeshStandardMaterial)) return group;
  const parts = [left.geometry, right.geometry];
  const merged = mergeGeometries(parts);
  if (!merged) return group;
  const color = merged.getAttribute('color');
  if (!color) { merged.dispose(); return group; }
  let at = 0;
  for (const bank of [left,right]) {
    const tint = (bank.material as MeshStandardMaterial).color;
    const end = at + bank.geometry.getAttribute('position').count;
    for (; at < end; at++) color.setXYZ(at, color.getX(at)*tint.r,color.getY(at)*tint.g,color.getZ(at)*tint.b);
  }
  const batch = new Mesh(merged, sharedMaterial());
  batch.name = left.name.replace('left terrain','paired terrain');
  batch.userData.ownGeometry = true;
  batch.castShadow = left.castShadow;
  batch.receiveShadow = left.receiveShadow;
  batch.layers.mask = left.layers.mask;
  batch.frustumCulled = left.frustumCulled;
  group.remove(left,right).add(batch);
  for (const part of parts) part.dispose();
  return group;
}
