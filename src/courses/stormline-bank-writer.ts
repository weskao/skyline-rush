import * as THREE from 'three';
import type { RoadSampler } from './stormline-scenery.ts';

/** Appends vertex-coloured faces, placed in the road's own frame, to an indexed kerb-wall geometry. */
export function stormlineBankWriter(g:THREE.BufferGeometry,id:string,width:number,sample:RoadSampler){
  const positions=[...g.getAttribute('position').array], normals=[...g.getAttribute('normal').array];
  const colors=[...g.getAttribute('color').array], index=[...g.getIndex()!.array];
  const at=(s:number,side:number,extra:number,y:number)=>{
    const {point,right,up}=sample(id,s), x=side*(width/2+extra);
    return new THREE.Vector3(...point).addScaledVector(new THREE.Vector3(...right),x)
      .addScaledVector(new THREE.Vector3(...up),y);
  };
  const quad=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3,side:number,
    low:THREE.Color,high=low)=>{
    const n=positions.length/3;
    const normal=d.clone().sub(a).cross(b.clone().sub(a)).normalize().multiplyScalar(side);
    for(const [i,p] of [a,b,c,d].entries()){
      positions.push(p.x,p.y,p.z); normals.push(normal.x,normal.y,normal.z);
      const tint=i<2?low:high; colors.push(tint.r,tint.g,tint.b);
    }
    index.push(...(side>0?[n,n+2,n+1,n,n+3,n+2]:[n,n+1,n+2,n,n+2,n+3]));
  };
  const finish=()=>{
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(index);
    return g;
  };
  return {at,quad,finish};
}
