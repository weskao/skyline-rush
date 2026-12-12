import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4,Scene } from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_TRACK,frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('Frostbite keeps all nearby markers with one reused batch, including the actual finish runout',()=>{
  const race=createFrostbiteRaceScene(new Scene()), markers=race.group.getObjectByName('edge-reflectors');
  const matrix=new Matrix4();
  const sample=i=>{markers.getMatrixAt(i,matrix);return matrix.toArray();};
  const key=values=>values.join('/');
  const source=Array.from({length:markers.count},(_,i)=>sample(i)), sources=new Set(source.map(key));
  const instance=markers.instanceMatrix;
  try {
    assert.equal(markers.count,1178,'authoring still sees all exact poses before the first race update');
    race.update(0,'high');
    assert.ok(markers.count>100 && markers.count<450,'distant markers do not submit unnecessary triangles');
    const version=instance.version;
    for(let i=0;i<5;i++)race.update(0,'high',i);
    assert.equal(instance.version,version,'steady frames do not rewrite the instance buffer');
    for(const d of [1500,3700,5680,7500,11000,FROSTBITE_TRACK.length]){
      race.update(d,'high');
      const visible=Array.from({length:markers.count},(_,i)=>key(sample(i))), set=new Set(visible), p=frostbiteFrame(d).point;
      assert.ok(visible.length<900 && instance===markers.instanceMatrix);
      assert.equal(set.size,visible.length);
      assert.ok(visible.every(x=>sources.has(x)),'packing only copies the original matrices');
      for(const row of source)if(Math.hypot(p.x-row[12],p.z-row[14])<1830)
        assert.ok(set.has(key(row)),`near marker missing when player is at ${d}`);
      if(d===FROSTBITE_TRACK.length)
        assert.ok(source.slice(-18).every(row=>set.has(key(row))),'all finish markers remain live');
    }
  }finally{race.dispose();}
});
