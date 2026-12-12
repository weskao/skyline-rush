import { Vector3 } from 'three';

/** Interpolate the two authored triangles of the inland bank, not an idealized heightfield. */
export function coastalInlandBankSampler(start:number,end:number,rows:number,base:ArrayLike<number>){
  const step=(end-start)/(rows-1);
  return (s:number,x:number,dy=0):Vector3=>{
    const j=Math.min(rows-2,Math.max(0,Math.floor((s-start)/step)));
    const t=(s-start-j*step)/step,k=x<25?0:1;
    const f=k===0?(x-15)/10:(x-25)/23;
    const a=(j*4+k)*3,b=a+3,c=a+12,d=c+3;
    const v=(i:number)=>t+f<=1?base[a+i]!*(1-t-f)+base[b+i]!*f+base[c+i]!*t
      :base[d+i]!*(t+f-1)+base[b+i]!*(1-t)+base[c+i]!*(1-f);
    return new Vector3(v(0),v(1)+dy,v(2));
  };
}
