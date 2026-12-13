import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';

test('Alpine keeps unchanged scenery instance buffers as each road chunk streams through',()=>{
  for(const quality of ['medium','high']){
    const scene=new Scene(), tour=createWorldTourScene(scene);
    const update=(id,distance=6000)=>tour.update(id,distance,quality,RACE_TRACKS[id].sections,7,true);
    const batches=()=>scene.getObjectByName('World Tour shared draw batches').children;
    try{
      update('alpine');
      const old=new Map(batches().map(batch=>[batch,{
        handle:batch.instanceMatrix,version:batch.instanceMatrix.version,disposed:0,
      }]));
      assert.ok(old.size>=10,'the actual route has populated opaque GPU batches');
      for(const [batch,stats] of old)batch.addEventListener('dispose',()=>stats.disposed++);
      update('alpine',6120);
      const still=batches().filter(batch=>old.has(batch));
      assert.ok(still.length>=old.size/2,'a one-chunk move should reuse most original buffers');
      for(const batch of still){
        const was=old.get(batch);
        assert.equal(batch.instanceMatrix,was.handle);
        assert.equal(batch.instanceMatrix.version,was.version);
        assert.equal(was.disposed,0);
      }
      for(const [batch,was] of old)if(!still.includes(batch))assert.equal(was.disposed,1);
      update('cosmic',40);
      for(const was of old.values())assert.equal(was.disposed,1);
    }finally{tour.dispose();}
  }
});
