import { Color } from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

const FIRST=3024, SPACING=180, END=4700;
const CUBE=[0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5] as const;

/** Seaward support only. It is poured into the rock and kept outside the road. */
export function appendCoastalHeadlandAnchors(from:number,to:number,positions:number[],indices:number[]){
  const colors:number[]=[], stations:number[]=[];
  const first=FIRST+Math.max(0,Math.ceil((from-FIRST)/SPACING))*SPACING;
  const limit=Math.min(to,END);
  if(first>=limit)return {colors,stations};
  const tint=new Color();
  for(let station=first;station<limit;station+=SPACING){
    stations.push(station);
    const f=trackFrame('coastal',station,true);
    const box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,swatch:number)=>{
      const start=positions.length/3;
      tint.setHex(swatch);
      for(const y of [y0,y1]) for(const z of [z0,z1]) for(const x of [x0,x1]){
        positions.push(f.point.x+f.right[0]*x+f.up[0]*y+f.forward[0]*z,
          f.point.y+f.right[1]*x+f.up[1]*y+f.forward[1]*z,
          f.point.z+f.right[2]*x+f.up[2]*y+f.forward[2]*z);
        colors.push(tint.r,tint.g,tint.b);
      }
      for(const i of CUBE)indices.push(start+i);
    };
    const bed=Math.min(...[-1.18,1.18].map(z=>terrainHeight('coastal',station+z,1,16.82)??-9))-.72;
    box(14.48,16.82,bed,-1.72,-1.18,1.18,0x9c9687);
    box(14.54,15.02,-1.82,.73,-.32,.32,0xa6acaa);
    box(13.43,14.81,.10,.36,-.36,.36,0xb3b4a9);
  }
  return {colors,stations};
}
