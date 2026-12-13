import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('Canyon finish has a continuous outboard rock shelf beneath the curb and past the finish',()=>{
 const scene=new THREE.Scene(),kit=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
 try{
  kit.update('canyon',route,8800,'medium');
  const mesh=scene.getObjectByName('Canyon finish · outer shelf');
  assert.ok(mesh?.isMesh&&mesh.visible);
  assert.ok(!mesh.material.transparent&&mesh.material.depthWrite);
  const geo=mesh.geometry,p=geo.getAttribute('position');
  assert.ok(geo.index.count/3<2100,'one small opaque surface for the apron');
  assert.equal(geo.getAttribute('color').count,p.count);
  for(let i=0;i<p.count;i++)assert.ok(route.offset(p.getX(i),p.getZ(i),80)>13,'even a nearby section stays clear');
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,20);
  for(const s of [7600,8194,8853,9970,10140]){
   const [x,z]=route.point(s,27), roof=route.elevation(s);
   ray.ray.origin.set(x,roof+2,z);
   const apron=ray.intersectObject(mesh,false)[0];
   assert.ok(apron&&apron.point.y<roof-.3&&apron.point.y>roof-10,'a shelf descends out of the road at each station');
   const [px,pz]=route.point(s,11.6);
   ray.ray.origin.set(px,roof+2,pz);
   assert.equal(ray.intersectObject(mesh,false).length,0,'no added surface under the car');
  }
  kit.update('canyon',route,8950,'high');
  assert.equal(mesh.geometry,geo);
  kit.update('canyon',route,3700,'high');
  assert.equal(mesh.visible,false);
  kit.update('aurora',classicRoadRoute('aurora'),8400,'high');
  assert.equal(mesh.visible,false);
 }finally{kit.dispose();}
 assert.equal(scene.getObjectByName('Canyon finish · outer shelf'),undefined);
});
