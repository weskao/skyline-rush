import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('the opening Cosmic station is an opaque, reusable outer shell that leaves flight and vista gaps',()=>{
  const kit=createSceneryKit();
  try{
    const first=kit.terrain('cosmic',3), next=kit.terrain('cosmic',4,true);
    assert.ok(first && next);
    assert.equal(kit.terrain('cosmic',8),null,'leave a clean vista of the planet');
    assert.equal(kit.terrain('cosmic',27,false,true)?.children.length,1);
    assert.equal(first.children.length,1);
    assert.equal(next.children.length,1);
    const a=first.children[0], b=next.children[0];
    assert.equal(a.name,'Cosmic orbital station outer shell');
    assert.ok(a.isInstancedMesh && b.isInstancedMesh);
    assert.equal(a.geometry,b.geometry);
    // Detail tiers share the facade, but Low keeps the unlit legacy material.
    const detailedNext=kit.terrain('cosmic',4,false).children[0];
    const legacyFirst=kit.terrain('cosmic',3,true).children[0];
    assert.equal(a.material,detailedNext.material);
    assert.equal(b.material,legacyFirst.material);
    assert.notEqual(a.material,b.material);
    for(const hull of [a,b]){
      assert.ok(!hull.material.transparent && hull.material.depthWrite && hull.material.vertexColors);
    }
    assert.ok(a.count<=7 && b.count<=5);
    const point=new THREE.Vector3(), delta=new THREE.Vector3(), right=new THREE.Vector3();
    const m=new THREE.Matrix4(), repeated=a.geometry.getAttribute('position');
    const f=Array.from({length:67},(_,i)=>trackFrame('cosmic',354+i*2,true));
    for(let instance=0;instance<a.count;instance++) {
      a.getMatrixAt(instance,m);
      for(let i=0;i<repeated.count;i++){
        point.fromBufferAttribute(repeated,i).applyMatrix4(m);
        let best=Infinity,lateral=0;
        for(const x of f){
          delta.set(point.x-x.point.x,point.y-x.point.y,point.z-x.point.z);
          const along=Math.abs(delta.dot(right.fromArray(x.forward)));
          if(along<best){best=along;lateral=delta.dot(right.fromArray(x.right));}
        }
        assert.ok(lateral<-14,'station enters travel space');
      }
    }
  }finally{kit.dispose();}
});
