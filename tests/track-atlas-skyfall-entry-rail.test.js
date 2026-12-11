import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

const rails=world=>{
  const group=[];
  world.group.traverse(o=>{if(o.name==='Skyfall approach outer rail')group.push(o);});
  return group;
};
test('Skyfall entrance and first waterfall get opaque cliff-edge guards while Low and all air gaps are untouched',()=>{
  const high=createSkyfallWorld(new Scene(),'high'),low=createSkyfallWorld(new Scene(),'low');
  try{
    high.setFocus([{edgeId:'approach',localS:189}]);
    low.setFocus([{edgeId:'approach',localS:189}]);
    const first=rails(high);
    assert.equal(first.length,1,'entrance rail belongs to its existing first road chunk');
    assert.equal(rails(low).length,0);
    assert.equal(first[0].material.transparent,false);
    const f=sampleSkyfallRoad('approach',130),want=new Vector3(f.point.x,f.point.y,f.point.z)
      .addScaledVector(new Vector3(...f.right),f.width*.5+.555).addScaledVector(new Vector3(...f.up),.915);
    want.set(...want.toArray().map(Math.fround));
    const p=first[0].geometry.attributes.position,v=new Vector3();
    assert.ok(Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).equals(want)).some(Boolean));
    let retired=0;
    first[0].geometry.addEventListener('dispose',()=>retired++);
    high.setFocus([{edgeId:'approach',localS:1680}]);low.setFocus([{edgeId:'approach',localS:1680}]);
    assert.equal(retired,1,'the entry piece is released when the streamed tile leaves');
    const second=rails(high);
    assert.equal(second.length,2);
    assert.equal(rails(low).length,0);
    assert.ok(second.every(mesh=>mesh.material===first[0].material));
    for(const piece of second)piece.geometry.addEventListener('dispose',()=>retired++);
    high.setFocus([{edgeId:'a-air',localS:500}]);low.setFocus([{edgeId:'a-air',localS:500}]);
    assert.equal(retired,3,'all three inactive rail geometry buffers are disposed');
    assert.equal(rails(high).length,0,'never places a barrier in the air corridor');
    assert.equal(rails(low).length,0);
  }finally{
    low.dispose();high.dispose();
  }
});
