import { Color } from 'three';

type Vec3 = readonly [number,number,number];
type Frame = { readonly point:Vec3; readonly right:Vec3; readonly up:Vec3 };
const SPACING = 19, HALF = 8.8, FIRST = 16;
const SAND = new Color(0xb77b49), CONCRETE = new Color(0x87715e), TOP = new Color(0xac8e73);
const CHARCOAL = new Color(0x302b22), AMBER = new Color(0xf3ae3f);
export const isDuneCutBarrier = (edge:string) => edge === 'rock-gate-descent' || edge === 'canyon-approach';

/** Draws the segmented toe walls and amber markers in the existing opaque shoulder batch. */
export function duneCutBarriers(
  edge:string, from:number, to:number, length:number, width:number,
  sample:(edge:string,station:number)=>Frame, positions:number[], indices:number[],
) {
  const barrierVertexBase = positions.length/3;
  const colors:number[] = [];
  for(let i=0;i<barrierVertexBase;i++) colors.push(SAND.r,SAND.g,SAND.b);
  const half = width/2;
  const quad = (a:number,b:number,c:number,d:number) => indices.push(a,b,c,a,c,d);
  const first = FIRST + Math.max(0,Math.ceil((from-FIRST)/SPACING))*SPACING;
  for (let station=first; station<to && station + HALF < length-4; station+=SPACING) {
    const frames=[sample(edge,station-HALF),sample(edge,station),sample(edge,station+HALF)] as const;
    const lineFrame = (offset:number):Frame => {
      const [a,b]=offset<0 ? [frames[0],frames[1]] : [frames[1],frames[2]];
      const t=(offset<0?offset+HALF:offset)/HALF;
      const mix=(u:Vec3,v:Vec3):Vec3=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,u[2]+(v[2]-u[2])*t];
      return {point:mix(a.point,b.point),right:mix(a.right,b.right),up:mix(a.up,b.up)};
    };
    for (const side of [-1,1]) {
      const append = (frame:Frame,x:number,y:number,tint:Color) => {
        const at = positions.length/3;
        for(let axis=0;axis<3;axis++) {
          positions.push(frame.point[axis]+frame.right[axis]*(half+x)*side+frame.up[axis]*y);
        }
        colors.push(tint.r,tint.g,tint.b);
        return at;
      };
      const root = positions.length/3;
      for (const frame of frames) {
        append(frame,4.06,-.36,CONCRETE);
        append(frame,4.38,1.04,TOP);
        append(frame,5.13,1.04,TOP);
        append(frame,5.4,-.36,CONCRETE);
      }
      for (let a=root; a<root+8; a+=4) {
        quad(a,a+4,a+5,a+1);
        quad(a+1,a+5,a+6,a+2);
        quad(a+2,a+6,a+7,a+3);
      }
      quad(root,root+1,root+2,root+3);
      quad(root+8,root+9,root+10,root+11);
      // Stripe endpoints follow the sloped inner face, offset from it to prevent coplanar flicker.
      const tag = (offset:number,color:Color, broad:boolean) => {
        const bottom=.31, top=.79;
        const base=4.06+(bottom+.36)*(.32/1.4)-.036;
        const cap=4.06+(top+.36)*(.32/1.4)-.036;
        const size=broad ? 1.04 : .42;
        const front=lineFrame(offset), back=lineFrame(offset+size);
        const lower0=append(front,base,bottom,color), lower1=append(back,base,bottom,color);
        const advance=broad ? .35 : 0;
        const upper1=append(advance?lineFrame(offset+size+advance):back,cap,top,color);
        const upper0=append(advance?lineFrame(offset+advance):front,cap,top,color);
        quad(lower0,lower1,upper1,upper0);
      };
      tag(-3.1,CHARCOAL,true);
      tag(-1.7,AMBER,true);
      tag(2.6,AMBER,false);
    }
  }
  return { colors, barrierVertexBase };
}
