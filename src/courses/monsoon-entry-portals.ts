import { Color } from 'three';
import { carveMonsoonLintel } from './monsoon-entry-engraving.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

const portals = [
  { station: 144, side: -1, width: 12.0, lean: 2.2 },
  { station: 538, side: 1, width: 9.8, lean: -.62 },
  { station: 806, side: -1, width: 11.2, lean: -1.47 },
  { station: 1310, side: 1, width: 10.4, lean: 1.88 },
] as const;

const stone = new Color('#69705e'), dark = new Color('#434d41');
const moss = new Color('#72884e'), ledge = new Color('#898777');
type Point = [number, number, number];
type PortalRange = { station: number; vertices: number; firstVertex: number; faces: number; firstFace: number };

/** Roadside remains, not arches crossing the playable road. The first large
 * lintel is stepped down on one side, like the entrance concept reference. */
export function appendMonsoonEntryPortals(from: number, to: number, side: -1 | 1,
  xyz: number[], colors: number[], indices: number[]): PortalRange[] {
  const ranges: PortalRange[] = [];
  for(const {station, side: wallSide, width, lean} of portals){
    if(wallSide!==side||station<from||station>=to) continue;
    const {point,right,forward}=sampleMonsoonRoute('ground',station);
    const offset=23.2, floor=monsoonTerrainHeight(station,side*offset);
    const firstVertex=xyz.length/3, firstFace=indices.length/3;
    function quad(points: readonly Point[], low: Color, high=low) {
      const i=xyz.length/3;
      for(const [k,[x,y,z]] of points.entries()){
        xyz.push(point[0]+right[0]*(offset+x)*side+forward[0]*z,floor+y+forward[1]*z,
          point[2]+right[2]*(offset+x)*side+forward[2]*z);
        const c=k<2?low:high;
        colors.push(c.r,c.g,c.b);
      }
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function masonry(x:number,z:number,w:number,l:number,lo:number,hi:number, tilt=0,carved=false) {
      const a=x-w/2,b=x+w/2,c=z-l/2,d=z+l/2;
      const base: Point[]=[[a,lo-tilt*.5,c],[b,lo-tilt*.5,c],[b,lo+tilt*.5,d],[a,lo+tilt*.5,d]];
      const top: Point[]=[[a+.19,hi-tilt*.5,c+.14],[b-.12,hi-tilt*.5+.05,c+.09],
        [b-.12,hi+tilt*.5-.09,d-.11],[a+.09,hi+tilt*.5,d-.1]];
      for(let k=0;k<4;k++){
        const j=(k+1)%4, face=[base[k]!,base[j]!,top[j]!,top[k]!];
        if(k===3&&carved){
          for(const plane of carveMonsoonLintel(face)){
            if(plane.cut==='inset')quad(plane.points,dark);
            else quad(plane.points,plane.cut==='bevel'?ledge:stone,moss);
          }
        }else quad(face,dark,stone);
      }
      quad(top,moss,ledge);
      quad(base,dark);
    }
    for(const sign of [-1,1]){
      const base=4.4+sign*lean*.36;
      masonry(-.1,sign*width*.36,4.2,3.9,-1.6,.95);
      masonry(.1,sign*width*.36,3.35,3.1,.83,base-.1);
      masonry(.33,sign*width*.36,3.65,3.5,base-.21,base+.18);
    }
    masonry(.37,0,3.85,width,4.4,5.6,lean,true);
    masonry(-2.93,-width*.58,2.9,3.2,-1.5,1.9,lean*.2);
    masonry(1.42,width*.55,2.9,2.8,-.76,1.03,lean*.32);
    const vertices=xyz.length/3-firstVertex, faces=indices.length/3-firstFace;
    ranges.push({station,vertices,firstVertex,faces,firstFace});
  }
  return ranges;
}
