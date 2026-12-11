import { COASTAL_SEA_LEVEL } from './coastal-waterline.ts';
import { trackFrame } from './track-paths.ts';

export const COASTAL_SLIPWAY_STATION=6330;
const OFFSETS=[26,32,46,61,76,91,101,114] as const;

/** Surface of the same indexed triangles as the streamed bank, not the continuous terrain profile. */
export function slipwayBankHeight(bank:ArrayLike<number>,rows:number,x:number,z:number):number|undefined{
  for(let row=0;row<rows-1;row++)for(let ring=0;ring<3;ring++){
    const a=(row*4+ring)*3,b=a+3,c=a+12,d=c+3;
    for(const [p,q,r] of [[a,b,c],[b,d,c]]){
      const ax=bank[p]!,az=bank[p+2]!,ux=bank[q]!-ax,uz=bank[q+2]!-az;
      const vx=bank[r]!-ax,vz=bank[r+2]!-az,det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-5)continue;
      const u=((x-ax)*vz-(z-az)*vx)/det,v=(ux*(z-az)-uz*(x-ax))/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)
        return bank[p+1]!+u*(bank[q+1]!-bank[p+1]!)+v*(bank[r+1]!-bank[p+1]!);
    }
  }
}

/** Fixed maintenance slab, below the sea-facing road edge. No drivable surface. */
export function coastalSlipway(from:number,to:number,rows:number,bank:ArrayLike<number>){
  const points:number[]=[],indices:number[]=[],colors:number[]=[];
  const station=COASTAL_SLIPWAY_STATION;
  if(from>station-6||to<station+6||rows<2||bank.length<rows*12)return {points,indices,colors};
  const f=trackFrame('coastal',station,true),p=f.point,[rx,,rz]=f.right,[fx,,fz]=f.forward;
  const centre=(offset:number,along:number)=>[p.x+rx*offset+fx*along,p.z+rz*offset+fz*along] as const;
  const edge=(offset:number,side:number)=>centre(offset,side*(offset<35?4.5:5.5));
  // Both Three.js and Blender consume the quantized vertex positions.
  const footprint=Float32Array.from({length:rows*12},(_,i)=>bank[i]!);
  const ground=(offset:number,side:number)=>slipwayBankHeight(footprint,rows,...edge(offset,side));
  const anchorA=ground(OFFSETS[0],-1),anchorB=ground(OFFSETS[0],1);
  if(anchorA===undefined||anchorB===undefined)return {points,indices,colors};
  const start=Math.min(anchorA,anchorB)-.16,toe=COASTAL_SEA_LEVEL-.68;
  const span=OFFSETS.at(-1)!-OFFSETS[0];
  function vertex(offset:number,side:number,bottom:boolean,shade:number){
    const [x,z]=edge(offset,side),t=(offset-OFFSETS[0])/span;
    const dryBed=Math.max(ground(offset,-1)??-Infinity,ground(offset,1)??-Infinity);
    const deck=start+(toe-start)*t;
    const top=(offset===OFFSETS[0]?deck:Math.max(deck,dryBed+.23))+(side===1?-.065:0);
    const bed=ground(offset,side)??COASTAL_SEA_LEVEL-1.5;
    const y=bottom?Math.min(top-.38,bed-.42):top;
    points.push(x,y,z);
    const damp=.96-.33*t*t;
    colors.push(shade*damp*1.32,shade*damp*1.24,shade*damp*1.11);
  }
  function surface(a:number,b:number,wall:boolean,shade:number){
    const base=points.length/3;
    for(const [i,offset] of OFFSETS.entries()){
      vertex(offset,a,false,shade);
      vertex(offset,b,wall,wall?shade*.74:shade);
      if(!i)continue;
      const j=base+(i-1)*2;
      if(wall&&a<0)indices.push(j,j+1,j+2,j+1,j+3,j+2);
      else indices.push(j,j+2,j+1,j+1,j+2,j+3);
    }
  }
  surface(-1,1,false,1);
  surface(-1,-1,true,.72);
  surface(1,1,true,.76);
  const end=points.length/3;
  for(const side of [-1,1])for(const bottom of [false,true])vertex(OFFSETS.at(-1)!,side,bottom,.66);
  indices.push(end,end+1,end+2,end+2,end+1,end+3);
  return {points,indices,colors};
}
