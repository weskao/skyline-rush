import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {BoxGeometry,BufferGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Quaternion,Vector3} from 'three';
const {classicRoadRoute}=await import(pathToFileURL(resolve('src/classic-road-routes.ts')));
const {classicRoadPosition}=await import(pathToFileURL(resolve('src/classic-road-position.ts')));
const {classicRoadBoundaries,CLASSIC_ROAD_STEP,createClassicRoadRender}=await import(pathToFileURL(resolve('src/classic-road-render.ts')));
const {roadRibbon,putInstance}=await import(pathToFileURL(resolve('src/geometry.ts')));
const {createRace,stepRace,SHORTCUT_HALF_WIDTH,SHORTCUT_TOLERANCE}=await import(pathToFileURL(resolve('src/game.js')));
const {createNeonScenery}=await import(pathToFileURL(resolve('src/neon-scenery.ts')));
const {neonChunkPlan,neonChunkWindow,neonSector,NEON_CHUNK_METRES,NEON_LAP,NEON_PIECES,NEON_SECTORS,NEON_TILE}=await import(pathToFileURL(resolve('src/neon-scenery-plan.ts')));
import {initializeNeonFlightChecks,advanceNeonRace} from './atlas-neon-route-pilot-local.mjs';

const revision='5f5849c1efa7d173e2f968f70b9d1f8e39d6b991';
const objectSha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const pins=JSON.parse(await readFile(new URL('source-pins.json',import.meta.url)));
for(const [p,h] of Object.entries(pins))assert.equal(objectSha(await readFile(p)),h,p);
assert.equal(objectSha(await readFile(new URL('atlas-classic-solo.mjs',import.meta.url))),'0b605bbac8032f15b73678e52ae07931c1fb5a2b');
const canonicalAssets={
 city:{glb:'711be09454c40854097934bd777cec9b3207e7dd',blend:'8afa3990fafc5456505290904573d7232d9312b3'},
 landmarks:{glb:'f14c66be350fdb7d9bf96e4b87d9c7fcff96d200',blend:'509152408aca6fbb877f2c30fb830abca751df6d'}
};
const glbRoot=resolve(process.env.NEON_ASSET_PUBLIC??'public');
const glbNodes=new Map(),kits={},meshBounds={};
const vec=ary=>new Vector3(...ary), quat=ary=>new Quaternion(...ary);
for(const [kit,hashes] of Object.entries(canonicalAssets)){
 const path=resolve(glbRoot,'models/neon-'+kit,'neon-'+kit+'.glb'),bytes=await readFile(path);
 assert.equal(objectSha(bytes),hashes.glb,path);assert.equal(bytes.subarray(0,4).toString(),'glTF');
 kits[kit]=path;
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString('utf8'));
 for(const node of json.nodes.filter(n=>n.mesh!=null&&n.name.endsWith('_lod0'))){
   const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],triangles:0};
   const norm={5120:127,5121:255,5122:32767,5123:65535,5125:4294967295,5126:1};
   for(const primitive of json.meshes[node.mesh].primitives){
     assert.ok(!primitive.mode||primitive.mode===4);
     const acc=json.accessors[primitive.attributes.POSITION], scale=acc.normalized?norm[acc.componentType]:1;
     acc.min.forEach((v,i)=>{bounds.min[i]=Math.min(bounds.min[i],acc.normalized?Math.max(-1,v/scale):v);});
     acc.max.forEach((v,i)=>{bounds.max[i]=Math.max(bounds.max[i],v/scale);});
     bounds.triangles+=(primitive.indices===undefined?acc.count:json.accessors[primitive.indices].count)/3;
   }
   meshBounds[node.name]=bounds;
 }
 const parent=new Object3D();
 function node(index,dest){
   const spec=json.nodes[index],o=spec.mesh==null?new Object3D():new Mesh(new BufferGeometry(),new MeshStandardMaterial());
   o.name=spec.name;dest.add(o);
   o.matrixAutoUpdate=false;
   o.matrix=spec.matrix?new Matrix4().fromArray(spec.matrix):new Matrix4().compose(vec(spec.translation??[0,0,0]),quat(spec.rotation??[0,0,0,1]),vec(spec.scale??[1,1,1]));
   for(const i of spec.children??[])node(i,o);
 }
 for(const root of json.scenes[json.scene??0].nodes)node(root,parent);
 parent.updateMatrixWorld(true);
 parent.traverse(o=>{if(o.isMesh)glbNodes.set(o.name,o.matrixWorld.clone());});
 canonicalAssets[kit].runtimePath='public/models/neon-'+kit+'/neon-'+kit+'.glb';
 canonicalAssets[kit].nativePath='assets-src/neon-'+kit+'/neon-'+kit+'.blend';
}
const route=classicRoadRoute('neon'), finish=NEON_LAP, offsets=[30,95,180], last=finish+offsets.at(-1);
const race=createRace('neon',{mode:'classic'}), car=race.player;
race.traffic.length=race.rivals.length=0;
race.phase='racing';
assert.equal(race.seed,2002);assert.equal(race.length,finish);
const sections=race.sections;

