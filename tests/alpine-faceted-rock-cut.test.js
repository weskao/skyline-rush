import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('detailed Alpine cuts use smaller angular triangles without changing the anchors or legacy props',()=>{
 const kit=createSceneryKit();
 const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
 try{
  const regular=kit.build('alpine','rock-cut',1,false);
  const cut=kit.build('alpine','rock-cut',1,true);
  const spare=kit.build('alpine','rock-cut',1.12,true);
  const other=kit.build('cosmic','rock-cut',1,true);
  assert.equal(cut.children.length,4);
  assert.equal(regular.children.length,cut.children.length);
  assert.equal(cut.children[3].geometry,regular.children[3].geometry);
  assert.deepEqual(cut.children[3].position,regular.children[3].position);
  for(let i=0;i<3;i++){
   const a=regular.children[i],b=cut.children[i];
   assert.equal(b.geometry.type,'IcosahedronGeometry');
   assert.equal(b.geometry,spare.children[i].geometry);
   assert.equal(other.children[i].geometry,a.geometry);
   assert.deepEqual(b.position,a.position);
   assert.equal(b.material,a.material);
   assert.ok(triangles(b.geometry)<triangles(a.geometry));
   assert.ok(Math.max(...b.scale.toArray())<=a.scale.x);
  }
 }finally{kit.dispose();}
});
