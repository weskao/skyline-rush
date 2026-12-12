import type { MeshStandardMaterial } from 'three';

/** The Arcade and Shop panes already have unique material keys in the scenery kit. */
export function setTaipeiWindowLight(material: MeshStandardMaterial, key: string): void {
  if(key==='#557477'){
    material.color.set('#4e4436');
    material.emissive.set('#ffca7c');
    material.emissiveIntensity=.32;
  }else if(key==='#6d8c91'){
    material.color.set('#655138');
    material.emissive.set('#ffb668');
    material.emissiveIntensity=.27;
  }
}
