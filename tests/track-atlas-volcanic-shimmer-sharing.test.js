import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { createVolcanicCrownRaceScene } from '../src/volcanic-crown-race-scene.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

test('volcanic race heat cards reuse their plane until the owning scene is disposed', () => {
  const world=createVolcanicCrownRaceScene(new Scene());
  try {
    const planes=[];
    world.group.traverse(node=>{if(node.name==='heat-shimmer')planes.push(node);});
    assert.ok(planes.length>50,'all route chunks still have original distant effects');
    const geometries=new Set(planes.map(node=>node.geometry));
    assert.equal(geometries.size,1,`${planes.length} copies of the same GPU plane should share one geometry`);
    const geometry=planes[0].geometry;
    assert.equal(geometry.parameters.width,14);
    assert.equal(geometry.parameters.height,8);
    assert.ok(planes.every(node=>node.material.forceSinglePass));
    let released=0;
    geometry.addEventListener('dispose',()=>released++);
    world.update(2200,2,false,'high');
    world.update(6100,3,true,'high');
    world.update(11000,4,false,'low');
    assert.equal(released,0,'hidden chunks and quality switches must not free a live buffer');
    world.dispose();
    world.dispose();
    assert.equal(released,1,'only the owning scene frees the shared plane');
  }finally{if(world.group.parent)world.dispose();}
});

test('a standalone authored volcanic chunk still owns and releases its unshared plane', () => {
  const chunk=createVolcanicCrownChunk('ground-4',1,'high');
  const effects=chunk.group.getObjectByName('heat-shimmer');
  let released=0;
  effects.geometry.addEventListener('dispose',()=>released++);
  chunk.dispose();
  chunk.dispose();
  assert.equal(released,1);
});

test('all live volcanic heat cards also borrow one immutable material, released only by their race', () => {
  const a=createVolcanicCrownRaceScene(new Scene()),b=createVolcanicCrownChunk('ground-4',1,'high');
  try{
    const heat=[];a.group.traverse(n=>{if(n.name==='heat-shimmer')heat.push(n);});
    assert.ok(heat.length>60);
    assert.equal(new Set(heat.map(n=>n.material)).size,1,'every heat card uses the same shader material');
    const m=heat[0].material, standalone=b.group.getObjectByName('heat-shimmer').material;
    assert.notEqual(m,standalone,'standalone chunk owns its material independently');
    assert.equal(m.opacity,0.08);
    assert.equal(m.depthWrite,false);
    assert.equal(m.forceSinglePass,true);
    assert.equal(m.customProgramCacheKey(),standalone.customProgramCacheKey());
    let main=0,local=0;
    m.addEventListener('dispose',()=>main++);standalone.addEventListener('dispose',()=>local++);
    a.update(6100,1,false,'high');
    a.update(6100,2,true,'medium');
    a.update(11000,3,false,'low');
    assert.equal(main,0);
    b.dispose();b.dispose();
    assert.equal(local,1);
    assert.equal(main,0);
    a.dispose();a.dispose();
    assert.equal(main,1);
  }finally{a.dispose();b.dispose();}
});
