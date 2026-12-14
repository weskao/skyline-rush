import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {classicRoadRoute} from '../../src/classic-road-routes.ts';
import {CLASSIC_ROAD_STEP,CLASSIC_ROAD_HALF,classicRoadBoundaries,createClassicRoadRender} from '../../src/classic-road-render.ts';
import {putInstance,roadRibbon} from '../../src/geometry.ts';
import {RACE_TRACKS} from '../../src/race-tracks.ts';
import {SHORTCUT_TOLERANCE,SHORTCUT_HALF_WIDTH} from '../../src/road-falls.ts';
import {trackRunoutFrame} from '../../src/track-paths.ts';
import {coastBoatPlan,boatPose} from '../../src/coast-boats.ts';
import {COAST_FAR_SLOT_METRES,coastFarWindow,SEA} from '../../src/coast-scenery-glb.ts';
const route=classicRoadRoute('coast'), {length,sections}=RACE_TRACKS.coast, [flight]=sections;
assert.equal(length,5000);
assert.deepEqual(flight,{from:2200,to:2700,type:'shortcut',x:-7.5,altitude:6});
const step=CLASSIC_ROAD_STEP,end=5184,segments=end/step+5;
const pieces={road:new T.Mesh(roadRibbon(segments))};
const make=(n,count)=>pieces[n]=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),count);
for(const n of ['curbs','edgeLines','railLights','tunnelWalls'])make(n,segments*2);
for(const n of ['tunnelRoofs','shortcutDeck','surfaceMarks'])make(n,segments);
make('laneLines',segments*3);
createClassicRoadRender(pieces,segments,putInstance,SHORTCUT_TOLERANCE)
  .update('coast',route,0,sections,false,true);
const g=pieces.road.geometry;
const road={
 positions:Array.from(g.attributes.position.array.slice(5*6)),
 normal:Array.from(g.attributes.normal.array.slice(5*6)),
 uv:Array.from(g.attributes.uv.array.slice(5*4)),
 index:Array.from(g.index.array.slice(5*6),x=>x-10),
};
const bounds=classicRoadBoundaries(sections);
const rowStation=Array.from({length:segments-4},(_,i)=>bounds.get(i*step)??i*step);
assert.equal(rowStation.at(-1),5184);
assert.ok(rowStation.includes(2200)&&rowStation.includes(2700));
assert.equal(road.positions.length/6,rowStation.length);
const mat=new T.Matrix4();
const outMatrices=(part,multiply)=>Array.from({length:(segments-5)*multiply},(_,i)=>{part.getMatrixAt(5*multiply+i,mat);return mat.toArray();});
const matrices={};
for(const [n,m] of [['curbs',2],['edgeLines',2],['laneLines',3],['railLights',2],['shortcutDeck',1]]){
 matrices[n]=outMatrices(pieces[n],m).filter(x=>x[13]>-10);
}
const xyz=(s,l=0,h=0)=>{const [x,z]=route.point(s,l);return [x,h+(route.elevation?.(s)??0),z];};
for(let i=0;i<rowStation.length;i++)for(const [lane,k] of [[-CLASSIC_ROAD_HALF,0],[CLASSIC_ROAD_HALF,1]]){
 const p=xyz(rowStation[i],lane);
 assert.ok(Math.hypot(...p.map((v,j)=>v-road.positions[i*6+k*3+j]))<.0003);
}
let runout=[5000,5030,5095,5180].map(s=>{const p=trackRunoutFrame('coast',s).point;return {s,p:[p.x,p.y,p.z]};});
const runSlope=runout.slice(1).map(x=>Math.hypot(...x.p.map((v,i)=>v-runout[0].p[i])));assert.deepEqual(runSlope,[30,95,180]);
const centre=Array.from({length:129},(_,i)=>xyz(flight.from+(flight.to-flight.from)*i/128,flight.x,flight.altitude));
const gates=[flight.from,flight.to].map(s=>({s,points:[-SHORTCUT_HALF_WIDTH,SHORTCUT_HALF_WIDTH].flatMap(x=>
  [-SHORTCUT_TOLERANCE,SHORTCUT_TOLERANCE].map(y=>xyz(s,flight.x+x,flight.altitude+y)))}));
const first=coastFarWindow(0,'high').first,last=coastFarWindow(5180,'high');const boats=[];
for(let slot=first;slot<last.first+last.count;slot++)for(const [index,b] of coastBoatPlan(slot,route).entries()){
 const start={...boatPose(b,0)};
 const p64=Array.from({length:64},(_,i)=>{const {x,z}=boatPose(b,i*b.period/64);return [x,SEA,z];});
 const end={...boatPose(b,b.period)};
 assert.ok(Math.hypot(start.x-end.x,start.z-end.z)<1e-9);
 boats.push({slot,index,boat:b,start,p64});
}
const finish=[xyz(5000,-CLASSIC_ROAD_HALF),xyz(5000,CLASSIC_ROAD_HALF)];
const out={legend:'Right-handed Three.js coordinates (x east-like, y up, z south-like); native exporter uses [x,-z,y].',
 length,roadExtent:[0,end],curbScope:'actual classic mainline road/paint/curbs, High guide strips; not final textured rail or decal art',rowStation,runout,flight:{...flight,halfWidth:SHORTCUT_HALF_WIDTH,tolerance:SHORTCUT_TOLERANCE,centre,gates},road,matrices,finish,boats,sea:SEA};
writeFileSync(process.argv[2]??'.artifacts/coastal-highway-runtime-data.json',JSON.stringify(out)+'\n');
console.log(JSON.stringify({roadRows:rowStation.length,roadTriangles:road.index.length/3,markerMatrices:Object.fromEntries(Object.entries(matrices).map(([k,v])=>[k,v.length])),runout:runSlope,airGates:gates.map(x=>x.s),boatLoops:boats.length,boatSlots:[first,last.first+last.count-1]}));
