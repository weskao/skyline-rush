import { BufferGeometry, Color, Float32BufferAttribute, type InstancedMesh, type Object3D, type Vector3 } from 'three';
import { sampleSkyfallRoad, type SkyfallFrame } from './skyfall-archipelago.ts';
import { constrainSkyfallIslandY } from './skyfall-island-clearance.ts';
import type { VfxQuality } from '../vfx-settings.ts';

type Island = readonly [station: number, side: number, cap: number, width: number, depth: number, height: number];
const BANKS: Readonly<Record<string, readonly Island[]>> = {
  // Lateral choices leave room for the often nearer ground detour as well.
  'a-air': [[620,-194,-7,48,59,84],[785,-146,5,66,54,110]],
  'b-air': [[500,-154,-3,46,56,88],[720,140,8,59,65,107]],
  // A narrower near bank enters the portrait right flank while clearing the lower detour.
  'c-air': [[725,72,-4,35,39,90],[800,166,7,63,58,104]],
};

export function skyfallFlightSilhouettes(id:string,start:number,end:number,quality:VfxQuality) {
  const sites=BANKS[id];
  return !sites||quality==='low'?[]:sites.filter(([s],i)=>s>=start&&s<end&&(quality==='high'||i===0));
}

export function placeSkyfallFlightSilhouettes(rock:InstancedMesh,grass:InstancedMesh,first:number,id:string,
  sites:readonly Island[],framePoint:(frame:SkyfallFrame,lateral:number,height:number)=>Vector3,dummy:Object3D) {
  sites.forEach(([s,side,cap,width,depth,height],i)=>{
    const frame=sampleSkyfallRoad(id,s), pos=framePoint(frame,side,0);
    const rotation=Math.atan2(frame.forward[0],-frame.forward[2])+.28*Math.sign(side);
    const top=constrainSkyfallIslandY(pos.x,pos.y+cap,pos.z,Math.max(width,depth)*1.05);
    dummy.position.set(pos.x,top-height/2,pos.z);
    dummy.rotation.set(0,rotation,0); dummy.rotateX(Math.PI);
    dummy.scale.set(width,height/1.7,depth);
    dummy.updateMatrix();rock.setMatrixAt(first+i,dummy.matrix);
    dummy.position.y=top;
    dummy.rotation.set(0,rotation,0);dummy.scale.set(width*.94,1,depth*.94);
    dummy.updateMatrix();grass.setMatrixAt(first+i,dummy.matrix);
  });
}

/** Shared broad rock decks with broken, non-conical undersides below the grass rim. */
export function createSkyfallFlightCliff():BufferGeometry {
  const bands=[
    [-.85,1,'#859181'],[-.59,.98,'#687772'],[-.24,.87,'#75827f'],
    [.20,.77,'#66767b'],[.54,.61,'#58656c'],[.83,.39,'#59656c'],
  ] as const;
  const sides=12, p:number[]=[], ink:number[]=[], faces:number[]=[];
  const swatch=new Color();
  for(const [ring,[rise,radius,tint]] of bands.entries()){
    for(let i=0;i<sides;i++){
      const heading=i/sides*Math.PI*2;
      const split=Math.sin(i*2.3+ring*.8), wobble=ring===0?0:split*.05;
      const notch=1-(.5+.5*Math.cos(i*3.52+ring*.63))*(ring===0?.07:.15);
      const r=radius*notch;
      p.push(Math.sin(heading)*r+.07*ring/(bands.length-1),rise+wobble,Math.cos(heading)*r-.05*ring/(bands.length-1));
      swatch.set(tint).multiplyScalar(.86+.15*(.5+.5*split)).toArray(ink,ink.length);
      if(ring>0){
        const a=(ring-1)*sides+i,b=(ring-1)*sides+(i+1)%sides;
        faces.push(a,b,a+sides,b,b+sides,a+sides);
      }
    }
  }
  const bottom=(bands.length-1)*sides;
  for(let i=1;i<sides-1;i++)faces.push(0,i+1,i,bottom,bottom+i,bottom+i+1);
  const shape=new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(p,3));
  shape.setAttribute('color',new Float32BufferAttribute(ink,3));
  shape.setIndex(faces);shape.computeVertexNormals();
  return shape;
}
