import {Color} from 'three';
import {monsoonTerrainHeight,sampleMonsoonRoute} from './monsoon-ruins.ts';

const SITES=[[5038,21.3,1],[5098,22.2,.87],[5168,22.5,1.06]] as const;
const INK=['#47594d','#728072','#7b8469','#687951'].map(c=>new Color(c));
type Corner=readonly [number,number,number];

/** Low archaeological ledges lead from the bank into the distant temple;
 * they do not move either the guardian or any physical route. */
export function appendMonsoonCourtyardApproach(from:number,to:number,side:-1|1,
  p:number[],c:number[],f:number[],soil:Color) {
  const ranges:{station:number;firstVertex:number;vertices:number;firstFace:number;faces:number}[]=[];
  if(side!==-1)return ranges;
  for(const [group,[station,inset,scale]] of SITES.entries()){
    if(station<from||station>=to)continue;
    const firstVertex=p.length/3,firstFace=f.length/3;
    const face=(a:Corner,b:Corner,u:Corner,v:Corner,base:number,cap:number)=>{
      const start=p.length/3;
      for(const [i,[s,d,y]] of [a,b,u,v].entries()){
        const {point,right}=sampleMonsoonRoute('ground',s);
        p.push(point[0]-right[0]*d,monsoonTerrainHeight(s,-d)+y,point[2]-right[2]*d);
        const ink=INK[i<2?base:cap]!;
        c.push(ink.r/soil.r,ink.g/soil.g,ink.b/soil.b);
      }
      f.push(start,start+2,start+1,start,start+3,start+2);
    };
    for(let row=0;row<3;row++)for(let step=0;step<4;step++){
      if((row===2&&step===0)||(row===0&&step===2&&group===1))continue;
      const n=row*4+step+group*9;
      const s=station-7.8+(step-1.5)*5.08+row*3.48+.29*Math.sin(n*1.3);
      const d=inset+row*3.79+.43*Math.sin(n*.9);
      const x=2.46-.11*(n%3),z=1.66-.08*(n%2);
      const top=scale*(1.14+row*1.51+.27*(step%3));
      const chip=.27+.3*Math.sin(n*1.42)**2;
      const foot=-1.1-.14*row;
      const bottom:Corner[]=[[s-x,d-z,foot],[s-x,d+z,foot],[s+x,d+z,foot],[s+x,d-z,foot]];
      const crown:Corner[]=[[s-x+.24,d-z+.12,top-chip],[s-x+.21,d+z-.18,top],
        [s+x-.27,d+z-.28,top-.16],[s+x-.29,d-z+.21,top-.08]];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(bottom[j]!,bottom[i]!,crown[i]!,crown[j]!,0,i%2===0?1:3);
      }
      face(crown[0]!,crown[1]!,crown[2]!,crown[3]!,3,2);
    }
    ranges.push({station,firstVertex,vertices:p.length/3-firstVertex,firstFace,faces:f.length/3-firstFace});
  }
  return ranges;
}
