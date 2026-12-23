import * as THREE from 'three';
import { trackFrame } from './track-paths.ts';

export const TAIPEI_MARKET_BARRIER_WINDOWS=[
  [4990,5120,-1],[5058,5135,1],[5184,5270,1],[5340,5464,-1],[5520,5634,1],
] as const;
const PROFILE=[[13.88,-.07],[14.05,.62],[14.19,1.14],[14.62,1.14],[14.77,.62],[14.92,-.07]] as const;
const PANEL=8;
const PAINT=[new THREE.Color('#b45147'),new THREE.Color('#d6cdc0')];

export function createTaipeiMarketBarrierGeometry(){
  const xyz:number[]=[], colors:number[]=[], indices:number[]=[];
  const segments:{from:number;to:number;side:number;start:number;end:number}[]=[];
  for(const [from,to,side] of TAIPEI_MARKET_BARRIER_WINDOWS){
    const start=xyz.length/3;
    // Whole panels only: a fixed step left a 2 m stub at the free end of a run.
    const panels=Math.round((to-from)/PANEL), step=(to-from)/panels;
    for(let k=0;k<panels;k++){
      const at=from+k*step, begin=xyz.length/3, tint=PAINT[k%2]!;
      for(const s of [at+.09,at+step-.09]){
        const f=trackFrame('taipei',s,true);
        for(const [i,[x,y]] of PROFILE.entries()){
          const lateral=x*side;
          xyz.push(f.point.x+f.right[0]*lateral+f.up[0]*y,f.point.y+f.right[1]*lateral+f.up[1]*y,
            f.point.z+f.right[2]*lateral+f.up[2]*y);
          const shade=[.65,.92,1.04,1.04,.88,.62][i]!;
          colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
        }
      }
      const n=PROFILE.length;
      for(let i=0;i<n-1;i++){
        const a=begin+i,b=a+n;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
      for(const base of [begin,begin+n])
        for(let i=1;i<n-1;i++)indices.push(base,base+i,base+i+1);
    }
    segments.push({from,to,side,start,end:xyz.length/3});
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return {geometry,segments};
}

export function createTaipeiMarketBarriers(parent:THREE.Group){
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  const dispose=()=>{
    if(!mesh)return;
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;
  };
  return{
    update(track:string,distance:number,endless:boolean){
      if(track!=='taipei'||endless){dispose();return;}
      const visible=distance>4620&&distance<5810;
      if(!mesh&&visible){
        mesh=new THREE.Mesh(createTaipeiMarketBarrierGeometry().geometry,
          new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide}));
        mesh.name='Taipei festival barriers';
        parent.add(mesh);
      }
      if(mesh)mesh.visible=visible;
    },dispose,
  };
}
