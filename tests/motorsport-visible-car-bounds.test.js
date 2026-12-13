import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCarBounds} from '../src/car-bounds.ts';

test('tight portrait framing excludes mesh layers and the effects rack',()=>{
  const camera=new THREE.PerspectiveCamera(50,.5,.1,100);
  const car=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(1,1,3));
  const hidden=new THREE.Mesh(new THREE.BoxGeometry(60,60,60));
  hidden.layers.set(7);
  const dust=new THREE.Mesh(new THREE.BoxGeometry(50,50,50));
  car.add(body,hidden,dust);
  const probe=camera.clone(), eye=new THREE.Vector3(0,1,8), look=new THREE.Vector3();
  const {projectedCarBounds}=createCarBounds(probe,camera,car,()=>dust);
  const measured=projectedCarBounds(eye,look,true,undefined,50,true);
  car.remove(hidden,dust);
  assert.deepEqual(measured,projectedCarBounds(eye,look,true,undefined,50,true));
  assert.ok(measured.minX>-.5 && measured.maxX<.5);
  assert.deepEqual(measured,projectedCarBounds(eye,look,false,undefined,50,true));
});
