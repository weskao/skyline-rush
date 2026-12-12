import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';

test('Canyon preserves all three visible entry cliff layers when graphics quality changes',()=>{
  const route=classicRoadRoute('canyon'),kit=createClassicTrackScenery(new Scene());
  const layers=kit.groups.canyon.children.slice(0,3),matrix=new Matrix4();
  const pose=(at,q)=>{
    kit.update('canyon',route,at,q);
    return layers.map(layer=>{layer.getMatrixAt(2,matrix);return matrix.toArray();});
  };
  try {
    for(let at=480;at<=2700;at+=60){
      const expected=pose(at,'low');
      assert.deepEqual(pose(at,'medium'),expected,`Medium ledge footprint at ${at} m`);
      assert.deepEqual(pose(at,'high'),expected,`High ledge footprint at ${at} m`);
    }
  }finally{kit.dispose();}
});
