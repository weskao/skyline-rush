import { Color } from 'three';
import { sampleStormlineRoad } from './stormline-course-graph.ts';

const STATIONS=[140,325,505,687,865,1045] as const;
const TONES=[0x435268,0x677686,0x798391,0x526172] as const;
const EDGE='flood-street';

/** A small run of battered buttresses at the far bank, not on the near coping. */
export function appendStormlineRetainingRibs(nearest:number,length:number,
  xyz:number[],rgb:number[],flow:number[],indices:number[]){
  const ranges:{station:number;from:number;to:number;firstIndex:number;lastIndex:number}[]=[];
  const tint=new Color();
  for(const [i,station] of STATIONS.entries()){
    if(station>=length-75)continue;
    const rise=(i%3)*.48;
    // Cross section: start inside the old concrete slope; both laterals
    // stay far outside its wet strip, which ends at offset 29.
    const section=[
      [36.3,2.06,3.50],[39.95,7.45+rise,2.64],[43.3,7.86+rise,2.36],[45.65,2.10,3.14],
    ] as const;
    const from=xyz.length/3,firstIndex=indices.length;
    for(const sign of [-1,1]){
      for(const [j,[bank,y,half]] of section.entries()){
        const at=station+sign*(half+.19*Math.sin(i*2.2+j*.77));
        const {point,right}=sampleStormlineRoad(EDGE,at),lateral=nearest+bank;
        xyz.push(point[0]-right[0]*lateral,y,point[2]-right[2]*lateral);
        tint.setHex(TONES[j]!).multiplyScalar(1+i%3*.063);
        rgb.push(tint.r,tint.g,tint.b);
        flow.push(0,at,j/3);
      }
    }
    const face=(a:number,b:number,c:number,d:number)=>indices.push(from+a,from+b,from+c,from+a,from+c,from+d);
    face(0,3,2,1); face(4,5,6,7);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      face(j,k,k+4,j+4);
    }
    ranges.push({station,from,to:xyz.length/3,firstIndex,lastIndex:indices.length});
  }
  return ranges;
}
