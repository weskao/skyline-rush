import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,unlink,mkdir} from 'node:fs/promises';
import { Scene,Object3D,Matrix4,Vector3,Quaternion } from 'three';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const repo=resolve(process.env.ATLAS_SPIRAL_REPO_ROOT??process.cwd());
const resolveRepo=p=>resolve(repo,p);
const load=p=>import(pathToFileURL(resolveRepo(p)).href);
const { SKY_LENGTH, SKY_JUMPS, SKY_SPIRAL, skyFrame, skyGapAt, skyPoint, skyTowerOrigin }=await load('src/sky-track.ts');
const { raceTrack }=await load('src/race-tracks.ts');
const { ROAD_UV_METRES,ROAD_UV_PERIOD }=await load('src/geometry.ts');
const { createRace,stepRace,SHORTCUT_HALF_WIDTH,SHORTCUT_TOLERANCE }=await load('src/game.js');
import { markSpiralGaps,noteSpiralGap,skySpiralSoloInput,spiralMainGaps } from './spiral-solo-pilot.mjs';
import { seedAtlasPageRng } from './atlas-rng.mjs';
const { spiralSceneryPlan }=await load('src/spiral-scenery-plan.ts');
const { SPIRAL_MODELS }=await load('src/model-manifest-spiral.ts');
import { spiralRuntimeBounds } from './read-runtime-bounds.mjs';

const output=resolveRepo(process.env.ATLAS_SPIRAL_OUTPUT_FILE??'assets-src/track-atlas-spiral/sky-spiral-route-layout-runtime.json');
const rendererPins=new Set(['src/sky-scene.js','src/sky-gap-rail-paint.ts']);
const canonicalGLB='public/models/spiral-landmarks/spiral-landmarks.glb';
export const sourcePins={
  'src/sky-scene.js':'b31b437ecd822121aaa351f7b22ae73e71ee2f22',
  'src/sky-gap-rail-paint.ts':'58bb16c7d7567c6898d1d7155e4884d5d5a15c58',
  'src/sky-track.ts':'92f812b270988542c3721b6e18cce75fb64c5f7f',
  'src/track-profile-road.ts':'efe5be2b572d0990c28c8439ecf8e90b5a9701d0',
  'src/race-tracks.ts':'f1019d5cea3683cc4a1e43c7d33f0177078b80c9',
  'src/track-paths.ts':'d7a4495f16dc88b4f09e91962f2746e2f07763b1',
  'src/game.js':'4f8f9dc1e8dbf974ff2410187bc7223e19530552',
  'src/road-falls.ts':'f0f0d7c1c472fe96fae799e40dc2e94f3a06ccb0',
  'src/geometry.ts':'c9a8500f15dd928e14c61e7d02dc51a3c89f5938',
  'src/model-manifest-spiral.ts':'eec576e7f5a9399927cf07f442bbfdd64d2116d5',
  'src/spiral-scenery-plan.ts':'8e2d9bcc3982e583556cc56c65e32742a621c5bb',
  'src/spiral-scenery.ts':'931393bee9cc7bca575cf321016b61e8bf43a0fb',
  'docs/designs/3d-pipeline/track-profiles/route-designs.json':'2589ff90ca3b4b2a0de444b5834278460f5c21bb',
  [canonicalGLB]:'68bcd8c0d7e2ca5c82e24bc2b62f5b9a4690ffe9'
};
// Optional input overrides never change the canonical paths recorded in the export.
const rendererSource=process.env.ATLAS_SPIRAL_STAGE_SOURCE_DIR??'src';
const glbFile=process.env.ATLAS_SPIRAL_LANDMARK_GLB??canonicalGLB;
const locate=(p)=>resolveRepo(rendererPins.has(p)?rendererSource+'/'+p.split('/').at(-1):
  p===canonicalGLB?glbFile:p);
