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
