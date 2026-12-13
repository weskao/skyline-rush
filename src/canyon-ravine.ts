import { Color, type BufferGeometry, type Mesh, type ShaderMaterial, type Vector3 } from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import { CANYON_GAP } from './track-profile-road.ts';

export const RAVINE_CROSS = 112;
export const RAVINE_ALONG = 235;
export const CANYON_RAVINE_CENTER = (CANYON_GAP.from + CANYON_GAP.to) / 2;
const BACKDROP_Y = -6;
const TOP_OFFSET = -10;
const SHELVES = [
  [1.10, .6, '#a68162'], [1.025, -2, '#9b6b4d'], [.95, -19, '#8f5b41'],
  [.88, -41, '#835039'], [.74, -58, '#92634a'], [.59, -80, '#6c4538'],
  [.4, -89, '#825940'],
] as const;
const BUTTRESS_DEPTH = [0, 0, .092, .11, .107, .075, .035] as const;
const IRON = new Color('#ac6039'), SILT = new Color('#969178'), WET = new Color('#544b44');
type Cut = { x:number; z:number; sin:number; cos:number; ground:number };
export type CanyonBackdrop = Mesh<BufferGeometry,ShaderMaterial>;

export function canyonRavineFrame(route:ClassicRoad, elevation:number):Cut {
  const [x,z]=route.point(CANYON_RAVINE_CENTER),yaw=route.heading(CANYON_RAVINE_CENTER);
  return { x,z,sin:Math.sin(yaw),cos:Math.cos(yaw),ground:elevation+TOP_OFFSET };
}

export function showCanyonRavine(backdrop:CanyonBackdrop,cut:Cut,origin:Vector3) {
  backdrop.material.uniforms.canyonRavine?.value.set(cut.x+origin.x,cut.z+origin.z,cut.sin,cut.cos);
  // Fixed world level where the road spans the opening; farther downhill the
  // fallback floor must never rise above the moving vehicle's road.
  backdrop.position.y=Math.min(BACKDROP_Y,cut.ground+origin.y);
}
export function hideCanyonRavine(backdrop:CanyonBackdrop) {
  backdrop.material.uniforms.canyonRavine?.value.set(0,0,0,0);
  backdrop.position.y=BACKDROP_Y;
}

export function appendCanyonRavine(cut:Cut, xyz:number[],colors:number[],tris:number[]) {
  const first=xyz.length/3, steps=36;
  const shading=new Color();
  const position=(cross:number,y:number,along:number,base:string,shade:number,angle=0,row=0)=>{
    xyz.push(cut.x+cross*cut.cos+along*cut.sin,cut.ground+y,cut.z+cross*cut.sin-along*cut.cos);
    shading.set(base);
    if(row){
      const streak=.5+.5*Math.sin(angle*6 + .53*Math.sin(angle*11) + row*.38);
      const sediment=.5+.5*Math.cos(angle*8 - row*.43);
      const seep=Math.max(0,Math.sin(angle*11+.13*row)-.52)*.42;
      shading.lerp(IRON,streak*.31)
        .lerp(SILT,sediment*sediment*(row>3?.42:.28)).lerp(WET,seep);
    }
    shading.multiplyScalar(shade);
    colors.push(shading.r,shading.g,shading.b);
  };
  for(let row=0;row<SHELVES.length;row++){
    const [radius,depth,rock]=SHELVES[row]!;
    for(let i=0;i<steps;i++){
      const a=2*Math.PI*i/steps;
      const ridge=Math.sin(a*7)+.5*Math.sin(a*13+.41);
      // Irregular ribs are strongest against the two side walls and taper
      // toward the cut's ends. Preserve the clipped rim and its first seam.
      const fault=(.54*Math.sin(a*5+.91)+.31*Math.cos(a*9-row*.25)+.17*Math.sin(a*17+.19*row))
        * (.54+.46*Math.abs(Math.cos(a)));
      const crumb=row===0?0:.039*ridge;
      const radial=row<2?radius+crumb:Math.min(1.065,radius+crumb+BUTTRESS_DEPTH[row]!*fault);
      const cross=Math.cos(a)*RAVINE_CROSS*radial;
      const along=Math.sin(a)*RAVINE_ALONG*radial;
      const tilt=row===0?0:ridge*(row%2===0?2.0:3.5)+BUTTRESS_DEPTH[row]!*fault*55;
      position(cross,depth+tilt,along,rock,1+.11*ridge,a,row);
      if(row+1===SHELVES.length)continue;
      const l=first+row*steps+i, r=first+row*steps+(i+1)%steps;
      tris.push(l,r,l+steps,r,r+steps,l+steps);
    }
  }
  const floor=xyz.length/3;
  position(0,-91,0,'#8b634d',1);
  for(let i=0;i<steps;i++){
    const edge=first+(SHELVES.length-1)*steps;
    tris.push(edge+i,edge+(i+1)%steps,floor);
  }
}
