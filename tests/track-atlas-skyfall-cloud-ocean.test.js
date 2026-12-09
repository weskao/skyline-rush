import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('Skyfall shades the existing cloud ocean with brighter crowns, no extra draws and a Low fallback', () => {
  const scene = new Scene();
  const medium = createSkyfallWorld(scene, 'medium'), low = createSkyfallWorld(scene, 'low');
  try {
    const clouds = world => world.group.getObjectByName('Skyfall playable cloud ocean');
    const rich = clouds(medium), plain = clouds(low);
    assert.equal(medium.group.children.filter(x => x.name === rich.name).length,1);
    assert.equal(rich.count,64);
    assert.equal(plain.count,28);
    assert.equal(rich.geometry.index.count,plain.geometry.index.count);
    assert.deepEqual(rich.geometry.attributes.position.array,plain.geometry.attributes.position.array);
    assert.equal(rich.material.depthWrite,false);
    assert.equal(rich.material.depthTest,true);
    assert.equal(rich.material.transparent,true);
    assert.equal(plain.material.opacity,.18);
    assert.equal(plain.material.vertexColors,false);
    const tint = rich.geometry.getAttribute('color');
    assert.equal(tint.itemSize,4);
    assert.equal(tint.count,rich.geometry.attributes.position.count);
    assert.equal(rich.material.vertexColors,true);
    const y = rich.geometry.attributes.position;
    for(let i=0;i<tint.count;i++){
      assert.ok(tint.getW(i)>=.35 && tint.getW(i)<=1);
      if(y.getY(i)>.99) assert.ok(tint.getX(i)>.88 && tint.getW(i)>.80);
      if(y.getY(i)<-.99) assert.ok(tint.getX(i)<.61 && tint.getW(i)<.65);
    }
    medium.update(38,false); assert.notEqual(rich.position.x,0);
    medium.update(38,true); assert.equal(rich.position.x,0);
  } finally {
    medium.dispose(); low.dispose();
  }
});