const segments=120, box=new BoxGeometry();
const pool=(count,opacity=1)=>new InstancedMesh(box, new MeshBasicMaterial({opacity,transparent:opacity<1,depthWrite:opacity===1}),count);
const meshes={road:new Mesh(roadRibbon(segments),new MeshStandardMaterial()),laneLines:pool(segments*3),curbs:pool(segments*2),
 edgeLines:pool(segments*2),railLights:pool(segments*2),tunnelRoofs:pool(segments),tunnelWalls:pool(segments*2),
 shortcutDeck:pool(segments,.28),surfaceMarks:pool(segments)};
const pavement=createClassicRoadRender(meshes,segments,putInstance,SHORTCUT_TOLERANCE);
const snaps=classicRoadBoundaries(sections),step=CLASSIC_ROAD_STEP;
const rows=[], guides=[];
const extract=new Matrix4(), transform=new Matrix4(),position=new Vector3(),scale=new Vector3(),axis=new Vector3(0,1,0),rotation=new Quaternion();
let currentTile=NaN;
for(let nominal=0;nominal<=Math.ceil(last/step)*step;nominal+=step){
 const tile=Math.floor(nominal/(step*100))*step*100;
 if(currentTile!==tile){
   pavement.update('neon',route,tile,sections,false,true);
   currentTile=tile;
 }
 const row=(nominal-tile)/step+5,station=snaps.get(nominal)??nominal;
 const {position:p,normal:n}=meshes.road.geometry.attributes;
 const off=meshes.road.position;
 const [x,z]=route.point(station);
 const xyz=[0,1].flatMap(j=>[p.getX(row*2+j)+off.x+route.point(tile)[0],p.getY(row*2+j)+off.y,p.getZ(row*2+j)+off.z+route.point(tile)[1]]);
 assert.ok(Math.abs((xyz[0]+xyz[3])/2-x)<.0002&&Math.abs((xyz[2]+xyz[5])/2-z)<.0002);
 rows.push({station,xyz,normal:[n.getX(row*2),n.getY(row*2),n.getZ(row*2)]});
 meshes.shortcutDeck.getMatrixAt(row,extract);
 const p0=position.setFromMatrixPosition(extract);
 if(p0.y>-100){
   p0.x+=off.x+route.point(tile)[0];p0.z+=off.z+route.point(tile)[1];extract.setPosition(p0);
   const section=sections.find(s=>s.type==='shortcut'&&station>=s.from&&station<s.to);
   assert.ok(section,station);
   guides.push({station,section:section.from,matrix:extract.toArray()});
 }
}
const world=(d,x=0,y=0)=>classicRoadPosition(route,d,x,y,0);
const raceMarks=initializeNeonFlightChecks(race,true),flightTrace=new Map(raceMarks.map(s=>[s.from,[]]));
for(let tick=0;tick<13000&&race.phase==='racing';tick++){
 const prior=car.distance;
 advanceNeonRace(race,raceMarks,stepRace);
 for(const s of raceMarks)if(car.distance>=s.from-140&&prior<s.to+155&&(tick%3===0||car.inShortcut&&flightTrace.get(s.from).length===0))
   flightTrace.get(s.from).push({tick,station:car.distance,lateral:car.x,altitude:car.altitude,inside:!!car.inShortcut,xyz:world(car.distance,car.x,car.altitude)});
}
assert.equal(race.phase,'finished'); assert.equal(car.distance,finish); assert.equal(car.collisions,0); assert.equal(car.falls,0);
for(const s of raceMarks)assert.ok(Math.abs(s.metres-(s.to-s.from))<3&&s.minAltitude>=s.altitude&&s.landingAt>s.to);
const runoutWitness=JSON.parse(await readFile(new URL('published-runout-witness.json',import.meta.url)));
const runout=runoutWitness.rows.map(({after,actual,deckDistance,wheels,hits,coverage})=>{
 assert.ok(Number.isFinite(deckDistance)&&Math.abs(deckDistance-1)<.05&&wheels===4&&hits.length===0&&coverage.missing===0);
 return {after,station:finish+after,xyz:actual,deckDistance};
});
assert.deepEqual(runout.map(r=>r.after),offsets);

