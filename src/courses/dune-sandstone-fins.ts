import * as THREE from 'three';
import { applyCanyonRockPatina, canyonRockDetail } from '../canyon-rock-patina.ts';
import type { VfxQuality } from '../vfx-settings.ts';

type Point = readonly [number,number,number];
type Frame = { point: Point; right: Point; forward: Point };
type Fin = readonly [at: number,lateral: number,height: number,cross: number,span: number,lean: number];
const FINS: Readonly<Record<string, readonly Fin[]>> = {
  'rock-gate-descent': [
    [.09,-55,37,7,18,6],[.15,-44,28,5,14,4],[.25,49,41,7,16,-1],
    [.34,43,27,5,11,2],[.43,-50,39,6,22,6],[.51,56,42,8,16,4],
    [.58,46,28,6,15,-3],[.67,-42,33,5.4,16,3],[.75,50,43,7,21,5],
    [.84,-57,40,10,24,5],[.92,-43,28,5,11,4],
  ],
  'canyon-approach': [
    [.10,52,35,6.5,19,2],[.19,41,24,5,13,4],[.31,-52,39,7,19,-2],
    [.42,-43,29,5,15,2],[.59,41,33,7,16,6],[.68,52,42,7,24,3],
    [.79,-55,37,8,22,-3],[.91,-45,28,6,17,6],
  ],
};
const OUTLINE=[[-.66,-.62],[.25,-.84],[.8,-.08],[.55,.79],[-.37,.72]] as const;
const BANDS = [
  [0,1,'#975d40'],[.21,.96,'#a56e4f'],[.254,.83,'#75432f'],
  [.34,.82,'#bd865d'],[.53,.65,'#a06749'],[.57,.68,'#885034'],
  [.77,.48,'#bc7f57'],[1,.12,'#d2986a'],
] as const;
const LEE_PATINA = new THREE.Color('#8b5240');
const EXPOSED_GRAIN = new THREE.Color('#d8a277');

/** Fin bases sink below the existing sand. All geometry is born in the owning
 * streamed chunk and batched together, with no texture, light, or update hook. */
export function addDuneSandstoneFins(group:THREE.Group,id:string,start:number,end:number,length:number,
  sample:(edgeId:string,station:number)=>Frame) {
  const plan=FINS[id];
  if(!plan)return;
  const position:number[]=[],colors:number[]=[],indices:number[]=[];
  const tone=new THREE.Color();
  for(const [fraction,lateral,height,cross,span,lean] of plan){
    const station=length*fraction;
    if(station<start || station>=end)continue;
    const f=sample(id,station),first=position.length/3;
    const heading=.18*Math.sin(station*.08)+.18;
    const cos=Math.cos(heading),sin=Math.sin(heading);
    for(const [t,scale,tint] of BANDS){
      for(const [i,[u,v]] of OUTLINE.entries()){
        // Tilt the erosion face gently, varying the slab depth without a disjoint
        // rock or a second material for the exposed mineral bands.
        const offsetX=lateral+t*(.8+.85*t)*lean+scale*(u*cos*cross-v*sin*span);
        const offsetZ=t*3+scale*(u*sin*cross+v*cos*span);
        const y=-7+t*(height+7)+Math.sin(i*1.7+fraction*4)*t*1.7;
        position.push(f.point[0]+f.right[0]*offsetX+f.forward[0]*offsetZ,f.point[1]+y,
          f.point[2]+f.right[2]*offsetX+f.forward[2]*offsetZ);
        // The crosswind advances along the frame's right axis. Fine sand
        // polishes the upstream ribs; protected faces retain iron-rich patina.
        const wind = (u*cos-v*sin)*.65+.5;
        const deposit = THREE.MathUtils.smoothstep(wind,.28,.84)*Math.sin(Math.PI*t);
        const flecks = .78+.22*Math.sin(station*.053+i*1.7+t*7);
        tone.set(tint).lerp(LEE_PATINA,deposit*flecks*.65)
          .lerp(EXPOSED_GRAIN,(1-THREE.MathUtils.smoothstep(wind,.20,.62))*.21*Math.sin(Math.PI*t))
          .multiplyScalar(.9+.21*(.5+.5*Math.sin(i*2+fraction*7)));
        colors.push(tone.r,tone.g,tone.b);
      }
    }
    for(let n=0;n<BANDS.length-1;n++)for(let i=0;i<OUTLINE.length;i++){
      const a=first+n*OUTLINE.length+i,b=first+n*OUTLINE.length+(i+1)%OUTLINE.length;
      indices.push(a,b,a+OUTLINE.length,b,b+OUTLINE.length,a+OUTLINE.length);
    }
    const top=first+(BANDS.length-1)*OUTLINE.length;
    for(let i=1;i<OUTLINE.length-1;i++)indices.push(top,top+i,top+i+1);
  }
  if(!indices.length)return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:1,flatShading:true,
  }));
  const fractures={value:0};
  applyCanyonRockPatina(mesh.material,fractures);
  mesh.name='Dune layered wind-eroded sandstone fins';
  mesh.receiveShadow=true;
  group.add(mesh);
  return (quality:VfxQuality)=>{fractures.value=.84*canyonRockDetail(quality);};
}
