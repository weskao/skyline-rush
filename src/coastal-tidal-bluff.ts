import { MathUtils } from 'three';
import { COASTAL_SEA_LEVEL } from './coastal-waterline.ts';
import { trackFrame } from './track-paths.ts';

const FIRST = 4800, LAST = 6480;
/** Fill the sea-facing underside without modifying the drivable course or the original bank. */
export function appendCoastalTidalBluff(vertices:number[], indices:number[], tints:ArrayLike<number>,
  start:number,end:number,rows:number):number[]{
  if(start<FIRST||end>LAST)return [];
  const colors:number[]=[],base=vertices.length/3;
  for(let row=0;row<rows;row++){
    const distance=MathUtils.lerp(start,end,row/(rows-1)), origin=(row*4+3)*3;
    const x=vertices[origin]!,y=vertices[origin+1]!,z=vertices[origin+2]!;
    const [sx,,sz]=trackFrame('coastal',distance,true).right;
    const taper=MathUtils.smoothstep(Math.min(distance-FIRST,LAST-distance),0,150);
    const toe=MathUtils.lerp(y,Math.min(y-.04,COASTAL_SEA_LEVEL-.9),taper);
    // Separate top vertices preserve the normals and appearance of the existing upper shoreline.
    vertices.push(x,y,z,x+sx*1.1*taper,MathUtils.lerp(y,toe,.48),z+sz*1.1*taper,
      x+sx*2.5*taper,toe,z+sz*2.5*taper);
    const rust=.96+.04*Math.sin(distance*.046);
    for(const shade of [1,.79*rust,.62])for(let c=0;c<3;c++)colors.push(tints[origin+c]!*shade);
    if(row===0)continue;
    const a=base+(row-1)*3,b=a+3;
    indices.push(a,a+1,b,a+1,b+1,b,a+1,a+2,b+1,a+2,b+2,b+1);
  }
  return colors;
}
