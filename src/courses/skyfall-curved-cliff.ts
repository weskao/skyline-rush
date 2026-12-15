import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Mesh, type Group, type MeshStandardMaterial } from 'three';
import { skyfallFramePoint } from './skyfall-frame-point.ts';
import { sampleSkyfallRoad } from './skyfall-archipelago.ts';

/** Explicit ramp lengths and shoulder station for strips that grew from a shorter span. */
type Ramp = {readonly rise:number;readonly fall:number;readonly shoulder:number};
type Strip = readonly [number,number,number,number,Ramp?];
const STRIPS: Readonly<Record<string, readonly Strip[]>> = {
  // Begin beyond the waterfall, then bridge the spaces between the left-bank crags.
  approach: [[274,407,33,17],[1379,1544,17,21]],
  // The return-road beds continue upstream from 1,260 m, past the left crag at
  // 812 m. The original 1,260–1,505 m tail keeps its ramp, shoulder and stations.
  descent: [[882,1505,39,22,{rise:35,fall:245/6,shoulder:1327}]],
};
const PROFILE = [
  // Outward depth, height fraction, rock colour. The exposed crown wraps over the lip.
  [26,.77,0x677746], [14,1.05,0x7d854d], [3,.96,0x596f39], [0,.78,0x737364],
  [-1,.36,0x777d73], [3,-.05,0x596561], [8,-.62,0x4e5c57], [16,-1.1,0x536263],
  [37,-.72,0x566560], [41,.26,0x687464],
] as const;

// Exposed mineral beds below the return road: warm outcrop, pale fractured
// silt, blue-slate recession and a damp lower ledge. Preserve crown and turf.
const RETURN_BEDS = [0x958a78,0x807a6e,0x64717d,0x465660,0x647073].map(hex=>new Color(hex));

/** A single tapering, opaque chunk-owned cliff face. Never used as road or collider. */
export function addSkyfallCurvedCliff(group:Group, edgeId:string, start:number, end:number, material:MeshStandardMaterial) {
  const strip=STRIPS[edgeId]?.find(([from,to])=>start<to&&end>from);
  if(!strip)return;
  const [from,to,height,extra,ramp]=strip, lo=Math.max(from,start), hi=Math.min(to,end);
  if(hi-lo<.01)return;
  const stations=[lo];
  for(let s=Math.ceil((lo-from)/7)*7+from;s<hi;s+=7)if(s>lo)stations.push(s);
  stations.push(hi);
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],ink=new Color();
  for(const [i,s] of stations.entries()){
    const f=sampleSkyfallRoad(edgeId,s);
    const phase=(s-from)/(to-from);
    const taper=ramp ? Math.min(1,(s-from)/ramp.rise,(to-s)/ramp.fall) : Math.min(1,phase*7,(1-phase)*6);
    const shoulder=Math.max(0,1-Math.abs(s-(ramp?.shoulder ?? from+67))/48);
    const shape=.84+.17*Math.sin(s*.036)+.07*Math.cos(s*.111);
    for(const [j,[depth,level,tint]] of PROFILE.entries()){
      const notch=Math.sin(s*.13+j*.86)*1.75+Math.sin(s*.052-j*1.72)*2.8;
      const l=-(f.width/2+extra+shoulder*10+(1-taper)*19 + (depth+notch)*(.43+.57*taper));
      const y=-13+(level*height*shape+13)*taper+notch*.35*taper;
      skyfallFramePoint(f,l,y).toArray(positions,positions.length);
      ink.setHex(tint);
      const bed=edgeId==='descent' ? RETURN_BEDS[j-4] : undefined;
      if(bed){
        // Break the courses along real station lines, continuous at strip/chunk joins.
        const fracture=Math.sin(s*.103+j*.16)+.28*Math.sin(s*.239-j*.4);
        ink.lerp(bed,taper*(.57+.32*MathUtils.smoothstep(fracture,-.62,.53)));
      }
      ink.multiplyScalar(.77+.22*(.5+.5*Math.cos(s*.071+j*1.3))).toArray(colors,colors.length);
      if(i>0){
        const n=PROFILE.length,a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
        indices.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const cliff=new Mesh(g,material);
  cliff.name='Skyfall continuous cliff face';
  group.add(cliff);
}
