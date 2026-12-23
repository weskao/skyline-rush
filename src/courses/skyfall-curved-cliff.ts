import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Mesh, type Group, type MeshStandardMaterial } from 'three';
import { skyfallFramePoint } from './skyfall-frame-point.ts';
import { sampleSkyfallRoad } from './skyfall-archipelago.ts';

/** Explicit ramp lengths and shoulder station for strips that grew from a shorter span. */
type Ramp = {readonly rise:number;readonly fall:number;readonly shoulder:number};
type Strip = readonly [number,number,number,number,Ramp?];
const STRIPS: Readonly<Record<string, readonly Strip[]>> = {
  // Begin beyond the waterfall, then bridge the spaces between the left-bank crags.
  approach: [[274,407,33,17],[440,625,27,19],[1379,1544,17,21]],
  // Left banks that ran bare between the islands. Left is the outside of the bend, or the road stays in
  // sight past the face; every range keeps one strip a chunk and 8 m under or 10 m beside each lane.
  'b-ground': [[900,1380,30,18]],
  'midway-two': [[860,1230,26,20]],
  'c-ground': [[860,1240,32,18],[1500,2070,28,19]],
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

// Exposed mineral beds below every road past the approach: warm outcrop, pale fractured
// silt, blue-slate recession and a damp lower ledge. Preserve crown and turf.
const RETURN_BEDS = [0x958a78,0x807a6e,0x64717d,0x465660,0x647073].map(hex=>new Color(hex));

// Small runoff-fed moss drapes rooted in the uphill crown, not a green stripe.
const MOSS_DRAPES = [[952,21,1], [1008,24,.64], [1064,22,.82], [1128,25,.96], [1187,23,.84]] as const;
const WET_MOSS = [0x617044,0x4c6038,0x455335].map(hex=>new Color(hex));

function descentMoss(s:number,layer:number):number {
  if(s<931||s>=1218||layer<3||layer>5)return 0;
  const depth=layer-3;
  let patch=0;
  for(const [station,width,length] of MOSS_DRAPES){
    const lean=depth*(3.2+3.5*Math.sin(station*.062));
    const reach=width*(1-depth*.23);
    const body=1-Math.abs(s-station-lean)/reach;
    const gain=(depth===0?.72:depth===1?.61:.40)*length;
    patch=Math.max(patch,gain*MathUtils.smoothstep(body,.16,.73));
  }
  return patch;
}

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
      const bed=edgeId!=='approach' ? RETURN_BEDS[j-4] : undefined;
      if(bed){
        // Break the courses along real station lines, continuous at strip/chunk joins.
        const fracture=Math.sin(s*.103+j*.16)+.28*Math.sin(s*.239-j*.4);
        ink.lerp(bed,taper*(.57+.32*MathUtils.smoothstep(fracture,-.62,.53)));
      }
      const moss=edgeId==='descent'?descentMoss(s,j):0;
      if(moss>0)ink.lerp(WET_MOSS[j-3]!,moss*taper);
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
