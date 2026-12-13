import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { detailPlan, landmarkSafePlan } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp, terrainHeight } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

const view=(fn)=>[9,10,11,12].flatMap(fn);
const inCut=i=>i.side===-1&&i.distance>=1165&&i.distance<1460;
const matching=(all,p)=>all.find(q=>q.distance===p.distance&&q.side===p.side&&q.slot===p.slot);

test('the five misplaced lighthouse hillside piers become rooted scrub at their unchanged slots',()=>{
 const source=view(c=>landmarkSafePlan('coastal',c,false,false)).filter(p=>p.kind==='pier'&&inCut(p));
 assert.deepEqual(source.map(i=>Math.round(i.distance)),[1185,1252,1273,1306,1423]);
 for(const item of source){
  assert.equal(isSolidProp(item),false);
  assert.deepEqual(solidParts('coastal',item),[]);
 }
 const high=view(c=>detailPlan('coastal',c,'high',false,true));
 const med=view(c=>detailPlan('coastal',c,'medium',false,true));
 for(const [level,plan] of [['high',high],['medium',med]]){
  for(const old of source){
   const replacement=matching(plan,old);
   if(level==='medium'&&old.slot>=3){assert.equal(replacement,undefined);continue;}
   assert.deepEqual(replacement,{...old,kind:'coastal-scrub'},'keep the measured hillside slot and asset scale');
  }
 }
});

test('a lighthouse hillside change keeps the existing sea-facing decks, Low and Endless',()=>{
 const source=view(c=>landmarkSafePlan('coastal',c,false,false));
 const ending=view(c=>detailPlan('coastal',c,'high',true,false));
 const high=view(c=>detailPlan('coastal',c,'high',false,true));
 const low=view(c=>detailPlan('coastal',c,'low',false,true));
 assert.deepEqual(high.filter(p=>p.kind==='pier'&&p.side>0),source.filter(p=>p.kind==='pier'&&p.side>0));
 for(const item of source.filter(p=>p.kind==='pier'&&inCut(p))){
  assert.deepEqual(matching(ending,item),item);
  assert.deepEqual(matching(low,item),item.slot<2?item:undefined);
 }
});

test('lighthouse scrub caches one colored mesh and draws far fewer faces than an inland pier',()=>{
 const kit=createSceneryKit();
 try{
  const shrub=kit.build('coastal','coastal-scrub',1);
  const other=kit.build('coastal','coastal-scrub',1), pier=kit.build('coastal','pier',1);
  const count=group=>group.children.reduce((n,p)=>n+(p.geometry.index?.count??p.geometry.attributes.position.count)/3,0);
  assert.equal(shrub.children.length,1);
  assert.ok(count(shrub)<=120 && count(shrub)<count(pier)*.6);
  assert.equal(shrub.children[0].geometry,other.children[0].geometry);
  assert.equal(shrub.children[0].material,other.children[0].material);
  assert.ok(shrub.children[0].material.vertexColors);
  assert.equal(shrub.children[0].geometry.attributes.color.count,shrub.children[0].geometry.attributes.position.count);
 }finally{kit.dispose();}
});

test('all lightweight lighthouse shrubs and rock feet are grounded on the actual opaque hillside',()=>{
 const kit=createSceneryKit(), down=new Vector3(0,-1,0), mats=[];
 try{
  let verified=0;
  for(let chunk=9;chunk<=12;chunk++){
   const lumps=detailPlan('coastal',chunk,'high',false,true).filter(i=>i.kind==='coastal-scrub');
   if(!lumps.length)continue;
   const ground=kit.terrain('coastal',chunk,false,false,'high');
   ground.updateMatrixWorld(true);
   mats.push(ground);
   for(const row of lumps){
    const model=kit.build('coastal',row.kind,row.size);
    kit.place(model,'coastal',row.distance,row.side*row.offset,terrainHeight('coastal',row.distance,row.side,row.offset));
    model.updateMatrixWorld(true);
    const [mesh]=model.children,g=mesh.geometry;
    for(const {start,end} of g.userData.scrubParts){
     const b=new Box3();
     const v=new Vector3();
     for(let i=start;i<end;i++)b.expandByPoint(v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld));
     const p=b.getCenter(new Vector3()); p.y+=20;
     const hit=new Raycaster(p,down).intersectObject(ground,true)[0];
     assert.ok(hit&&b.min.y<=hit.point.y-.04&&b.max.y>=hit.point.y+.35,`root at ${row.distance.toFixed(1)} m`);
     verified++;
    }
   }
  }
  assert.equal(verified,20);
 } finally {
  for(const ground of mats)ground.traverse(x=>{if(x.isMesh)x.geometry.dispose();});
  kit.dispose();
 }
});

test('scrub shares the existing bank pass without changing any original bank vertices, normals or faces',async()=>{
 const {appendCoastalScrubToBank}=await import('../src/coastal-verge-props.js');
 const kit=createSceneryKit();
 const chunk=9, row=detailPlan('coastal',chunk,'high',false,true).find(i=>i.kind==='coastal-scrub');
 const earth=kit.terrain('coastal',chunk,false,true,null,true,true), [bank]=earth.children;
 const model=kit.build('coastal',row.kind,row.size), [mesh]=model.children;
 try{
  kit.place(model,'coastal',row.distance,row.side*row.offset,terrainHeight('coastal',row.distance,row.side,row.offset));
  const before=bank.geometry.attributes.position.count, index=Array.from(bank.geometry.index.array);
  const originals=Object.fromEntries(['position','color','normal'].map(k=>[k,Array.from(bank.geometry.attributes[k].array)]));
  appendCoastalScrubToBank(earth,[model]);
  assert.deepEqual(earth.children,[bank]);
  assert.equal(bank.geometry.attributes.position.count,before+330);
  assert.deepEqual(Array.from(bank.geometry.index.array).slice(0,index.length),index);
  for(const [k,v] of Object.entries(originals))
   assert.deepEqual(Array.from(bank.geometry.attributes[k].array).slice(0,v.length),v);
  model.updateMatrixWorld(true);
  const expected=new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,0).applyMatrix4(mesh.matrixWorld);
  assert.ok(expected.distanceTo(new Vector3().fromBufferAttribute(bank.geometry.attributes.position,before))<.001);
  assert.ok(bank.geometry.boundingBox.containsPoint(new Vector3().fromBufferAttribute(bank.geometry.attributes.position,before)));
 }finally{bank.geometry.dispose();kit.dispose();}
});

test('scrub vertices carry zero cliff weathering without changing the cape relief mask',async()=>{
 const {appendCoastalScrubToBank}=await import('../src/coastal-verge-props.js');
 const kit=createSceneryKit(), chunk=11;
 const earth=kit.terrain('coastal',chunk,false,true,null,true,true), [bank]=earth.children;
 const before=Array.from(bank.geometry.attributes.coastalRelief.array);
 const model=kit.build('coastal','coastal-scrub',1);
 try{
  appendCoastalScrubToBank(earth,[model]);
  assert.equal(bank.geometry.attributes.coastalRelief.count,bank.geometry.attributes.position.count);
  const after=Array.from(bank.geometry.attributes.coastalRelief.array);
  assert.deepEqual(after.slice(0,before.length),before);
  assert.ok(after.slice(before.length).every(x=>x===0));
 }finally{bank.geometry.dispose();kit.dispose();}
});