const sha=(b)=>createHash('sha256').update(b).digest('hex');
const check=async (path,expected)=>{
  const b=await readFile(locate(path));
  const digest=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  assert.equal(digest,expected,path+' pinned Git blob mismatch');
  return b;
};
for(const [path,hash] of Object.entries(sourcePins))await check(path,hash);
const asset=SPIRAL_MODELS['spiral-landmarks'];
const manifestGLB=await readFile(resolveRepo(glbFile));
assert.equal(sha(manifestGLB),asset.glb.sha256);
const masterFile=process.env.ATLAS_SPIRAL_LANDMARK_MASTER??asset.source.master;
const master=await readFile(resolveRepo(masterFile)).catch(e=>e.code==='ENOENT'?null:Promise.reject(e));
if(master)assert.equal(sha(master),asset.source.masterSha256,'Native landmark master differs from manifest');
let createSkyScene;
if(rendererSource==='src'){
  ({createSkyScene}=await load('src/sky-scene.js'));
}else{
  // Optional reproduction in an isolated staging checkout keeping its active renderer separate.
  const skyTemp='src/.spiral-editable-source-'+process.pid+'.mjs';
  const railTemp='src/.spiral-editable-rail-'+process.pid+'.ts';
  const wrote=[];
  try{
    const bg=await readFile(resolveRepo(rendererSource+'/sky-scene.js'),'utf8');
    await writeFile(resolveRepo(skyTemp),bg.replace('./sky-gap-rail-paint.ts','./'+railTemp.split('/').at(-1)),{flag:'wx'});wrote.push(skyTemp);
    await writeFile(resolveRepo(railTemp),await readFile(resolveRepo(rendererSource+'/sky-gap-rail-paint.ts')),{flag:'wx'});wrote.push(railTemp);
    ({createSkyScene}=await load(skyTemp));
  }finally{for(const r of wrote)await unlink(resolveRepo(r));}
}

const id='spiral', track=raceTrack(id), end=10180, step=10, half=12;
assert.equal(track.length,10000); assert.equal(track.length,SKY_LENGTH);
const jumps=SKY_JUMPS.map(j=>({...j,span:j.gapTo-j.gapFrom}));
const rowMap=new Map(jumps.flatMap(j=>[j.rampFrom,j.gapFrom,j.gapTo].map(m=>[Math.round(m/step)*step,m])));
const actualRow=m=>rowMap.get(m)??m;
const at=(f,x=0,y=0)=>[f.point.x+f.right[0]*x+f.up[0]*y,f.point.y+f.right[1]*x+f.up[1]*y,f.point.z+f.right[2]*x+f.up[2]*y];
const pointVec=p=>[p.x,p.y,p.z];
const material={previewColor:'#4b5563',baseFallback:'#202b42',metalness:.13,roughness:.70};
const scene=new Scene(), sky=createSkyScene(scene), raw=sky.parts.road.geometry;
const rows=new Map(), cells=new Map();
let overlaps=0;
for(const witness of [0,1400,2800,4200,5600,7000,8400,9800,10180]){
  sky.update(witness,'high',false);
  const pos=raw.getAttribute('position'), norm=raw.getAttribute('normal'), uv=raw.getAttribute('uv'), idx=raw.index.array;
  const start=Math.max(0,Math.floor((witness-140)/step)*step);
  assert.deepEqual(sky.parts.road.position.toArray(),pointVec(skyPoint(witness)).map(x=>x===0?-0:-x));
  for(let i=0;i<=180;i++){
    const origin=start+i*step,s=actualRow(origin);
    if(s>end)break;
    const frame=skyFrame(s,s>SKY_LENGTH), v=i*2;
    const xyz=[...pos.array.slice(v*3,v*3+3),...pos.array.slice(v*3+3,v*3+6)];
    const n=[...norm.array.slice(v*3,v*3+3)];
    assert.deepEqual(xyz,[...at(frame,-half),...at(frame,half)].map(Math.fround),'exact renderer row at '+s);
    assert.deepEqual(n,frame.up.map(Math.fround));
    assert.equal(uv.getX(v),0);assert.equal(uv.getX(v+1),1);
    assert.equal(uv.getY(v),Math.fround((s-Math.floor(start/ROAD_UV_PERIOD)*ROAD_UV_PERIOD)/ROAD_UV_METRES));
    if(rows.has(s)){assert.deepEqual(rows.get(s),{s,xyz,n,bank:frame.bank});overlaps++;}
    rows.set(s,{s,xyz,n,bank:frame.bank});
    if(i===180)continue;
    const t=actualRow(origin+step);
    if(t>end)continue;
    const triangles=Array.from(idx.slice(i*6,i*6+6),x=>x-v);
    const absent=skyGapAt((s+t)/2);
    assert.deepEqual(triangles,absent?[0,0,0,0,0,0]:[0,1,2,1,3,2],s+' triangle coverage');
    if(cells.has(s))assert.deepEqual(cells.get(s),{s,t,absent,triangles});
    cells.set(s,{s,t,absent,triangles});
  }
}
const sorted=[...cells.values()].sort((a,b)=>a.s-b.s);
assert.equal(sorted[0].s,0);assert.equal(sorted.at(-1).t,end);
assert.ok(sorted.every((x,i)=>i===0||x.s===sorted[i-1].t));
const absent=sorted.filter(c=>c.absent);
assert.equal(absent.reduce((sum,c)=>sum+c.t-c.s,0),495);
for(const j of jumps){
  const gap=absent.filter(c=>c.s>=j.gapFrom&&c.t<=j.gapTo);
  assert.equal(gap[0].s,j.gapFrom);assert.equal(gap.at(-1).t,j.gapTo);
}
const ranges=[[0,4720],[4880,5625],[5790,6430],[6600,10000],[10000,10180]];
const decks=ranges.map(([from,to],i)=>{
  const run=sorted.filter(c=>c.s>=from&&c.t<=to), stations=[...run.map(x=>x.s),to];
  assert.ok(run.every(c=>!c.absent));
  const points=stations.map(s=>rows.get(s));
  return {name:i===4?'Runout | measured +180m, not a new finish':'Main asphalt | sector '+(i+1),
    from,to,rows:points,triangles:run.flatMap((x,j)=>x.triangles.map(v=>v+2*j))};
});
assert.equal(decks.reduce((sum,d)=>sum+d.triangles.length/3,0),sorted.filter(x=>!x.absent).length*2);
let chord=0,previous=pointVec(skyPoint(0));
for(let i=1;i<=SKY_LENGTH;i++){
  const now=pointVec(skyPoint(i));
  chord+=Math.hypot(...now.map((v,j)=>v-previous[j]));previous=now;
}
const section=track.sections.find(s=>s.type==='shortcut');
assert.equal(section.to-section.from,500);
assert.equal(section.deck,undefined,'must be flight, never asphalt');
assert.equal(section.x,-7.5);assert.equal(section.altitude,6);
const frameAt=s=>skyFrame(s,s>SKY_LENGTH);
const guides=[];
const sample=(from,to,step=10)=>Array.from({length:1+Math.ceil((to-from)/step)},(_,i)=>Math.min(to,from+i*step));
const curve=(label,stations,x,y)=>({label,points:stations.map(s=>({s,xyz:at(frameAt(s),x,y)}))});
const air=sample(section.from,section.to,5);
guides.push(curve('Flight option | authored centre, not pavement',air,section.x,section.altitude));
for(const [corner,lateral,vertical] of [['lower left',-1,-1],['upper right',1,1],['lower right',1,-1],['upper left',-1,1]])
  guides.push(curve('Flight tolerance | '+corner,air,section.x+lateral*SHORTCUT_HALF_WIDTH,section.altitude+vertical*SHORTCUT_TOLERANCE));
