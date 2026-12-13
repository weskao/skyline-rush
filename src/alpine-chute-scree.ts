import { trackFrame } from './track-paths.ts';
import { terrainHeight, ALPINE_CHUTE_SCENERY_SWITCH } from './world-tour-terrain-profile.js';

export const ALPINE_SCREE_RANGE=[5800,7880] as const;
const STEP=24;
const BURIED_SKIRT=2.5;
const ROWS=[
  [20.4,0,.99],[32.5,6,1.24],[47.5,11,1.10],[21.8,15,.60],
] as const;
const FACES=[0,1,4,1,5,4,1,2,5,2,3,5,3,4,5,3,0,4];

/** Static chipped granite in the existing streamed bank, not individual props. */
export function appendAlpineChuteScree(positions:number[],indices:number[],colors:number[],
  start:number,end:number,side:number,low:boolean):void {
  const from=Math.max(start,ALPINE_SCREE_RANGE[0]),to=Math.min(end,ALPINE_SCREE_RANGE[1]);
  if(to<=from)return;
  for(let row=Math.floor(from/STEP);row*STEP<to;row++){
    const phase=.5+.5*Math.sin(row*2.399963);
    for(const [i,[ring,lead,size]] of ROWS.entries()){
      if(low&&i%2!==0)continue;
      const station=row*STEP+lead+1+phase*3;
      if(station<from||station>=to||side!==(station<ALPINE_CHUTE_SCENERY_SWITCH?1:-1))continue;
      const lane=ring+Math.sin(row*1.73+i)*.47;
      const scale=size*(.76+.43*phase),yaw=row*1.53+i*.79;
      const sine=Math.sin(yaw),cosine=Math.cos(yaw),begin=positions.length/3;
      const rock=[[-.91,-.76,-.17],[.82,-.67,-.16],[.75,.66,-.11],[-.73,.83,-.14],
        [-.30,-.21,.70],[.32,.36,.46]];
      for(const [v,[x,z,y]] of rock.entries()){
        const s=station+(z*cosine-x*sine)*scale;
        const lateral=lane+(x*cosine+z*sine)*scale, f=trackFrame('alpine',s,true);
        // Sink the base below the coarser rendered bank, not just its analytic surface.
        const up=(terrainHeight('alpine',s,side,lateral)??0)+y*scale-(v<4?BURIED_SKIRT:0);
        positions.push(f.point.x+f.right[0]*lateral*side+f.up[0]*up,
          f.point.y+f.right[1]*lateral*side+f.up[1]*up,
          f.point.z+f.right[2]*lateral*side+f.up[2]*up);
        const tint=(.88+.23*phase)*[.67,.77,.88,.63,1.51,1.24][v]!;
        colors.push(tint*1.20,tint*1.13,tint*1.22);
      }
      for(let i=0;i<FACES.length;i+=3){
        const [a,b,c]=[FACES[i]!,FACES[i+1]!,FACES[i+2]!];
        if(side>0)indices.push(begin+a,begin+b,begin+c);
        else indices.push(begin+a,begin+c,begin+b);
      }
    }
  }
}
