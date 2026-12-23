import * as THREE from 'three';
import { stormlineBankWriter } from './stormline-bank-writer.ts';
import type { RoadSampler } from './stormline-scenery.ts';

/** Metres of street per bay; bays sit on absolute stations, so chunk cuts never move them. */
export const BAY=12;
type Run=readonly [station:number,bays:number,side:1|-1];
// Clear of towers, shelters and neighbouring streets, and never on the inside of a bend, where they would hide the road.
const RUNS:Readonly<Record<string,readonly Run[]>>={
  'downcity-s':[[132,10,1],[276,14,-1],[504,12,1],[672,10,-1],[816,14,1],[1008,12,-1],[1176,10,1]],
  'hairpin-east':[[72,10,1],[288,9,-1],[396,12,1],[588,10,1],[816,14,1],[1008,14,1],[1272,14,-1],[1560,12,1]],
};
const SLAB=new THREE.Color(0x56626b), SOFFIT=new THREE.Color(0x2b343c), EDGE=new THREE.Color(0x7d8a94),
  PIER=new THREE.Color(0x66727b), FOOT=new THREE.Color(0x2c353d), ROOM=new THREE.Color(0x434e57),
  CYAN=new THREE.Color(0x3fc4ea).multiplyScalar(2), AMBER=new THREE.Color(0xff9a2e).multiplyScalar(2.4);
const hash=(n:number)=>{const v=Math.sin(n*91.7+47.3)*43758.5453;return v-Math.floor(v);};

/** Roadside signs hang on the right every 380 m from 170 m. The upper storey stops in front of each one. */
const hidesSign=(s:number,side:number)=>side>0&&((170-s)%380+380)%380<102;

export const stormlineServiceDecks=(id:string)=>(RUNS[id]??[]).flatMap(([start,bays,side])=>
  Array.from({length:bays},(_,i)=>({s:start+i*BAY,side,last:i===bays-1,first:i===0,tall:!hidesSign(start+i*BAY,side)})));

/** Two flat slabs on pier rows with lit service rooms beneath, drawn with the kerb wall. */
export function addStormlineServiceDecks(g:THREE.BufferGeometry,id:string,from:number,to:number,width:number,
  sample:RoadSampler){
  const bays=stormlineServiceDecks(id).filter(({s})=>s>=from&&s<to);
  if(!bays.length)return g;
  const {at,quad,finish}=stormlineBankWriter(g,id,width,sample);
  for(const {s,side,first,last,tall} of bays){
    // Faces: f road side, t top, b underside, 0/1 near and far ends. No street passes behind a deck, so none has a rear.
    const box=(s0:number,s1:number,near:number,far:number,low:number,high:number,faces:string,
      tint:THREE.Color,foot=tint,under=tint)=>{
      const ring=(d:number)=>[at(d,side,near,low),at(d,side,near,high),at(d,side,far,high),at(d,side,far,low)] as const;
      const [a,b,c,d]=ring(s0), [e,f,h,k]=ring(s1);
      if(faces.includes('f'))quad(a,e,f,b,side,foot,tint);
      if(faces.includes('t'))quad(b,f,h,c,side,tint);
      if(faces.includes('b'))quad(d,k,e,a,side,under);
      if(faces.includes('0'))quad(d,a,b,c,side,tint);
      if(faces.includes('1'))quad(e,k,h,f,side,tint);
    };
    const end=s+BAY, ends=(first?'0':'')+(last?'1':'');
    box(s,end,6,16,5.4,6,'ftb'+ends,SLAB,SLAB,SOFFIT);
    box(s,end,6,6.3,6,6.85,'ft'+ends,EDGE);
    if(tall)box(s,end,8.4,16,10.2,10.8,'ftb'+(first||hidesSign(s-BAY,side)?'0':'')+(last||hidesSign(end,side)?'1':''),SLAB,SLAB,SOFFIT);
    box(s+4.8,s+7.2,5.9,6,6.3,6.46,'f',CYAN);
    for(const d of last?[s+.45,end-.45]:[s+.45]){
      box(d-.45,d+.45,6.5,7.5,-.2,5.4,'f01',PIER,FOOT);
      if(tall)box(d-.35,d+.35,8.8,9.6,6,10.2,'f01',PIER);
      box(d-.35,d+.35,6.2,16,4.85,5.4,'fb01',SOFFIT);
    }
    const kind=hash(s*.31+side*17);
    if(kind<.25)continue; // an open bay between the rooms
    box(s,end,11,16,-.2,5.4,'f01',ROOM,FOOT);
    const open=kind<.65?1.2:3.4;
    box(s+6-open,s+6+open,10.7,11,0,kind<.65?2.5:3.1,'ft01',AMBER);
  }
  return finish();
}
