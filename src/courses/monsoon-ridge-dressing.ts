import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const RIDGE = [
  [9312,9792,-1], [9824,10200,1], [10272,10640,-1],
  [10752,11272,1], [11320,11690,-1], [11744,12080,1],
  [12112,12480,-1],
] as const;
const SPACING=8;
const MORTAR_FIRST=11744, MORTAR_LAST=12480;
export const hasMonsoonRidgeMortar = (from: number, to: number) => from < MORTAR_LAST && to > MORTAR_FIRST;
const shale=new Color('#3d4a42'), rained=new Color('#586762');
const moss=new Color('#526749'), oldMoss=new Color('#65765a');
const STONE_PERIMETER=[
  [15.58,-.72],[15.77,1],[16.89,.88],[17.18,-.78],
] as const;

/** Low retaining blocks follow the sampled rocky shoulder, not the vehicle plane. */
export function dressMonsoonRidge(from:number,to:number,side:-1|1,
  positions:number[], colors:number[], indices:number[], mortar?: number[]) {
  const color=new Color();
  for(const [lead,tail,wallSide] of RIDGE){
    if(side!==wallSide || from>=tail || to<=lead)continue;
    const lo=Math.max(from,lead), hi=Math.min(to,tail);
    const first=Math.floor((lo-lead+.35)/SPACING);
    for(let block=first;lead+block*SPACING-.35<hi;block++){
      const start=Math.max(lead,lead+block*SPACING-.35);
      const end=Math.min(tail,lead+block*SPACING+7.05);
      const a=Math.max(lo,start), b=Math.min(hi,end);
      if(b-a<.025)continue;
      const key=lead+block*SPACING, weather=.5+.45*Math.sin(key*.071);
      const height=.93+.24*Math.cos(key*.051);
      const n=positions.length/3;
      for(const s of [a,b]){
        const f=sampleMonsoonRoute('ground',s);
        for(const [i,[lateral,level]] of STONE_PERIMETER.entries()){
          const offset=lateral*side;
          positions.push(f.point[0]+f.right[0]*offset,
            monsoonTerrainHeight(s,offset)+(level>0?level*height:level),
            f.point[2]+f.right[2]*offset);
          color.copy(level>0?moss:shale).lerp(level>0?oldMoss:rained,weather*(i===2?.93:.78));
          colors.push(color.r,color.g,color.b);
          if(mortar && lead>=MORTAR_FIRST){
            // X carries a marker bit plus the in-block metric station; Y is
            // the same local height on every corner, even at a streamed cut.
            const vertex=positions.length/3-1;
            mortar[vertex*2]=32768+Math.round(32767*(s-key+.35)/SPACING);
            mortar[vertex*2+1]=Math.round(65535*(level+.8)/1.8);
          }
        }
      }
      for(let j=0;j<3;j++)indices.push(n+j,n+j+4,n+j+1,n+j+1,n+j+4,n+j+5);
      // A streaming cut is continuous masonry, not a visible end cap.
      if(a===start)indices.push(n,n+1,n+2,n,n+2,n+3);
      if(b===end)indices.push(n+4,n+6,n+5,n+4,n+7,n+6);
    }
  }
}
