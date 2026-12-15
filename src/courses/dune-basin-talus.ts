import { Color, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, type Group } from 'three';
import { sampleRoute } from '../course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from './dune-tempest-runtime-adapter.ts';

const PATCHES=[
  ['sandstorm-climb',270,760], ['natural-arch-pass',95,865],
  ['stone-ring-outlet',120,770], ['finish-sprint',112,455],
] as const;
const ROCK_TONES=[0x855843,0x9c684b,0x715142,0xb68256,0x875a40];
const rand=(i:number)=>Math.sin(i*1.61803)*.5+.5;

/** One opaque sandstone mesh for four separate rock falls on the dry verge. */
export function createDuneBasinTalus(parent:Group,heightAt:(x:number,z:number)=>number|undefined,
  hasClearance:(x:number,z:number,radius:number)=>boolean) {
  const slots:{x:number;y:number;z:number;sx:number;sy:number;sz:number;angle:number;tone:number}[]=[];
  let ordinal=0;
  for(const [id,from,to] of PATCHES){
    const halfWidth=graph.edges.find(edge=>edge.id===id)!.width*.5;
    for(let at=from;at<to;at+=119){
      const n=ordinal++,side=n%5===1||n%5===4?1:-1;
      for(let part=0;part<3;part++){
        const station=at+(part-1)*(4.5+8*rand(n*5+part));
        const frame=sampleRoute(graph,id,station);
        const offset=side*(halfWidth+13.5+7*part+6*rand(n*7+part*2));
        const x=frame.point[0]+frame.right[0]*offset,z=frame.point[2]+frame.right[2]*offset;
        const floor=heightAt(x,z);
        if(floor===undefined)continue;
        const sx=(2.15+.98*rand(n+part*13))*(1-.19*part);
        const sy=(1.23+1.05*rand(n*6+part*2))*(1-.18*part);
        const sz=(1.42+1.38*rand(n*3+part*15))*(1-.16*part);
        const radius=Math.max(sx,sz)*1.22;
        if(!hasClearance(x,z,radius))continue;
        slots.push({x,y:floor+sy*.12,z,sx,sy,sz,angle:rand(n+part*8)*Math.PI,tone:(n+2*part)%ROCK_TONES.length});
      }
    }
  }
  // Connected low rock foot on the outside bank of the last natural arch.
  for(const [x,z,sx,sy,sz,angle,tone] of [
    [-409,-5075,5.8,2.9,4.1,.94,1],[-415,-5068.5,6.2,3.6,4.2,.67,0],[-420.5,-5061.7,4.5,2.6,4.1,.59,4],
  ] as const){
    const floor=heightAt(x,z);
    if(floor!==undefined&&hasClearance(x,z,Math.max(sx,sz)*1.22))
      slots.push({x,y:floor+sy*.06,z,sx,sy,sz,angle,tone});
  }
  const geometry=new IcosahedronGeometry(1,0);
  const positions=geometry.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const grain=1+.16*Math.sin(x*8.2+z*5.3+y*3.2);
    positions.setXYZ(i,x*grain+y*.13,y*(y>0?.79:1),z*grain);
  }
  geometry.computeVertexNormals();
  const material=new MeshStandardMaterial({roughness:.96,flatShading:true});
  const mesh=new InstancedMesh(geometry,material,slots.length);
  mesh.name='Dune basin sandstone talus';
  const pose=new Object3D(),tint=new Color();
  for(const [i,r] of slots.entries()){
    pose.position.set(r.x,r.y,r.z);pose.scale.set(r.sx,r.sy,r.sz);pose.rotation.y=r.angle;
    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    mesh.setColorAt(i,tint.setHex(ROCK_TONES[r.tone]!));
  }
  mesh.computeBoundingSphere();
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  parent.add(mesh);
  return {mesh,dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();}};
}
