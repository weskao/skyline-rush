import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { alpineTrainHead, createAlpineRackTrain } from '../src/alpine-rack-train.ts';
import { alpineRackHeight, alpineRackPoint } from '../src/alpine-rack-bed.ts';
import { ALPINE_RACK_PORTALS } from '../src/alpine-rack-portals.ts';

test('Alpine train moves along absolute rail mileage and parks in reduced motion',()=>{
  assert.equal(alpineTrainHead(9,false)-alpineTrainHead(7,false),21);
  assert.equal(alpineTrainHead(7,true),alpineTrainHead(90,true));
  assert.equal(alpineTrainHead(NaN,false),alpineTrainHead(0,false));
});

test('three shared Alpine cars sit over the real rack rail and do not cross a portal end',()=>{
  const layer=new THREE.Group(), train=createAlpineRackTrain(layer);
  const mesh=train.root.children[0], stamp=new THREE.Matrix4();
  try {
    assert.equal(train.root.children.length,1);
    assert.ok(mesh.isInstancedMesh);
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    assert.ok(24.075+min.x>21.15 && 24.075+max.x<27.10,'wheel sets fit the stone tunnel opening');
    assert.ok(min.y>=-.0001 && max.y+.36<4.2,'wheels meet the rail top and the roof clears the overhead line');
    train.update(3750,15,false);
    assert.ok(train.root.visible);
    assert.equal(mesh.count,3);
    for (let i=0;i<3;i++) {
      const s=alpineTrainHead(15,false)-i*16;
      mesh.getMatrixAt(i,stamp);
      const actual=new THREE.Vector3().setFromMatrixPosition(stamp);
      const expected=new THREE.Vector3(...alpineRackPoint(s,24.075,alpineRackHeight(s)+.36));
      assert.ok(actual.distanceTo(expected)<.004);
      assert.ok(new THREE.Vector3(0,1,0).transformDirection(stamp).y>.92,'rail grade keeps the car upright');
    }
    const version=mesh.instanceMatrix.version;
    train.update(3750,15,false);
    assert.equal(mesh.instanceMatrix.version,version);
    const [first,last]=ALPINE_RACK_PORTALS;
    for(let t=0;t<200;t+=.25){
      train.update(4000,t,false);
      if(!train.root.visible)continue;
      const s=alpineTrainHead(t,false);
      for(let i=0;i<3;i++){
        const centre=s-i*16;
        if(centre<first.front-19||centre>last.front+19)continue;
        assert.ok(centre-6.9>first.back&&centre+6.9<last.back);
      }
    }
    train.update(0,15,false);
    assert.equal(train.root.visible,false);
    const wrapped = Array.from({length:220},(_,t)=>t).find(t=>alpineTrainHead(t,false)<first.front-19);
    assert.ok(Number.isFinite(wrapped));
    train.update(first.front,wrapped,false);
    assert.equal(train.root.visible,false);
    train.update(first.front,wrapped,false);
    assert.equal(train.root.visible,false,'a cached empty pass must stay hidden');
  } finally {train.dispose();}
  assert.equal(layer.children.length,0);
});

test('parking Alpine for another course frees only GPU buffers and keeps the original car batch on re-entry',()=>{
  const layer=new THREE.Group(), train=createAlpineRackTrain(layer);
  const cars=train.root.children[0];
  const original=cars.geometry.attributes.position.array;
  let geometryDisposals=0, instanceDisposals=0;
  cars.geometry.addEventListener('dispose',()=>geometryDisposals++);
  cars.addEventListener('dispose',()=>instanceDisposals++);
  try {
    train.update(3700,20,false);
    train.park();
    train.park();
    assert.equal(train.root.parent,null,'parked rails must be outside the shader warmup tree');
    assert.deepEqual([geometryDisposals,instanceDisposals],[1,1]);
    train.update(3700,20,false);
    assert.equal(train.root.parent,layer);
    assert.equal(train.root.children[0],cars);
    assert.equal(cars.geometry.attributes.position.array,original);
    assert.equal(train.root.visible,true);
  } finally {train.dispose();}
});
