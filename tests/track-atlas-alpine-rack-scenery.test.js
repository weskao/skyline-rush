import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneryKit,sceneryPlan,SCENERY_CHUNK_METRES,terrainHeight} from '../src/world-tour-scenery.js';
import {detailPlan,roadObstacles} from '../src/world-tour-scene.js';
import {ALPINE_RACK_FROM,ALPINE_RACK_TO} from '../src/alpine-rack-bed.ts';

test('Alpine scenery beside the continuous rack does not show floating disconnected rail stubs',()=>{
  const chunks=Array.from({length:84},(_,index)=>index);
  const inRack=x=>x.distance>=ALPINE_RACK_FROM&&x.distance<ALPINE_RACK_TO;
  for(const low of [false,true]){
    const all=chunks.flatMap(chunk=>sceneryPlan('alpine',chunk,low));
    const around=all.filter(inRack);
    assert.ok(around.length>=50);
    assert.equal(around.filter(x=>x.kind==='rail-track').length,0);
    assert.ok(all.some(x=>!inRack(x)&&x.kind==='rail-track'),'do not remove remote trackside scenery');
    assert.ok(around.some(x=>x.side<0&&x.kind==='maintenance-hut'&&x.offset>=41));
    assert.ok(around.some(x=>x.side>0&&x.kind==='pine'));
  }
  for(const tier of ['high','medium','low']){
    const detail=chunks.flatMap(chunk=>detailPlan('alpine',chunk,tier,true)).filter(inRack);
    assert.ok(detail.length>=30);
    assert.ok(detail.every(x=>x.kind!=='rail-track'));
  }
  const kit=createSceneryKit();
  try{
    for(const side of [-1,1])for(const distance of [3650,4500,6010]){
      const pine=kit.build('alpine','pine');
      const trunk=pine.children[0],top=trunk.position.y+trunk.scale.y/2;
      kit.place(pine,'alpine',distance,side*30,terrainHeight('alpine',distance,side,30));
      assert.equal(trunk.position.y+trunk.scale.y/2,top);
      assert.ok(trunk.position.y-trunk.scale.y/2<-.65,'the remaining root still reaches into the slope');
    }
  }finally{kit.dispose();}
  assert.equal(SCENERY_CHUNK_METRES,120);
  assert.equal(roadObstacles('alpine').length,0);
});
