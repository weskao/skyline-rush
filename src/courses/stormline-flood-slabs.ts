import * as THREE from 'three';
import { stormlineBankWriter } from './stormline-bank-writer.ts';
import { stormlineRoadLength } from './stormline-course-graph.ts';
import type { RoadSampler } from './stormline-scenery.ts';

// Battered concrete behind the kerb wall, amber lamps in that wall: both sides after the flood channel. Beside the
// channel only the right, under the bridge; no kerb wall there, so each (longer) panel carries its own lamp.
const EDGES:Readonly<Record<string,{sides:readonly number[];panel:number;lampInPanel?:boolean}>>={
  'flood-street':{sides:[1],panel:24,lampInPanel:true},'hairpin-west':{sides:[1,-1],panel:12},'north-arterial':{sides:[1,-1],panel:12},
};
const LAMP=24, END=60; // the tall bank stops short of a street end, so the next street stays in view
const FRONT=new THREE.Color(0x66727b), WET=new THREE.Color(0x2c353d), CAP=new THREE.Color(0x8d99a2),
  DARK=new THREE.Color(0x303a43), AMBER=new THREE.Color(0xff9a2e).multiplyScalar(4);
const hash=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

/** Appends the bank to a mesh that is already drawn. Panels sit on absolute stations, so chunk cuts never move them. */
export function addStormlineFloodSlabs(g:THREE.BufferGeometry,id:string,from:number,to:number,width:number,
  sample:RoadSampler){
  const street=EDGES[id];
  if(!street)return g;
  const {sides,panel:PANEL,lampInPanel}=street;
  const length=stormlineRoadLength(id);
  const {at,quad,finish}=stormlineBankWriter(g,id,width,sample);
  for(const side of sides){
    const lamp=(s:number,low:number,high:number,y:number)=>quad(at(s-.45,side,low,y),at(s+.45,side,low,y),
      at(s+.45,side,high,y+.22),at(s-.45,side,high,y+.22),side,AMBER);
    for(let i=Math.ceil(from/PANEL);i*PANEL<to;i++){
      const s=i*PANEL, r=hash(i+side*57);
      // The right bank is the tall retaining wall; the left one stays below the eye, on the inside of the bends.
      const open=side>0 ? i%17>12 : i%9>4;
      if(open||s<PANEL||s+PANEL>length-END)continue;
      const foot=side>0?2.2:4.4, height=side>0?3.5+r*1.1:1.25+r*.35, lean=height*.5;
      const start=s+.3, end=s+PANEL-.3, back=foot+lean+.9;
      const ring=(d:number)=>[at(d,side,foot,-.2),at(d,side,foot+lean,height),at(d,side,back,height),
        at(d,side,back,-.2)] as const;
      const [a,b,c,d]=ring(start), [e,f,h,k]=ring(end);
      const front=FRONT.clone().multiplyScalar(.86+r*.28);
      quad(a,e,f,b,side,WET,front);
      quad(b,f,h,c,side,CAP);
      quad(c,h,k,d,side,DARK);
      quad(d,a,b,c,side,DARK,front);
      quad(e,k,h,f,side,DARK,front);
      if(lampInPanel){
        const face=(y:number)=>foot+lean*(y+.2)/(height+.2)-.03;
        lamp(s+PANEL/2,face(.8),face(1.02),.8);
      }
    }
    if(!lampInPanel)for(let i=Math.ceil(from/LAMP);i*LAMP<to;i++){
      const s=i*LAMP+6;
      if(s>length-12)continue;
      lamp(s,.02,.02,.3);
    }
  }
  return finish();
}
