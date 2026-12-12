import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

test('the dark rough city floor keeps its existing mesh and switches back for Low',()=>{
  const view=createStormlineRaceScene(new Scene());
  try{
    const floor=view.group.getObjectByName('city-floor');
    const material=floor.material,geom=floor.geometry;
    for(const q of ['high','low','medium','low','high']){
      view.update(30,4,true,q);
      assert.equal(floor.material,material);
      assert.equal(floor.geometry,geom);
      assert.equal(floor.position.y,-.25);
      assert.equal(material.transparent,false);
      assert.equal(material.map,null);
      if(q==='low')assert.deepEqual([material.roughness,material.metalness],[.35,.3]);
      else {
        assert.ok(material.roughness>=.65);
        assert.ok(material.metalness<=.10);
      }
    }
  }finally{view.dispose();}
});
