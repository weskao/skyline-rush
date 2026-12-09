import { Float32BufferAttribute, MathUtils } from 'three';
import { coastalBayColor } from './coastal-sheltered-bay.ts';

const FIRST = 2900, LAST = 4700;
const ramp = (station:number) => MathUtils.smoothstep(Math.min(station-FIRST,LAST-station),0,155);
const UPLAND = [0,22,20,8], SEAWARD = [0,-22,-19,-5];

export function coastalHeadlandRise(station:number,side:number,ring:number): number {
  const effect = ramp(station);
  if (!effect || ring===0) return 0;
  const fold = .94 + .15 * Math.sin(station*.017+ring*2) + .06 * Math.sin(station*.033-side);
  return (side<0?UPLAND[ring]:SEAWARD[ring]) * effect * fold;
}

/** Piedmont and face colors go on the original sea-edge triangles. Sampling
 * absolute station keeps low/high meshes and separately streamed tiles in phase. */
export function coastalHeadlandTints(start:number,end:number,side:number,rows:number): Float32BufferAttribute {
  const colors = new Float32Array(rows*4*3);
  for(let row=0;row<rows;row++){
    const s=start+(end-start)*row/(rows-1), amount=ramp(s);
    for(let ring=0;ring<4;ring++){
      const seam=MathUtils.smoothstep(Math.sin(s*.041-ring*1.55+side*.6),.47,.92);
      const streak=(.84+.23*Math.sin(s*.049+ring*2.01)+.12*Math.sin(s*.091+ring*.61))
        *(1-.51*seam);
      const shoulder=ring===0?.24:1;
      const fogSalt=MathUtils.smoothstep(Math.sin(s*.017-ring*1.45),.1,.84);
      const paint=side<0 ? [1.40,.99,.70] : [.72,.86,.89];
      const j=(row*4+ring)*3;
      for(let c=0;c<3;c++){
        const shade = paint[c] * streak + fogSalt * (ring===0?.18:side<0?.22:.34);
        colors[j+c]=MathUtils.lerp(1,shade,amount*shoulder)*coastalBayColor(s,side,ring,c);
      }
    }
  }
  return new Float32BufferAttribute(colors,3);
}
