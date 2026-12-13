import { FROSTBITE_TRACK, frostbiteFrame } from './frostbite-race.ts';

const END = FROSTBITE_TRACK.length;
const LANDSCAPE = [
  [10460,-105,112,39,16], [11480,107,145,42,19], [12690,-105,138,39,17],
  [13438,110,133,38,18], [13855,-98,154,39,15],
  [14195,108,144,41,19], [14510,-103,147,44,16],
].map(([metres,lane,length,width,rise],i)=>{
  const f=frostbiteFrame(Math.min(END,metres)), extra=Math.max(0,metres-END);
  const {right,forward}=f;
  return { x:f.point.x+lane*right[0]+extra*forward[0],
    z:f.point.z+lane*right[2]+extra*forward[2], right, forward, length, width, rise, i };
});

/** Broad banks reshape the already-rendered snow tile. The world-space
 * envelopes have a flat zero outside the drift, including on tile joins. */
export function frostbiteBasinDrift(x:number,z:number): number {
  if (x<3200 || z>-4340) return 0;
  let raise=0;
  for (const bank of LANDSCAPE) {
    const dx=x-bank.x,dz=z-bank.z;
    if (Math.abs(dx)+Math.abs(dz)>bank.length*1.6) continue;
    const along=(dx*bank.forward[0]+dz*bank.forward[2])/bank.length;
    const across=(dx*bank.right[0]+dz*bank.right[2])/bank.width;
    const r=along*along+across*across;
    if(r>=1)continue;
    const envelope=1-r;
    const windEdge=.78+.22*Math.cos(along*13+bank.i*.31+across*.7);
    raise=Math.max(raise,bank.rise*envelope*envelope*windEdge);
  }
  return raise;
}
