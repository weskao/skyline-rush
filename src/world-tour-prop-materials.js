import * as THREE from 'three';
import { setTaipeiWindowLight } from './taipei-window-light.ts';

/** Materials cached by visual family, shared by every streamed prop using it. */
export function createWorldTourPropMaterials(){
  const materials=new Map(),coastalBreeze={value:0};
  function material(hex, glow = false, vertexColors = false, doubleSide = false, stableNormals = false) {
    const key=hex+(glow?'-edge':vertexColors?'-vertex-colors':'')+(doubleSide?'-double':'')+(stableNormals?'-geometry-normals':'');
    if (!materials.has(key)){
      const created=glow ? new THREE.MeshBasicMaterial({color:hex,toneMapped:true})
        : new THREE.MeshStandardMaterial({color:hex,roughness:.89,metalness:.035,flatShading:!stableNormals,
          vertexColors,side:doubleSide?THREE.DoubleSide:THREE.FrontSide});
      if(created instanceof THREE.MeshStandardMaterial)setTaipeiWindowLight(created,hex);
      materials.set(key,created);
    }
    return materials.get(key);
  }
  return {materials,material,coastalBreeze,dispose(){for(const mat of materials.values())mat.dispose();materials.clear();}};
}