const scene=new Object3D(), neon=createNeonScenery(scene);
neon.update(route,0,'high'); // get exact runtime terrain geometry
const terrain=neon.group.getObjectByName('Neon ground').geometry;
const ground={xyz:Array.from(terrain.attributes.position.array),triangles:Array.from(terrain.index.array),uv:Array.from(terrain.attributes.uv.array)};
// Authored finite-map placement is independent of window after LOD selection. Pure high-detail placement
// is reconstructed using the exact production pose formula, then checked against every High runtime window.
const placementByChunk=new Map();
const matrix=new Matrix4();
let skipped=0;
const bySector={};
for(let chunk=-1;chunk<91;chunk++){
 const stage=[];
 for(const entry of neonChunkPlan(chunk)){
   const d=chunk*NEON_CHUNK_METRES+entry.along;
   const tiled=entry.span===undefined?undefined:NEON_TILE[entry.piece];
   if(tiled){
     const [ax,az]=route.point(d-entry.span/2,entry.offset),[bx,bz]=route.point(d+entry.span/2,entry.offset);
     const stretch=Math.hypot(bx-ax,bz-az)/tiled.length;
     position.set((ax+bx)/2,entry.y,(az+bz)/2);rotation.setFromAxisAngle(axis,entry.yaw-Math.atan2(bx-ax,az-bz));
     scale.set(tiled.axis==='x'?stretch:1,1,tiled.axis==='z'?stretch:1);
   }else{
     const [x,z]=route.point(d,entry.offset);
     if(Math.abs(entry.offset)>100&&route.offset(x,z,64)<64){skipped++;continue;}
     position.set(x,entry.y,z);rotation.setFromAxisAngle(axis,entry.yaw-route.heading(d));scale.setScalar(entry.scale??1);
   }
   const lap=((d%finish)+finish)%finish, sector=NEON_SECTORS.findLast(([f])=>lap>=f)[1];
   if(chunk>=0&&chunk<83)bySector[sector]=(bySector[sector]??0)+1;
   transform.compose(position,rotation,scale);
   const node=entry.piece+'_lod0',meshLocal=glbNodes.get(node);assert.ok(meshLocal,node);
   const spec=NEON_PIECES[entry.piece];
   const far=spec.far?matrix.multiplyMatrices(transform,glbNodes.get(entry.piece+'_lod'+(spec.lods-1))).toArray():null;
   stage.push({node,kit:spec.kit,piece:entry.piece,sector,artSector:neonSector(d),station:d,offset:entry.offset,near:spec.near,
     matrix:matrix.multiplyMatrices(transform,meshLocal).toArray(),far});
 }
 placementByChunk.set(chunk,stage);
}
const rootByKit={};
for(const [kit,path] of Object.entries(kits)){
 const data=await readFile(path),g=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString('utf8'));
 const root=new Object3D();
 for(const n of g.nodes.filter(n=>n.mesh!=null)){
   const obj=new Mesh(new BufferGeometry(),new MeshStandardMaterial());
   obj.name=n.name;obj.matrixAutoUpdate=false;obj.matrix=glbNodes.get(n.name);root.add(obj);
 }
 rootByKit[kit]=root;
 neon.attachKit(kit,root);
}
let comparedMatrices=0;
for(let chunk=0;chunk<83;chunk++){
 const d=(chunk+.5)*NEON_CHUNK_METRES;
 neon.update(route,d,'high');
 const {first,count}=neonChunkWindow(d,'high'),expected=new Map();
 for(let n=first;n<first+count;n++)for(const p of placementByChunk.get(n)){
   const band=n-first-1<=p.near?'near':'far';
   const a=band==='near'?p.matrix:p.far;
   if(!a)continue;
   const key=p.piece+':'+band;
   if(!expected.has(key))expected.set(key,[]);
   expected.get(key).push(a);
 }
 for(const o of neon.group.children.filter(o=>o.isInstancedMesh)){
   const list=expected.get(o.name)??[];
   assert.equal(o.count,list.length,o.name+': count at chunk '+chunk);
   list.forEach((target,i)=>{
     o.getMatrixAt(i,extract);
     assert.ok(extract.elements.every((x,j)=>Math.abs(x-target[j])<.001),o.name+': matrix at chunk '+chunk+' #'+i);
     comparedMatrices++;
   });
 }
}
const placements=[...placementByChunk].filter(([n])=>n>=0&&n<83).flatMap(([,placed])=>placed).map(({far,near,...r})=>r);
assert.equal(rows.length,850);assert.ok(placements.length>1200&&comparedMatrices>9000);
const report={revision,finish,sections,sectors:NEON_SECTORS,assets:canonicalAssets,kits,pins,
  anchors:[...NEON_SECTORS.map(([station])=>station),finish].map(station=>({station,xyz:world(station)})),
  meshBounds,
  scope:'Editable High LOD0 authoring layout; no collision data, runtime rendering, or replacement masters.',
  road:{rows,step,uvMetres:24},guides,ground,placements,
  physical:{halfWidth:SHORTCUT_HALF_WIDTH,tolerance:SHORTCUT_TOLERANCE,
    flight:raceMarks.map(s=>({...s,trace:flightTrace.get(s.from)})),runout},
  checks:{bySector,comparedMatrices,rows:rows.length,placements:placements.length,skipped,guideBlocks:guides.length,groundTriangles:ground.triangles.length/3}};
await writeFile(process.argv[2],JSON.stringify(report));
console.log(JSON.stringify(report.checks,null,2));
