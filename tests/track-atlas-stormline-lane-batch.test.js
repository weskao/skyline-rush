import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Scene } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

test('Stormline submits the original visible centre markings in one draw and updates indices only across culling changes',()=>{
  const race=createStormlineRaceScene(new Scene());
  try {
    const batch=race.group.getObjectByName('Stormline live lane guides batch');
    assert.ok(batch instanceof Mesh,'a single runtime draw must replace the per-chunk lane draws');
    const rows=race.group.children.flatMap(chunk=>chunk.children.filter(o=>o.name.startsWith('stormline:lane-guides:')).map(mesh=>({chunk,mesh})));
    assert.ok(rows.length>40,'the authored per-chunk guides remain inspectable');
    assert.ok(rows.every(({mesh})=>!mesh.visible),'the editable source pieces must not double-draw');
    const expected=()=>rows.filter(({chunk})=>chunk.visible).flatMap(({mesh:m})=>[...m.geometry.index.array]
      .flatMap(i=>[m.geometry.attributes.position.getX(i),m.geometry.attributes.position.getY(i),m.geometry.attributes.position.getZ(i)]));
    const obtained=()=>[...batch.geometry.index.array.slice(0,batch.geometry.drawRange.count)]
      .flatMap(i=>[batch.geometry.attributes.position.getX(i),batch.geometry.attributes.position.getY(i),batch.geometry.attributes.position.getZ(i)]);
    race.update(410,1,false,'high');
    assert.ok(batch.geometry.drawRange.count>0);
    assert.deepEqual(obtained(),expected());
    const rev=batch.geometry.index.version;
    race.update(410,2,false,'high');
    assert.equal(batch.geometry.index.version,rev,'motion clock changes must not upload the same index list');
    race.update(10480,8,true,'low');
    assert.ok(batch.geometry.index.version>rev,'a changed camera/road window should update only the new indices');
    assert.deepEqual(obtained(),expected());
    let cleared=0;batch.geometry.addEventListener('dispose',()=>cleared++);
    race.dispose();race.dispose();
    assert.equal(cleared,1);
  } finally { race.dispose(); }
});
