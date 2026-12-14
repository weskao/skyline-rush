import { MathUtils } from 'three';
import type { sampleRoute } from '../course-route-frame.ts';

/** The terminal edge stops but the rendered road continues on its tangent.
 * Keep the same sand tiles while clearing the runway and its shoulder of
 * terrain that would put a post-finish camera below the sand surface. */
export function duneFinishClearance(frame: ReturnType<typeof sampleRoute>) {
  const {point,forward,right,width}=frame;
  const projection=forward[0]**2+forward[2]**2 || 1;
  return (x:number,z:number,height:number):number=>{
    const dx=x-point[0], dz=z-point[2];
    const along=(dx*forward[0]+dz*forward[2])/projection;
    if(along<=0||along>420)return height;
    const lateral=Math.abs(dx*right[0]+dz*right[2]);
    const line=width*.5;
    const ease=(1-MathUtils.smoothstep(lateral,line+19,line+49))*MathUtils.smoothstep(along,0,8);
    if(ease<=0)return height;
    const deck=point[1]+forward[1]*along;
    return MathUtils.lerp(height,Math.min(height,deck-.71),ease);
  };
}

