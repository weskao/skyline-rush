import { BufferAttribute, type BufferGeometry, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bake the existing opaque signal parts once. No silhouette, materials'
 * lighting terms, or obstacle geometry change; only the static colors merge. */
export function bakeTaipeiTrafficLight(root:Group):BufferGeometry {
  const parts=root.children.map(node=>{
    const mesh=node as Mesh<BufferGeometry,MeshStandardMaterial>;
    mesh.updateMatrix();
    const part=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    part.deleteAttribute('uv'); part.clearGroups();
    const count=part.getAttribute('position').count, tint=new Float32Array(count*3);
    for(let i=0;i<count;i++)mesh.material.color.toArray(tint,i*3);
    part.setAttribute('color',new BufferAttribute(tint,3));
    return part;
  });
  try{
    const combined=mergeGeometries(parts);
    if(!combined)throw Error('Opaque Taipei signal parts must share the same vertex fields');
    return combined;
  }finally{
    for(const part of parts)part.dispose();
  }
}
