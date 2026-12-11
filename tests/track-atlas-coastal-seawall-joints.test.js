import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('the coastal sea wall has physically recessed sea-side outlets and modular cap joints',()=>{
  const kit=createSceneryKit();
  try{
    const group=kit.build('coastal','sea-wall');
    group.updateMatrixWorld(true);
    const segments=group.children.filter(o=>o.name==='Sea wall cap section');
    const slots=group.children.filter(o=>o.name==='Sea wall sea-side fascia');
    assert.equal(group.children.length,5,'footing and four reusable instance groups');
    const another=kit.build('coastal','sea-wall');
    assert.notEqual(another.children[0],group.children[0]);
    assert.equal(another.children[1].geometry,group.children[1].geometry);
    assert.equal(another.children[1].material,group.children[1].material);
    assert.equal(segments.length,1);
    assert.equal(segments[0].count,5);
    assert.equal(slots.length,1);
    assert.equal(slots[0].count,7);
    const matrix=new THREE.Matrix4(), cube=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
    const spans=Array.from({length:segments[0].count},(_,i)=>{
      segments[0].getMatrixAt(i,matrix);
      return cube.clone().applyMatrix4(matrix);
    });
    for(let i=1;i<spans.length;i++) assert.ok(spans[i].min.z-spans[i-1].max.z>=.06);
    const ray=new THREE.Raycaster(new THREE.Vector3(5,.5,-8),new THREE.Vector3(-1,0,0),0,8);
    const pocket=ray.intersectObjects(group.children,false)[0];
    ray.ray.origin.z=-7;
    const face=ray.intersectObjects(group.children,false)[0];
    assert.ok(face.point.x>pocket.point.x+.14,'the outlet reveals an inset under the seaward fascia');
    const bounds=new THREE.Box3().setFromObject(group);
    assert.deepEqual(bounds.min.toArray().map(n=>Math.round(n*10)),[-21,0,-125]);
    assert.deepEqual(bounds.max.toArray().map(n=>Math.round(n*10)),[21,53,125]);
  }finally{kit.dispose();}
});
