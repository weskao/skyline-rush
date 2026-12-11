import assert from 'node:assert/strict';
import test from 'node:test';
import {createSceneryKit,terrainHeight} from '../src/world-tour-scenery.js';

test('steep Alpine huts retain the cabin silhouette and use independent footings in detailed mode',()=>{
 const kit=createSceneryKit(),s=8864.294,lateral=-36;
 const rise=terrainHeight('alpine',s,-1,36);
 const old=kit.place(kit.build('alpine','maintenance-hut',1), 'alpine',s,lateral,rise);
 const fixed=kit.place(kit.build('alpine','maintenance-hut',1,true), 'alpine',s,lateral,rise);
 assert.ok(old.children[0].scale.y>10,'reproduce the giant exposed original slab');
 assert.equal(fixed.children[0].scale.y,8,'do not stretch the whole cabin wall into the rock');
 assert.equal(fixed.children[0].position.y,4);
 const supports=fixed.children.filter(x=>x.name==='Alpine hillside pier');
 assert.equal(supports.length,4);
 assert.ok(supports.every(pier=>pier.geometry===fixed.children[3].geometry&&pier.material===fixed.children[3].material),
  'piers reuse the existing door box draw and slate material');
 assert.ok(supports.some(x=>x.scale.y>3));
 assert.ok(new Set(supports.map(x=>x.scale.y)).size>1,'match individual terrain elevations');
 for (const pier of supports) {
  assert.ok(pier.scale.x<4&&pier.scale.z<4);
  assert.ok(pier.position.y+pier.scale.y/2<=.02);
 }
 kit.dispose();
});

test('huts with a modest foundation keep their original draw parts',()=>{
 const kit=createSceneryKit(),s=8836.23,lateral=41;
 const rise=terrainHeight('alpine',s,1,41);
 const put=detailed=>kit.place(kit.build('alpine','maintenance-hut',1,detailed),'alpine',s,lateral,rise);
 const detailed=put(true), legacy=put(false);
 assert.equal(detailed.children.length,legacy.children.length);
 // Only the detailed roof changes; walls, foundation, doors and railings
 // retain their original placement and draw parts on a gentle slope.
 const parts=g=>g.children.filter((_,i)=>i!==2).map(c=>({name:c.name,position:c.position.toArray(),scale:c.scale.toArray()}));
 assert.deepEqual(parts(detailed),parts(legacy));
 kit.dispose();
});
