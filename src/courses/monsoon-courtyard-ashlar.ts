import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const GROUPS = [5184, 5229, 5288, 5326] as const;
const COLORS = ['#536053', '#788071', '#89897a', '#778160', '#8c9473'].map(color=>new Color(color));
type Corner = [number, number, number];

export const hasMonsoonCourtyardAshlar = (from:number,to:number) =>
  GROUPS.some(station=>station>=from&&station<to);

/** Broken ashlar borders from the courtyard plate, not a continuous barrier.
 * Each entire group belongs to one chunk and seats in the existing left bank. */
export function appendMonsoonCourtyardAshlar(from:number,to:number,side:-1|1,
  positions:number[],colors:number[],indices:number[],bankTint:Color) {
  const ranges: {station:number; firstVertex:number; vertices:number; firstFace:number; faces:number}[]=[];
  if(side!==-1)return ranges;
  // The same terrain material is dirt-tinted; compensate only these stone vertex colors.
  const shades=COLORS.map(({r,g,b})=>new Color(r/bankTint.r,g/bankTint.g,b/bankTint.b));
  for(const [group,station] of GROUPS.entries()){
    if(station<from || station>=to)continue;
    const firstVertex=positions.length/3, firstFace=indices.length/3;
    function block(s:number,d:number,length:number,width:number,foot:number,cap:number,key:number){
      const topInset=.09+(key%3)*.035;
      const battered=.09*Math.sin(key*1.67);
      const bottom: Corner[]=[
        [s-length/2,d-width/2,foot],[s-length/2,d+width/2,foot],
        [s+length/2,d+width/2,foot],[s+length/2,d-width/2,foot],
      ];
      const top: Corner[]=[
        [s-length/2+topInset,d-width/2+topInset,cap+battered],
        [s-length/2+topInset,d+width/2-topInset,cap-battered],
        [s+length/2-topInset,d+width/2-topInset,cap+battered*.65],
        [s+length/2-topInset,d-width/2+topInset,cap],
      ];
      function quad(corners:Corner[],bottomColor:Color,topColor:Color){
        const n=positions.length/3;
        corners.forEach(([s,d,y],i)=>{
          const route=sampleMonsoonRoute('ground',s);
          positions.push(route.point[0]-route.right[0]*d,monsoonTerrainHeight(s,-d)+y,route.point[2]-route.right[2]*d);
          const c=i<2?bottomColor:topColor;
          colors.push(c.r,c.g,c.b);
        });
        indices.push(n,n+2,n+1,n,n+3,n+2);
      }
      const upper=shades[key%3===0?2:1]!;
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        quad([bottom[j]!,bottom[i]!,top[i]!,top[j]!],shades[0]!,upper);
      }
      quad(top,shades[3]!,shades[4]!);
    }
    const near=17.7+(group%2)*1.16;
    for(let i=0;i<5;i++){
      const s=station+(i-2)*3.68;
      const base=1.5+.17*((group+i)%3);
      block(s,near,3.58,2.75,-1.25,base,group*5+i);
      // Gaps in the second course leave clear eroded tops instead of a guardrail.
      if(i===group%2 || i===2 || i===4)
        block(s+.27,near+.22,2.92,2.35,base-.11,base+(i===2?1.85:1.08),group+i+2);
      if(i>0 && i<4)
        block(s-.21,near+4.4,3.48,3.14,-1.2,2.6+.24*((i+group)%3),i+group+3);
    }
    ranges.push({station,firstVertex,vertices:positions.length/3-firstVertex,firstFace,faces:indices.length/3-firstFace});
  }
  return ranges;
}
