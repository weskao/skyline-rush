import * as THREE from 'three';
import type { VfxQuality } from '../vfx-settings.ts';
import { getSkyfallEdgeLength, sampleSkyfallRoad, SKYFALL_GROUND_PATH, type SkyfallFrame } from './skyfall-archipelago.ts';

export function addSkyfallCloudOcean(group: THREE.Group, quality: VfxQuality,
  framePoint: (frame: SkyfallFrame, lateral: number, height: number) => THREE.Vector3): THREE.InstancedMesh {
  const count=quality==='low'?28:quality==='medium'?64:96;
  const geometry = new THREE.SphereGeometry(1,8,6);
  const layered = quality !== 'low';
  if (layered) {
    // Baked crown and base gradients share the existing instanced puffs and blend.
    const positions = geometry.getAttribute('position');
    const colors = new Float32Array(positions.count * 4);
    for (let i=0;i<positions.count;i++) {
      const light = THREE.MathUtils.smoothstep(positions.getY(i),-.65,.88);
      const scallop = .97 + .03*Math.sin(positions.getX(i)*7 + positions.getZ(i)*4);
      colors.set([.51+.47*light,.67+.33*light,.86+.14*light,(.46+.51*light)*scallop],i*4);
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
  }
  const cloud = new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({
    color:0xf5fbff, transparent:true, opacity:layered?.28:.18, depthWrite:false, vertexColors:layered,
  }),count);
  cloud.name='Skyfall playable cloud ocean';
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const f=sampleSkyfallRoad(SKYFALL_GROUND_PATH[i%SKYFALL_GROUND_PATH.length],
      getSkyfallEdgeLength(SKYFALL_GROUND_PATH[i%SKYFALL_GROUND_PATH.length]) * ((i*47%101)/101));
    dummy.position.copy(framePoint(f, 500*Math.sin(i*21.5),-130-(i%6)*18));
    dummy.scale.set(125+(i%5)*31,29+(i%4)*10,100+(i%8)*17);
    dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix);
  }
  cloud.instanceMatrix.needsUpdate=true;
  group.add(cloud);
  return cloud;
}
