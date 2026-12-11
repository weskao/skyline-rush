import { BufferAttribute, type BufferGeometry, type Group, type Material, Mesh, type MeshStandardMaterial } from 'three';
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


/** One static signal mesh per scenery kit; streamed instances retain only
 * their poses and the kit controls disposal of the shared buffer. */
export function createTaipeiTrafficLightCache(signalMaterial:()=>Material) {
  let geometry: BufferGeometry | undefined;
  return {
    append(group:Group, buildParts:(group:Group)=>void): void {
      if(!geometry){
        buildParts(group);
        geometry=bakeTaipeiTrafficLight(group);
        group.clear();
      }
      const signal=new Mesh(geometry,signalMaterial());
      signal.name='Taipei baked traffic light';
      group.add(signal);
    },
    dispose(): void {
      geometry?.dispose();
      geometry=undefined;
    },
  };
}
