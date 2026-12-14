import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIRCUIT_RADIUS } from './circuit-track.ts';

const SEA_Y=-.17, TAU=Math.PI*2, STEPS=96, CRUISE=1.95;
const SCENE_PHASE_LEAD=40, ACCESSIBLE_STILL_POSE=72;
export interface HarborBoatPose { x:number; z:number; yaw:number; s:number; outward:number }
const outline=[[0,-6.45],[1.55,-4.5],[1.86,-2.1],[1.80,4.6],[1.35,5.7],[-1.35,5.7],[-1.80,4.6],[-1.86,-2.1],[-1.55,-4.5]] as const;
const hullBands=[[-.86,.65,'#354c52'],[-.04,.96,'#536566'],[.13,1.00,'#8a8270'],[.86,.98,'#456873'],[.98,.97,'#657f82']] as const;

function hull(){
  const p:number[]=[], c:number[]=[], index:number[]=[];
  const tint=new Color(), n=outline.length;
  for(const [band,[y,scale,hex]] of hullBands.entries()){
    tint.set(hex);
    for(const [i,[x,z]] of outline.entries()){
      p.push(x*scale,y+(z<-4.4?(-z-4.4)*.13:0),z);
      c.push(tint.r,tint.g,tint.b);
      if(band){
        const a=(band-1)*n+i,b=(band-1)*n+(i+1)%n;
        index.push(a,a+n,b,b,a+n,b+n);
      }
    }
  }
  const top=(hullBands.length-1)*n;
  const cap=p.length/3;
  tint.set('#68685e');
  for(let i=0;i<n;i++){
    p.push(...p.slice((top+i)*3,(top+i)*3+3));c.push(tint.r,tint.g,tint.b);
  }
  for(let i=1;i<n-1;i++){index.push(cap,cap+i+1,cap+i);index.push(0,i,i+1);}
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3))
    .setAttribute('color',new Float32BufferAttribute(c,3)).setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
function colorBox(w:number,h:number,l:number,x:number,y:number,z:number,hex:string){
  const g=new BoxGeometry(w,h,l).translate(x,y,z);
  const {r,g:green,b}=new Color(hex), rgb=[];
  for(let i=0;i<g.attributes.position.count;i++)rgb.push(r,green,b);
  g.deleteAttribute('uv');g.clearGroups();
  return g.setAttribute('color',new Float32BufferAttribute(rgb,3));
}
export function harborWorkboatMesh(){
  const parts=[hull(),
    colorBox(2.63,1.32,3.02,0,1.66,-.47,'#c2b9a0'),
    colorBox(2.90,.25,3.3,0,2.45,-.48,'#a49f88'),
    colorBox(2.18,.48,.085,0,1.98,-2.01,'#40585b'),
    colorBox(2.12,.42,.07,0,1.99,1.07,'#465958'),
    colorBox(.23,.22,.24,.3,2.69,-.22,'#6e766b'),
    colorBox(.16,.91,.16,.28,3.14,-.22,'#676d61'),
    colorBox(.70,.13,.15,.28,3.61,-.22,'#756b57'),
    colorBox(1.9,.5,1.29,-.08,1.23,2.65,'#9a8d72'),
  ];
  for(const side of [-1,1])for(const z of [-1.35,-.48,.39])
    parts.push(colorBox(.07,.43,.69,side*1.331,1.98,z,'#485c5a'));
  const geometry=mergeGeometries(parts)!;
  for(const part of parts)part.dispose();
  geometry.computeBoundingSphere();
  const mesh=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.88}));
  mesh.name='Harbor seaward utility workboat';
  return mesh;
}

/** Ellipse in the authored cove's local odometer frame; true closure, no end/start teleport. */
export function writeHarborBoatPhase(phase:number,out:HarborBoatPose):HarborBoatPose{
  const s=1525+47*Math.sin(phase), outward=69+10.5*Math.cos(phase);
  const a=s/CIRCUIT_RADIUS,r=CIRCUIT_RADIUS+outward, c=Math.cos(a), sn=Math.sin(a);
  const da=47*Math.cos(phase)/CIRCUIT_RADIUS, dr=-10.5*Math.sin(phase);
  const dx=r*sn*da-c*dr, dz=-r*c*da-sn*dr;
  out.s=s;out.outward=outward;
  out.x=CIRCUIT_RADIUS-c*r;out.z=-sn*r;
  out.yaw=Math.atan2(-dx,-dz);
  return out;
}

export function harborBoatPath(){
  const lengths=new Float64Array(STEPS+1);
  const next:HarborBoatPose={x:0,z:0,yaw:0,s:0,outward:0};
  writeHarborBoatPhase(0,next);
  for(let i=1;i<=STEPS;i++){
    const x=next.x,z=next.z;
    writeHarborBoatPhase(i/STEPS*TAU,next);
    lengths[i]=lengths[i-1]!+Math.hypot(next.x-x,next.z-z);
  }
  const length=lengths[STEPS]!, period=length/CRUISE;
  return {length,period,write(time:number,out:HarborBoatPose){
    const travelled=((time*CRUISE)%length+length)%length;
    let lo=0,hi=STEPS;
    while(hi-lo>1){const k=(lo+hi)>>1;if(lengths[k]!<=travelled)lo=k;else hi=k;}
    const f=(travelled-lengths[lo]!)/(lengths[hi]!-lengths[lo]!);
    return writeHarborBoatPhase((lo+f)/STEPS*TAU,out);
  }};
}

export function createHarborWorkboat(){
  const mesh=harborWorkboatMesh(), path=harborBoatPath();
  const pose:HarborBoatPose={x:0,z:0,yaw:0,s:0,outward:0};
  let previous=NaN,held=false,resumeOffset=0;
  return {mesh,update(time:number,reduced:boolean,quality:string){
    mesh.visible=quality!=='low';
    if(!mesh.visible)return;
    const input=Number.isFinite(time)?time+SCENE_PHASE_LEAD:SCENE_PHASE_LEAD;
    let t:number;
    if(reduced){
      held=true;
      t=Number.isFinite(previous)?previous:ACCESSIBLE_STILL_POSE;
    }else{
      if(held){resumeOffset=previous-input;held=false;}
      t=input+resumeOffset;
    }
    if(t===previous)return;
    previous=t;
    path.write(t,pose);
    mesh.position.set(pose.x,SEA_Y,pose.z);
    mesh.rotation.y=pose.yaw;
  }};
}
