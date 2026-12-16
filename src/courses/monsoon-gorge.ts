import { Color, MathUtils, type BoxGeometry } from 'three';
import { MONSOON_WATERFALL_PLACEMENT, monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

export const {distance:MONSOON_FALLS_STATION,lateral:MONSOON_FALLS_LATERAL} = MONSOON_WATERFALL_PLACEMENT;
export const includesMonsoonGorgeBacking = (from: number, to: number) => from <= MONSOON_FALLS_STATION && MONSOON_FALLS_STATION < to;
const cliffX = [-44, -35, -25, -17, -8, 1, 10, 21, 30, 40];
const ridges = [-20, .08, .39, .48, .78, .84, 1];
const tones = ['#56605e','#697875','#56625d','#63716b','#545f59','#76816b','#75866c'];

export function monsoonCascadeAt(index: number) {
  const height = 24 + index*10;
  return { x: (index-1)*21, width:19.25, height, ledgeY:height+3.25, ledgeZ:-7, fallZ:.63 };
}

/** Chip the exposed side of the 24 × 7 × 15 m crest rock. The bottom water
 * attachment stays put; the upper surface retreats into the existing cliff. */
export function chipMonsoonCascadeLedge(geometry:BoxGeometry,index:number):void {
  const position=geometry.getAttribute('position');
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const rise=(y+3.5)/7;
    if(rise===0)continue;
    const front=(z+7.5)/15, edge=Math.abs(x)/12;
    const wave=Math.sin(x*.62+index*2.1+z*.13);
    const chip=3.18+.58*wave+.50*edge;
    position.setXYZ(i,
      x*(1-rise*(.055+.06*front))+.39*wave*rise,
      y-front*chip*Math.pow(rise,1.25),
      z-front*rise*(1.13+.42*wave+.36*edge));
  }
  geometry.computeVertexNormals();
}

export function monsoonFallsAnchor() {
  const { point,right } = sampleMonsoonRoute('ground',MONSOON_FALLS_STATION);
  return [
    point[0]+right[0]*MONSOON_FALLS_LATERAL,
    monsoonTerrainHeight(MONSOON_FALLS_STATION,MONSOON_FALLS_LATERAL),
    point[2]+right[2]*MONSOON_FALLS_LATERAL,
  ] as const;
}

/** Aim the face between the road and its approach, rather than along a world axis. */
export function monsoonFallsYaw(): number {
  const {right,forward}=sampleMonsoonRoute('ground',MONSOON_FALLS_STATION);
  return Math.atan2(-.85*right[0]-.55*forward[0],-.85*right[2]-.55*forward[2]);
}

export function monsoonGorgeClearing(station:number,lateral:number): number {
  if(station<=6410||station>=6860||lateral<=23||lateral>=118)return 0;
  const ramp=MathUtils.smoothstep(Math.min(station-6410,6860-station),0,90);
  const verge=MathUtils.smoothstep(Math.min(lateral-23,118-lateral),0,27);
  return ramp*verge;
}

/** An opaque basalt backing, baked into the terrain draw behind the three water sheets. */
export function dressMonsoonGorge(from:number,to:number,side:-1|1,
  xyz:number[], colors:number[], faces:number[]): void {
  if(side<0||!includesMonsoonGorgeBacking(from,to))return;
  const [x,y,z]=monsoonFallsAnchor(), n=cliffX.length, origin=xyz.length/3;
  const tint=new Color(), yaw=monsoonFallsYaw(), c=Math.cos(yaw), s=Math.sin(yaw);
  const record=(dx:number,dy:number,dz:number,color:string,luma:number)=>{
    xyz.push(x+dx*c+dz*s,y+dy,z-dx*s+dz*c);
    tint.set(color).multiplyScalar(luma);
    colors.push(tint.r,tint.g,tint.b);
  };
  for (const back of [false,true]) for (const [row,ridge] of ridges.entries()) {
    for (const [k,dx] of cliffX.entries()) {
      const wave=Math.sin(k*1.77+row*.87), height=38+dx*.29+Math.sin(k*.93)*3.8;
      const dy=row===0 ? ridge : height*ridge+wave*1.45;
      const dz=(back ? -24 : -2.5) - (row===0 ? 0 : ridge*2.3) + wave*.96;
      record(dx+(row===0 ? 0 : wave*.72),dy,dz,tones[row]!, .88+wave*.105);
      if(row===0||k===0)continue;
      const a=origin+(back ? n*ridges.length : 0)+(row-1)*n+k-1, b=a+n;
      if(back)faces.push(a,b,a+1,a+1,b,b+1);
      else faces.push(a,a+1,b,a+1,b+1,b);
    }
  }
  const rear=origin+n*ridges.length;
  for(let row=0;row<ridges.length-1;row++) for(const k of [0,n-1]){
    const i=origin+row*n+k, a=i+n, b=rear+row*n+k, c=b+n;
    faces.push(i,a,b,a,c,b);
  }
  for(let i=0;i<n-1;i++){
    const a=rear-n+i,b=a+n*ridges.length;
    faces.push(a,b,a+1,a+1,b,b+1);
  }
}
