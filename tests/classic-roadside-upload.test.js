import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';

for(const id of ['canyon','neon']){
  test(`${id} uploads a single recycled roadside matrix per layer and preserves pending ranges`,()=>{
    const route=classicRoadRoute(id), kit=createClassicTrackScenery(new Scene());
    try{
      kit.update(id,route,359.9,'high');
      const attributes=kit.groups[id].children.map(mesh=>mesh.instanceMatrix);
      const gpu=attributes.map(a=>a.array.slice());
      const seen=attributes.map(a=>a.version);
      // First buffer creation uploads the whole array and only invokes onUpload.
      // A queued bootstrap prefix must not hide the next single-slot upload.
      attributes.forEach(a=>{
        a.onUploadCallback();
        assert.deepEqual(a.updateRanges,[],'first buffer creation drains initial queued ranges');
      });
      kit.update(id,route,359.99,'high');
      attributes.forEach((a,i)=>{
        assert.equal(a.version,seen[i]);
        assert.deepEqual(a.updateRanges,[]);
      });
      kit.update(id,route,360.1,'high');
      attributes.forEach((a,i)=>{
        assert.equal(a.version,seen[i]+1);
        assert.equal(a.updateRanges.length,1,'only the recycled matrix should be queued');
        assert.equal(a.updateRanges[0].count,16);
      });
      // One more boundary before any renderer is allowed to drain the pending ranges.
      kit.update(id,route,420.1,'high');
      attributes.forEach((a,index)=>{
        let changed=0;
        for(let i=0;i<a.array.length;i++){
          if(a.array[i]===gpu[index][i])continue;
          changed++;
          assert.ok(a.updateRanges.some(({start,count})=>i>=start&&i<start+count),'no stale GPU slot after a queued second boundary');
        }
        assert.ok(changed>0);
        assert.ok(a.updateRanges.reduce((n,r)=>n+r.count,0)<=32);
        a.clearUpdateRanges();
      });
      kit.update(id,route,200.1,'low');
      attributes.forEach(a=>{
        assert.deepEqual(a.updateRanges,[{start:0,count:8*16}],'resized ring uploads every active matrix, not a stale old tier');
      });
    }finally{kit.dispose();}
  });
}