for(const deck of decks)guides.push(curve(deck.name+' | station centreline',deck.rows.map(r=>r.s),0,0));
for(const [i,j] of jumps.entries())guides.push(curve('Mandatory gap '+(i+1)+' | reference axis only, no surface',sample(j.gapFrom,j.gapTo),0,0));

const oldRandom=Math.random;
let physics,actualFlight=[];
try{
  seedAtlasPageRng(12345);
  const race=createRace(id,{mode:'classic'});race.phase='racing';race.traffic.length=0;race.rivals.length=0;
  const car=race.player,gaps=spiralMainGaps(race.sections),telemetry=markSpiralGaps(gaps);
  let covered=0;
  for(let i=0;i<16000&&race.phase==='racing'&&!car.recovery;i++){
    const distance=car.distance;
    stepRace(race,skySpiralSoloInput(car,gaps,section),1/60);
    noteSpiralGap(telemetry,distance,car);
    if(car.inShortcut){
      covered+=car.distance-distance;
      actualFlight.push({s:car.distance,lane:car.x,altitude:car.altitude,elapsed:race.elapsed,
        xyz:at(frameAt(car.distance),car.x,car.altitude)});
    }
  }
  assert.equal(race.phase,'finished');assert.equal(car.distance,10000);
  assert.equal(car.falls,0);assert.equal(car.collisions,0);
  assert.ok(Math.abs(covered-500.300)<.001,covered);
  assert.deepEqual(telemetry.map(g=>[g.from,g.to,g.entry,g.exit,g.groundedSamples]),jumps.map(j=>[j.gapFrom,j.gapTo,true,true,0]));
  physics={kind:'independent exact Node stepRace, not GPU/hardware',covered,final:car.distance,falls:car.falls,collisions:car.collisions,gaps:telemetry};
  guides.push({label:'Flight option | measured solo physics trace, no deck',points:actualFlight});
}finally{Math.random=oldRandom;}

