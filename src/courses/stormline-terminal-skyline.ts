import { BoxGeometry, Color, InstancedBufferAttribute, InstancedMesh, Object3D, Vector3, type MeshStandardMaterial } from 'three';
import type { CourseRoadFrame } from './stormline-scenery.ts';

const bays=[45,95,136,188,231,289,348,420] as const;
const hash=(i:number)=>{const n=Math.sin(i*127.1+11.3)*43758.5453;return n-Math.floor(n);};

/** Keep the downtown silhouette after FINISH while the dense prior chunks stay culled. */
export function createStormlineTerminalSkyline(end:CourseRoadFrame,width:number,material:MeshStandardMaterial,tint?:Color) {
  const geo=new BoxGeometry(1,1,1), facades=new Float32Array(bays.length*3);
  geo.setAttribute('atlasStormFacade',new InstancedBufferAttribute(facades,3));
  const towers=new InstancedMesh(geo,material,bays.length);
  towers.name='stormline:terminal-skyline';
  const right=new Vector3(end.right[0],0,end.right[2]).normalize(), forward=new Vector3(right.z,0,-right.x);
  const finish=new Vector3(...end.point), pose=new Object3D(), color=new Color(), pos=new Vector3();
  for(const [i,s] of bays.entries()){
    const n=i+179, side=i%2 ? -1 : 1, h=32+42*hash(n+13), w=16+18*hash(n+3), d=18+13*hash(n+9);
    pos.copy(finish).addScaledVector(forward,s).addScaledVector(right,side*(width*.5+47+23*hash(n)));
    pose.position.set(pos.x,h*.5-.25,pos.z);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    towers.setMatrixAt(i,pose.matrix);
    color.setHex(i%3 ? 0x192642 : 0x304477);
    towers.setColorAt(i,tint?color.multiply(tint):color);
    facades.set([Math.max(4,Math.round(w/3.6)),Math.max(6,Math.round(h/4.3)),.03+.94*hash(n+17)],i*3);
  }
  towers.instanceMatrix.needsUpdate=true;
  towers.computeBoundingSphere();
  return towers;
}
