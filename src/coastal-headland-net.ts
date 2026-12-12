import { Color, Vector3 } from 'three';

const PANELS=[3132,3524,3932,4406];
const WIDTH=18, NEAR=18.7, FAR=32.5;
const CABLE=new Color('#a3a499'), EDGE=new Color('#b6b5a6'), ANCHOR=new Color('#ded7bc');

interface MeshParts { points:number[]; indices:number[]; colors:number[]; panels:number[] }

/** The inshore rockfall net is visual hardware only. Sample the actual chunk triangles, not the height function. */
export function coastalHeadlandNet(start:number,end:number,rows:number,base:ArrayLike<number>):MeshParts{
  const points:number[]=[],indices:number[]=[],colors:number[]=[],panels:number[]=[];
  const step=(end-start)/(rows-1);
  const sample=(s:number,x:number,dy:number):Vector3=>{
    const j=Math.min(rows-2,Math.max(0,Math.floor((s-start)/step)));
    const t=(s-start-j*step)/step, k=x<25?0:1;
    const f=k===0?(x-15)/10:(x-25)/23;
    const a=(j*4+k)*3,b=a+3,c=a+12,d=c+3;
    const v=(i:number)=>t+f<=1?base[a+i]!*(1-t-f)+base[b+i]!*f+base[c+i]!*t
      :base[d+i]!*(t+f-1)+base[b+i]!*(1-t)+base[c+i]!*(1-f);
    return new Vector3(v(0),v(1)+dy,v(2));
  };
  const quad=(corners:Vector3[],color:Color)=>{
    const o=points.length/3;
    for(const p of corners){points.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b);}
    indices.push(o,o+1,o+2,o+2,o+1,o+3);
  };
  const strip=(s:number,x:number,t:number,y:number,half:number,c:Color)=>{
    const dist=Math.hypot(t-s,y-x), pieces=Math.ceil(dist/2);
    const ds=(t-s)/pieces,dx=(y-x)/pieces;
    const os=-(y-x)/dist*half,ox=(t-s)/dist*half;
    for(let i=0;i<pieces;i++){
      const a=s+i*ds,b=x+i*dx;
      quad([sample(a+os,b+ox,.126),sample(a-os,b-ox,.126),
        sample(a+ds+os,b+dx+ox,.126),sample(a+ds-os,b+dx-ox,.126)],c);
    }
  };
  for(const s of PANELS){
    if(s-.5<start||s+WIDTH+.5>end)continue;
    panels.push(s);
    for(let k=0;k<=6;k++)strip(s+k*3,NEAR,s+k*3,FAR,k===0||k===6?.17:.101,k===0||k===6?EDGE:CABLE);
    for(let k=0;k<=4;k++)strip(s,NEAR+k*(FAR-NEAR)/4,s+WIDTH,NEAR+k*(FAR-NEAR)/4,k===0||k===4?.17:.101,k===0||k===4?EDGE:CABLE);
    for(const ds of [0,6,12,18])for(const x of [NEAR,FAR]){
      quad([sample(s+ds-.34,x-.34,.16),sample(s+ds-.34,x+.34,.16),
        sample(s+ds+.34,x-.34,.16),sample(s+ds+.34,x+.34,.16)],ANCHOR);
    }
  }
  return {points,indices,colors,panels};
}

