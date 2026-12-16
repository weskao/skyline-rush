import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const walls = [
  {station:1185, offsets:[-11.9,-8.1,-4.4,0,4,7.85,11.6], heights:[1.2,2.25,3.17,3.65,3.28,2.42,1.43]},
  {station:1222, offsets:[-10.7,-6.9,-3.25,0,3.75,7.56,11.1], heights:[1.17,1.97,2.53,3.32,3.71,2.64,1.6]},
] as const;
export const monsoonEntryWallWeathering = 120;
export const hasMonsoonEntryRetainingWall = (from:number,to:number) =>
  walls.some(({station})=>station>=from&&station<to);

const floorTint = new Color('#46564d');
const stoneTints = ['#748174','#646d66','#808279'].map(tone=>new Color(tone));
const crestTint = new Color('#697d56');
type Corner = [along:number, across:number, metresAboveBank:number];

/** Put two terraced courses below the treeline, using the existing left bank draw. */
export function appendMonsoonEntryRetainingWall(from:number,to:number,side:-1|1,
  xyz:number[],rgb:number[],indices:number[],bank:Color,weathered:number[]) {
  const ranges:{station:number;firstVertex:number;vertices:number;firstFace:number;faces:number}[]=[];
  if(side!==-1)return ranges;
  for(const [wall,{station,offsets,heights}] of walls.entries()){
    if(station<from||station>=to)continue;
    const firstVertex=xyz.length/3,firstFace=indices.length/3;
    function masonry(m:number,d:number,l:number,w:number,foot:number,cap:number,key:number){
      const chipped=.14+.07*(key%3);
      const lean=Math.sin(key*2.23)*.19;
      const bottom:Corner[]=[[m-l/2,d-w/2,foot],[m-l/2,d+w/2,foot],[m+l/2,d+w/2,foot],[m+l/2,d-w/2,foot]];
      const top:Corner[]=[[m-l/2+chipped,d-w/2+.18,cap+lean],[m-l/2+.12,d+w/2-.13,cap-.1],
        [m+l/2-.09,d+w/2-.12,cap-lean],[m+l/2-.19,d-w/2+chipped,cap-.05]];
      function quad(corners:Corner[],a:Color,b:Color){
        const n=xyz.length/3;
        corners.forEach(([s,lateral,h],i)=>{
          const f=sampleMonsoonRoute('ground',s);
          xyz.push(f.point[0]-f.right[0]*lateral,monsoonTerrainHeight(s,-lateral)+h,
            f.point[2]-f.right[2]*lateral);
          const c=i<2?a:b;
          rgb.push(c.r/bank.r,c.g/bank.g,c.b/bank.b);
        });
        indices.push(n,n+2,n+1,n,n+3,n+2);
      }
      const stone=stoneTints[key%stoneTints.length]!;
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        // The double-sided batch has inward winding. Weather the actual near
        // and upstream sides visible as racers approach; not the crest.
        if(i===0||i===3){
          const first=xyz.length/3;
          weathered.push(first,first+1,first+2,first+3);
        }
        quad([bottom[j]!,bottom[i]!,top[i]!,top[j]!],floorTint,stone);
      }
      quad(top,stone,crestTint);
    }
    offsets.forEach((offset,i)=>{
      const s=station+offset, d=19+(i===3?0:Math.sin(i*1.7+wall)*.54), h=heights[i]!;
      const cap=i===2||i===3||i===4;
      masonry(s,d,i===3?3.9:3.47,2.9,-1.18,cap?h-1.06:h,i+wall);
      if(cap) masonry(s+.17,d+.37,2.96,2.34,h-1.18,h,i+2*wall+4);
    });
    ranges.push({station,firstVertex,vertices:xyz.length/3-firstVertex,firstFace,faces:indices.length/3-firstFace});
  }
  return ranges;
}
