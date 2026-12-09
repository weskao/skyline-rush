import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('Skyfall bakes rich green crowns and a colder moss rim on the existing island instance mesh',()=>{
  const scene=new Scene(), high=createSkyfallWorld(scene,'high'), low=createSkyfallWorld(scene,'low');
  try {
    const find=(world)=>world.group.getObjectByName('Skyfall playable island terraces');
    const rich=find(high), plain=find(low);
    assert.ok(rich.isInstancedMesh && plain.isInstancedMesh);
    assert.equal(plain.material.color.getHex(),0x70a797);
    assert.equal(plain.material.vertexColors,false);
    assert.equal(plain.geometry.getAttribute('color'),undefined);
    assert.equal(rich.material.vertexColors,true);
    assert.equal(rich.material.transparent,false);
    assert.equal(rich.material.map,null);
    assert.deepEqual(rich.geometry.index.array.slice(0,plain.geometry.index.count),plain.geometry.index.array);
    assert.deepEqual(rich.geometry.attributes.position.array.slice(0,plain.geometry.attributes.position.array.length),plain.geometry.attributes.position.array);
    const color=rich.geometry.attributes.color, p=rich.geometry.attributes.position;
    const upper=[], lower=[];
    for(let i=0;i<color.count;i++){
      const radius=Math.hypot(p.getX(i),p.getZ(i));
      if(p.getY(i)>.03&&radius<.1)upper.push(color.getY(i));
      if(i<plain.geometry.attributes.position.count&&p.getY(i)<-.03&&radius>.9)lower.push(color.getY(i));
      assert.ok(color.getY(i)>color.getZ(i),'grass tint must be green rather than cyan');
    }
    assert.ok(upper.length&&lower.length);
    assert.ok(Math.min(...upper)>Math.max(...lower)*2,'moss shaded under the ledge');
  } finally {high.dispose();low.dispose();}
});

test('Skyfall keeps falling vines in the opaque turf mesh, below the cap with no extra bounds above the island',()=>{
  const scene=new Scene(),mid=createSkyfallWorld(scene,'medium'),low=createSkyfallWorld(scene,'low');
  try{
    const find=w=>w.group.getObjectByName('Skyfall playable island terraces');
    const rich=find(mid),plain=find(low),p=rich.geometry.attributes.position,b=plain.geometry.attributes.position;
    assert.ok(p.count>b.count && p.count-b.count<=130);
    assert.deepEqual(p.array.slice(0,b.count*3),b.array);
    assert.deepEqual(rich.geometry.index.array.slice(0,plain.geometry.index.count),plain.geometry.index.array);
    const color=rich.geometry.attributes.color;
    assert.equal(color.count,p.count);
    assert.ok(!rich.material.transparent);
    let largestDroop=0;
    for(let i=b.count;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Math.hypot(x,z)<=1.04+1e-6 && Math.hypot(x,z)>=.88);
      assert.ok(y<0);
      largestDroop=Math.max(largestDroop,-y);
      assert.ok(color.getY(i)>color.getZ(i));
    }
    assert.ok(largestDroop>=1.4 && largestDroop<=3.2);
  }finally {mid.dispose();low.dispose();}
});
