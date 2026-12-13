import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { detailPlan } from '../src/world-tour-scene.js';
import { createSceneryKit, detailSetPlan, terrainHeight } from '../src/world-tour-scenery.js';
import { appendCoastalScrubToBank } from '../src/coastal-verge-props.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

test('the two non-solid beige huts in the inland bay approach become low scrub, not a new shoreline model',()=>{
 const range=(k)=>[74,75,76,77].flatMap(k);
 const old=range(c=>detailPlan('coastal',c,'high',true,false));
 const high=range(c=>detailPlan('coastal',c,'high',false,true));
 const low=range(c=>detailPlan('coastal',c,'low',false,true));
 const marker=old.filter(o=>o.side<0&&o.kind==='beach-hut'&&o.distance>=8980&&o.distance<9180);
 assert.deepEqual(marker.map(o=>Math.round(o.distance)),[9014,9145]);
 assert.ok(marker.every(o=>!solidParts('coastal',o).length));
 const slot=(list,o)=>list.find(v=>v.distance===o.distance&&v.side===o.side&&v.slot===o.slot);
 for(const o of marker){
  assert.deepEqual(slot(high,o),{...o,kind:'coastal-scrub'});
  assert.deepEqual(slot(low,o),o.slot<2?o:undefined);
 }
 assert.deepEqual(high.filter(o=>o.side>0&&o.kind==='beach-hut'),old.filter(o=>o.side>0&&o.kind==='beach-hut'));
 assert.deepEqual(high.filter(o=>o.side<0&&o.kind==='beach-hut').map(o=>Math.round(o.distance)),[9281]);
});

test('the two bay scrub clusters keep the native ground and original shore path motion exact',()=>{
 const kit=createSceneryKit(), down=new Vector3(0,-1,0), chunks=[];
 try{
  for(const c of [75,76]){
   const o=detailPlan('coastal',c,'high',false,true).find(v=>v.kind==='coastal-scrub');
   assert.ok(o);
   const earth=kit.terrain('coastal',c,false,true,null,true,true), [bank]=earth.children;
   chunks.push(earth);earth.updateMatrixWorld(true);
   const model=kit.build('coastal',o.kind,o.size), [mesh]=model.children, g=mesh.geometry;
   kit.place(model,'coastal',o.distance,o.side*o.offset,terrainHeight('coastal',o.distance,o.side,o.offset));
   model.updateMatrixWorld(true);
   for(const {start,end} of g.userData.scrubParts){
    const bounds=new Box3();const v=new Vector3();
    for(let i=start;i<end;i++)bounds.expandByPoint(v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld));
    const eye=bounds.getCenter(new Vector3());eye.y+=20;
    const sample=new Raycaster(eye,down).intersectObject(earth,true)[0];
    assert.ok(sample && bounds.min.y<sample.point.y-.04 && bounds.max.y>sample.point.y+.25);
   }
   const old=Array.from(bank.geometry.attributes.coastalPathSite.array);
   appendCoastalScrubToBank(earth,[model]);
   const sites=bank.geometry.attributes.coastalPathSite;
   assert.equal(sites.count,bank.geometry.attributes.position.count);
   assert.deepEqual(Array.from(sites.array).slice(0,old.length),old);
   assert.ok(sites.array.slice(old.length).every(n=>n===0),'the original bay wind still only animates existing grass tips');
  }
 }finally{for(const earth of chunks)earth.traverse(x=>{if(x.isMesh)x.geometry.dispose()});kit.dispose();}
});


test('the two inland advertisements behind the removed huts do not replace the dune silhouette',()=>{
 const scans=finite=>[74,75,76,77,78,79].flatMap(i=>detailSetPlan('coastal',i,'high',null,true,finite));
 const legacy=scans(false), same=scans(true);
 const local=i=>i.kind==='billboard'&&i.side<0&&i.distance>=9000&&i.distance<9330;
 assert.deepEqual(legacy.filter(local).map(i=>Math.round(i.distance)),[9052,9310]);
 assert.ok(legacy.filter(local).every(i=>solidParts('coastal',i).length===0));
 assert.deepEqual(same,legacy.filter(i=>!local(i)));
});
