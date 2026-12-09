import { MathUtils } from 'three';

const START = 6650, FINISH_BUFFER = 10520;
const envelope = (station: number) => MathUtils.smoothstep(Math.min(station-START,FINISH_BUFFER-station),0,260);
const LEE = [0,2.3,7,12];
const SHORE = [0,1.1,5.2,14];
const VEGETATION = [1.14,1.13,.70], EXPOSED = [1.55,1.34,.89];

/** Shape the original terrain rings, preserving the road-side vertex.
 * Rounded crests continue past the timing line within the existing runoff. */
export function coastalBayRise(station:number,side:number,ring:number): number {
  const weight=envelope(station);
  if(!weight || ring===0)return 0;
  const swell=.77+.18*Math.cos(station*.014+ring*.84+side)+.09*Math.sin(station*.026-side);
  return (side<0?LEE[ring]:SHORE[ring])*weight*swell;
}

/** Ochre grass and pockets of exposed sand, baked into the existing shore colors. */
export function coastalBayColor(station:number,side:number,ring:number,channel:number): number {
  const weight=envelope(station);
  if(!weight || ring===0)return 1;
  const salt=MathUtils.smoothstep(Math.cos(station*.019+ring*.98+side),-.3,.8);
  return MathUtils.lerp(1,MathUtils.lerp(VEGETATION[channel],EXPOSED[channel],salt),weight*(ring===1?.53:1));
}
