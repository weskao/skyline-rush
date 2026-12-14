import assert from 'node:assert/strict';
import test from 'node:test';
import * as obstacles from '../src/courses/volcanic-crown-obstacles.ts';
import { volcanicWorldPosition } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk, VOLCANIC_CHUNK_METERS } from '../src/courses/volcanic-crown-scene.ts';

function original(o,t) {
  const base=volcanicWorldPosition(o.edgeId,o.s,o.lateral);
  if(o.kind!=='vent'&&o.kind!=='rockfall')return {point:base,active:true,warning:false,radius:o.radius};
  const phase=((Number.isFinite(t)?t:0)%12+12)%12;
  const warning=phase<3, active=phase>=3&&phase<6;
  const y=o.kind==='rockfall'?(phase<3?45:phase<5?45*(1-(phase-3)/2):0):0;
  return {point:[base[0],base[1]+y,base[2]],active,warning,radius:o.radius};
}
test('reusable visual bases preserve all 57,696 stock hazard poses', () => {
  assert.equal(typeof obstacles.volcanicObstaclePoseAtBase,'function');
  for(const o of obstacles.VOLCANIC_OBSTACLES){
    const base=Object.freeze(volcanicWorldPosition(o.edgeId,o.s,o.lateral));
    for(const t of [NaN,Infinity,-Infinity,-12,-0,0,...Array.from({length:4802},(_,i)=>(i-2401)/60)]){
      const stock=original(o,t);
      assert.deepEqual(obstacles.volcanicObstaclePoseAtBase(o,t,base),stock);
      assert.deepEqual(obstacles.volcanicObstaclePose(o,t),stock);
    }
  }
});

test('native chunk hazards and warning rings retain their phase and coordinates across actual tier changes', () => {
  for(const o of obstacles.VOLCANIC_OBSTACLES){
    const idx=Math.floor(o.s/VOLCANIC_CHUNK_METERS),chunk=createVolcanicCrownChunk(o.edgeId,idx,'high');
    try{
      const mesh=chunk.group.getObjectByName(o.id),ring=chunk.group.getObjectByName(o.id+'-warning');
      assert.ok(mesh);
      const staticRing=ring?.position.toArray();
      for(const [q,reduced] of [['high',false],['medium',true],['low',true]]) {
        for(const t of [0,2.99,3,3.65,4.999,6,11.99,12,NaN]){
          chunk.update(t,reduced,true,q);
          const pose=original(o,t);
          assert.deepEqual(mesh.position.toArray(),pose.point);
          assert.equal(mesh.visible,pose.active);
          if(ring){assert.equal(ring.visible,pose.warning);assert.deepEqual(ring.position.toArray(),staticRing);}
          else assert.equal(pose.warning,false);
        }
      }
    }finally{chunk.dispose();}
  }
});

