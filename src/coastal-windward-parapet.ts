import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Mesh, type Group } from 'three';
import { trackFrame } from './track-paths.ts';
import { terrainHeight } from './world-tour-terrain-profile.js';

const RUNS=[[3096,3300],[3348,3744],[3828,4032],[4080,4176]] as const;
const STEP=24;
const PROFILE=[
  [15.14,0,'#4b4a44'],[15.19,.81,'#838477'],[15.29,1,'#b5b0a0'],
  [15.98,1,'#a9a795'],[16.11,.82,'#817d72'],[16.42,0,'#484b44'],
] as const;
const PALETTE=PROFILE.map(([, ,c])=>new Color(c));

/** Low storm-wall spans sit on the old seaward rock, entirely outside the road. */
export function windwardCoastalParapet(from:number,to:number){
  const points:number[]=[], colors:number[]=[], faces:number[]=[], rows:{metres:number;start:number}[]=[];
  const width=PROFILE.length;
  for(const [first,last] of RUNS){
    const start=Math.max(first,from), end=Math.min(last,to);
    if(start>=end)continue;
    const positions=[start];
    for(let d=Math.floor(start/STEP+1)*STEP;d<end;d+=STEP)positions.push(d);
    positions.push(end);
    for(const [row,s] of positions.entries()){
      const frame=trackFrame('coastal',s,true);
      const bed=Math.min(...[15.14,16.42].map(x=>terrainHeight('coastal',s,1,x)??-3))-.48;
      const reveal=MathUtils.smoothstep(Math.min(s-first,last-s),0,19);
      const cap=MathUtils.lerp(bed+.17,.56,reveal);
      const offset=points.length/3, mottled=.96+.057*Math.sin(s*.062);
      rows.push({metres:s,start:offset});
      for(const [n,[x,t]] of PROFILE.entries()){
        const y=MathUtils.lerp(bed,cap,t);
        points.push(frame.point.x+x*frame.right[0]+y*frame.up[0],
          frame.point.y+x*frame.right[1]+y*frame.up[1],
          frame.point.z+x*frame.right[2]+y*frame.up[2]);
        const c=PALETTE[n]!;
        colors.push(c.r*mottled,c.g*mottled,c.b*mottled);
        if(row&&n){
          const a=offset-width+n-1,b=a+width;
          faces.push(a,a+1,b,a+1,b+1,b);
        }
      }
      if(s===first||s===last)for(let i=1;i<width-1;i++){
        if(s===first)faces.push(offset,offset+i+1,offset+i);
        else faces.push(offset,offset+i,offset+i+1);
      }
    }
  }
  return {points,colors,faces,rows};
}

/** Append into the original opaque bank upload, including a neutral relief mask. */
export function appendWindwardCoastalParapet(terrain:Group,from:number,to:number){
  const [bank]=terrain.children;
  if(!(bank instanceof Mesh))return;
  const g=bank.geometry, relief=g.getAttribute('coastalRelief');
  if(!g.index||!relief)return;
  const span=windwardCoastalParapet(from,to);
  if(!span.points.length)return;
  const original=g.getAttribute('position'), first=original.count, firstIndex=g.index.count;
  const sideGeometry=new BufferGeometry();
  sideGeometry.setAttribute('position',new Float32BufferAttribute(span.points,3));
  sideGeometry.setIndex(span.faces);sideGeometry.computeVertexNormals();
  g.setAttribute('position',new Float32BufferAttribute([...original.array,...span.points],3));
  g.setAttribute('color',new Float32BufferAttribute([...g.getAttribute('color').array,...span.colors],3));
  g.setAttribute('normal',new Float32BufferAttribute([
    ...g.getAttribute('normal').array,...sideGeometry.getAttribute('normal').array],3));
  const mask=new Float32Array(first+span.points.length/3);
  mask.set(relief.array);
  g.setAttribute('coastalRelief',new Float32BufferAttribute(mask,1));
  g.setIndex([...g.index.array,...span.faces.map(i=>first+i)]);
  g.computeBoundingBox();g.computeBoundingSphere();
  g.userData.coastalWindwardParapet={first,firstIndex,triangles:span.faces.length/3};
  sideGeometry.dispose();
}
