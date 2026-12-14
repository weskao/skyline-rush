import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
const clone=a=>a.array.slice();
const frame={edgeId:'stone-ring-outlet',localS:521.383088};
const snapshot=o=>Object.fromEntries(Object.entries(o.geometry.attributes).map(([k,v])=>[k,clone(v)]));
test('the finite dune basin step does not touch the lower apron, just one existing crown interior',()=>{
 const land=createDuneTerrain();
 try {
  const terrain=land.group.children.filter(o=>o.name==='Dune sand terrain');
  const own=terrain.find(o=>o.position.x===288 && o.position.z===-5856);
  assert.equal(terrain.length,205);
  const stock=snapshot(own),index=clone(own.geometry.index);
  land.update(100,-5734,'high');
  assert.deepEqual(snapshot(own),stock,'non-race or unrecognized station');
  land.update(100,-5734,'high',frame);
  const high=snapshot(own);let count=0,maximum=0;
  for(let i=0;i<high.position.length;i++){
   const y=stock.position[i],b=high.position[i];
   if(y===b)continue;
   assert.equal(i%3,1,'no XZ mutation');
   const x=288+stock.position[i-1],z=-5856+stock.position[i+1];
   assert.ok(x>248&&x<296&&z>-5824&&z<-5776);
   assert.ok(y>=43 && b<y && b>=43 && y-b<=9);
   count++;maximum=Math.max(y-b,maximum);
  }
  assert.ok(count>=9&&count<=35&&maximum>=4);
  assert.notDeepEqual(high.normal,stock.normal);
  for(const k of Object.keys(stock))if(k!=='position'&&k!=='normal')assert.deepEqual(high[k],stock[k],k);
  assert.deepEqual(clone(own.geometry.index),index);
  assert.equal(land.group.children.filter(o=>o.name==='Dune sand terrain').length,205);
  for(let v=0;v<625;v++)if(v%25===0||v%25===24||v<25||v>=600){
   for(let a=0;a<3;a++)assert.equal(high.normal[v*3+a],stock.normal[v*3+a],'tile-edge normals stay byte invariant');
  }
  land.update(100,-5734,'medium',frame);assert.deepEqual(snapshot(own),high);
  land.update(100,-5734,'low',frame);assert.deepEqual(snapshot(own),stock);
  land.update(100,-5734,'high',frame);assert.deepEqual(snapshot(own),high);
  land.update(100,-5734,'high');assert.deepEqual(snapshot(own),stock);
  assert.ok(own.geometry.attributes.position.updateRanges.length<=1);
  assert.ok(own.geometry.attributes.normal.updateRanges.length<=1);
 }finally{land.dispose();}
});
