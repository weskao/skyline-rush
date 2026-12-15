import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FROSTBITE_TRACK, frostbiteFrame } from './frostbite-race.ts';

const END=FROSTBITE_TRACK.length;
const FINAL=frostbiteFrame(END);
const GROUPS=[[10550,1],[11310,-1],[12220,1],[13060,-1],[13675,1],[13885,-1],[14225,1]] as const;
const FOREGROUND=[[11895,-1],[11970,1]] as const;
const INK=['#94d5ee','#65a8c8','#79bed9','#a4dff4','#48a0c6'].map(x=>new Color(x));
const SNOW=new Color('#e2f4fb'), DENSE_ICE=new Color('#2b668b');
const f=(s:number)=>{
  if(s<=END)return frostbiteFrame(s);
  const {point,forward}=FINAL,extra=s-END;
  return {...FINAL,point:{x:point.x+forward[0]*extra,y:point.y+forward[1]*extra,z:point.z+forward[2]*extra}};
};
type Ground=(x:number,z:number,fallbackY:number)=>number;
type Tile={positions:number[];colors:number[];indices:number[]};

/** Low, translucent-looking opaque ice blocks set into the final basin, in terrain tile space. */
export function buildFrostbiteBasinIce(tile:number,ground:Ground,foreground=false){
  const tiles=new Map<string,Tile>(), road=[];
  for(let s=0;s<=END+900;s+=8)road.push(f(s).point);
  const paint=new Color();
  for(const [g,[anchor,side]] of (foreground?FOREGROUND:GROUPS).entries())for(let i=0;i<5;i++){
    const s=anchor-28+i*14+Math.sin(g*9+i*2)*4;
    const {point,right,forward}=f(s), lateral=side*(36+(i%3)*7);
    const cx=point.x+right[0]*lateral, cz=point.z+right[2]*lateral;
    const width=4.7+(i%3)*1.2, length=4.4+(i%4)*1.25, rise=(foreground?6.0:2.0)+((g*7+i*3)%8)*.59;
    if(road.some(p=>(p.x-cx)**2+(p.z-cz)**2<(20+Math.max(width,length)*1.25)**2))continue;
    const key=Math.floor(cx/tile)+','+Math.floor(cz/tile), base=ground(cx,cz,point.y);
    const bucket=tiles.get(key)??{positions:[],colors:[],indices:[]};
    tiles.set(key,bucket);
    const first=bucket.positions.length/3;
    for(const [row,[scale,lift]] of [[1,-1.45],[.83,rise*.49],[.49,rise]].entries())for(let k=0;k<5;k++){
      const a=(k+(i+g)*.19+row*.07)*Math.PI*2/5;
      const lx=Math.cos(a)*width*scale+row*.72*side, lz=Math.sin(a)*length*scale+row*.3;
      const x=cx+right[0]*lx+forward[0]*lz,z=cz+right[2]*lx+forward[2]*lz;
      const y=(row?base:ground(x,z,point.y))+lift+Math.sin(k*1.4+g*.9)*.38*(row?1:0);
      bucket.positions.push(x,y,z);
      paint.copy(INK[(k+i+g)%INK.length]!).lerp(SNOW,row===2?(foreground?.49:.72):row===1?.1:.35);
      // Approach-facing cuts show a dense blue middle band beneath the snow cap.
      // Leave the base, cap and every non-foreground bank unchanged.
      if(foreground&&row===1)paint.lerp(DENSE_ICE,.84*Math.max(0,-Math.sin(a),-.55*side*Math.cos(a)));
      paint.toArray(bucket.colors,bucket.colors.length);
    }
    for(let row=0;row<2;row++)for(let k=0;k<5;k++){
      const a=first+row*5+k,b=first+row*5+(k+1)%5;
      bucket.indices.push(a,b,b+5,a,b+5,a+5);
    }
    for(let k=1;k<4;k++)bucket.indices.push(first+10,first+k+10,first+k+11);
  }
  return new Map([...tiles].map(([key,b])=>{
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(b.positions,3));
    g.setAttribute('color',new Float32BufferAttribute(b.colors,3));
    g.setAttribute('uv',new BufferAttribute(new Float32Array(b.positions.length/3*2),2));
    g.setIndex(b.indices);g.computeVertexNormals();
    return [key,g] as const;
  }));
}

export function bakeFrostbiteBasinIce(ground:BufferGeometry, detail:BufferGeometry, foreground=false):BufferGeometry {
  const g=mergeGeometries([ground,detail])!;
  g.userData={...ground.userData,[foreground?'basinForegroundStart':'basinIceFirstVertex']:ground.getAttribute('position').count};
  ground.dispose();detail.dispose();
  return g;
}
