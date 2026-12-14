import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createVolcanicCrownRaceScene} from '../src/volcanic-crown-race-scene.ts';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';

const right = (group, index) => group.getObjectByName('volcanic-ground-2-'+index).getObjectByName('right-terrain');
const attrs = ['position','normal'];
const arrays = mesh => attrs.map(name=>mesh.geometry.getAttribute(name).array);
const bytes = array => Buffer.from(array.buffer,array.byteOffset,array.byteLength);
const snapshot = mesh => arrays(mesh).map(a=>Buffer.from(bytes(a)));
for(const [start,index,steps] of [[4120,5,['high','low','low','medium','high','low']],[4550,6,['low','high','low','low']]]){
  test('Volcanic live owner keeps stock first-frame Low at '+start+' m',()=>{
    const scene=new Scene(), owner=createVolcanicCrownRaceScene(scene);
    const bank=right(owner.group,index),geo=bank.geometry;
    const baseline=createVolcanicCrownChunk('ground-2',index,'low');
    const original=snapshot(baseline.group.getObjectByName('right-terrain'));
    const detailed=snapshot(bank);
    const attributes=attrs.map(n=>geo.getAttribute(n));
    assert.notDeepEqual(original,detailed);
    let previous;
    for(const tier of steps){
      owner.update(start,1.4,false,tier);
      const detail=tier!=='low';
      assert.equal(right(owner.group,index),bank);
      assert.equal(bank.geometry,geo);
      assert.deepEqual(snapshot(bank),detail?detailed:original);
      const versions=attributes.map(a=>a.version);
      if(previous) assert.deepEqual(versions,previous.versions.map(v=>v+Number(detail!==previous.detail)));
      if(previous && detail!==previous.detail)
        for(const a of attributes) assert.deepEqual(a.updateRanges.map(x=>x.count),Array(8).fill(108));
      else if(previous) for(const a of attributes)assert.deepEqual(a.updateRanges,[]);
      for(const a of attributes)a.clearUpdateRanges();
      previous={detail,versions};
    }
    owner.dispose();baseline.dispose();
    assert.equal(scene.children.length,0);
  });
}