const glbBounds=await spiralRuntimeBounds(manifestGLB,asset.nodes);
const metadata=JSON.parse(manifestGLB.subarray(20,20+manifestGLB.readUInt32LE(12)));
const gltfWorld=new Map(), nodeNames=new Map();
function visit(index,parent){
  const n=metadata.nodes[index],matrix=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(
    new Vector3(...(n.translation??[0,0,0])),new Quaternion(...(n.rotation??[0,0,0,1])),new Vector3(...(n.scale??[1,1,1])));
  matrix.premultiply(parent); gltfWorld.set(index,matrix);
  if(n.name)nodeNames.set(n.name,index);
  for(const i of n.children??[])visit(i,matrix);
}
for(const i of metadata.scenes[metadata.scene??0].nodes)visit(i,new Matrix4());
for(const name of asset.nodes)assert.ok(nodeNames.has(name),name);
const tower=skyTowerOrigin(0,false);
const movable=new Object3D(), placements=spiralSceneryPlan(0,false);
const proxies=[...['tower','tower_far'].map(node=>({node,x:tower.x,y:tower.y,z:tower.z,yaw:0,scale:1})),...placements]
  .map((p,i)=>{
    movable.position.set(p.x,p.y,p.z);movable.rotation.set(0,p.yaw,0);movable.scale.setScalar(p.scale);movable.updateMatrix();
    const transform=movable.matrix.toArray(), local=gltfWorld.get(nodeNames.get(p.node));
    return {id:i,node:p.node,position:[p.x,p.y,p.z],scale:p.scale,yaw:p.yaw,placement:transform,
      glbNodeWorld:local.toArray(),runtimeAssetMatrix:movable.matrix.clone().multiply(local).toArray()};
  });
const profile=JSON.parse(await readFile(resolveRepo('docs/designs/3d-pipeline/track-profiles/route-designs.json'))).find(r=>r.id==='spiral');
const axisWitness=[0,1850,2550,3250,4650,4720,4880,5625,5790,6430,6600,7220,7720,10000,10030,10095,10180]
 .map(s=>{const f=frameAt(s);return {s,point:pointVec(f.point),right:f.right,up:f.up,forward:f.forward,bank:f.bank};});
const previousRunout=JSON.parse(await readFile(new URL('./runout-witness.json',import.meta.url)));
const runoutCrosscheck=previousRunout.rows.map(r=>{
  const world=at(frameAt(r.metres),r.lane,r.altitude), relative=pointVec(skyPoint(r.metres));
  const relativeCamera=world.map((v,i)=>v-relative[i]);
  const error=Math.hypot(...relativeCamera.map((v,i)=>v-r.actual[i]));
  assert.ok(error<1e-7&&r.deckDistance>.98&&r.deckDistance<1.03&&r.wheels.hits.length===0,'historical actual Spiral runout drift');
  return {s:r.metres,offset:r.runoutMetres,relativeCamera,previousActual:r.actual,maxError:error};
});
const document={format:'skyline-rush-spiral-editable-route-v1',revision:'218c3d4',sourcePins,
  coordinate:'meters; Three.js to Blender (x,-z,y), right-handed',material,track:{id,raceLength:SKY_LENGTH,uvMetres:ROAD_UV_METRES,halfWidth:half,exportRunoutTo:end,
    chordSumAtOneMetreSample:chord,gaps:jumps,totalAbsentMetres:495,helix:SKY_SPIRAL,windowOverlapChecks:overlaps,profile,axisWitness,
    flight:{from:section.from,to:section.to,lane:section.x,altitude:section.altitude,halfWidth:SHORTCUT_HALF_WIDTH,altitudeTolerance:SHORTCUT_TOLERANCE,deck:false,physics}},
  decks,guides,landmark:{masterSource:asset.source.master,masterSHA:asset.source.masterSha256,
    nativeMasterReverified:Boolean(master),glb:canonicalGLB,glbSHA:asset.glb.sha256,proxies,
    nodes:asset.nodes,glbBounds,unbakedDynamic:['bird_body','bird_wing_l','bird_wing_r','airship','shader cloud sea']},
  gameEvidence:{presentation:'Deterministic Sky Spiral full-route replay',runoutWitness:'assets-src/track-atlas-spiral/tools/runout-witness.json',runoutCrosscheck}};
const out=JSON.stringify(document)+'\n';
await mkdir(dirname(output),{recursive:true});await writeFile(output,out);
console.log(JSON.stringify({exportSHA:sha(out),roadTriangles:decks.reduce((sum,o)=>sum+o.triangles.length/3,0),overlaps,corridorSamples:actualFlight.length,
  proxies:proxies.length,physics,chord,nativeMasterReverified:Boolean(master)},null,2));
sky.dispose();
