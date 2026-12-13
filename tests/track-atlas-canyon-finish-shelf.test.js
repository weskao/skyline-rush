import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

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

test('the existing Canyon finish shelf extends into the valley without adding drawn faces',()=>{
 const scene=new THREE.Scene(),kit=createClassicTrackScenery(scene),route=classicRoadRoute('canyon');
 try{
  kit.update('canyon',route,8421,'high');
  const mesh=scene.getObjectByName('Canyon finish · outer shelf'),detailed=mesh.geometry;
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,50);
  for(const s of [7790,8421,9200,9980]){
   const [x,z]=route.point(s,95),roadY=route.elevation(s);
   ray.ray.origin.set(x,roadY+4,z);
   const ground=ray.intersectObject(mesh,false)[0];
   assert.ok(ground&&ground.point.y<roadY-17,`the existing apron should expose a descending shelf at ${s} m`);
  }
  kit.update('canyon',route,8421,'low');
  assert.equal(detailed.index.count,mesh.geometry.index.count,'the farther slope only moves the outside vertices');
  const [x,z]=route.point(8421,95);
  ray.ray.origin.set(x,route.elevation(8421)+4,z);
  assert.deepEqual(ray.intersectObject(mesh,false),[],'Low retains the original narrower apron');
  kit.update('canyon',route,8421,'high',true,'storm');
  assert.deepEqual(ray.intersectObject(mesh,false),[],'manual weather keeps the original narrower apron');
 }finally{kit.dispose();}
});

test('only finite authored Canyon lowers the same plane along the finish shelf',()=>{
 const scene=new THREE.Scene(),box=new THREE.BoxGeometry(),backdrop=createClassicBackdrop(scene,box,()=>{});
 try{
  const y=(m,quality='high',id='canyon',endless=false,preset='track')=>{
   backdrop.updateSky(id,preset,endless,quality,11,m);
   return backdrop.sea.position.y;
  };
  const floor=backdrop.sea, material=floor.material, geometry=floor.geometry;
  assert.equal(y(7470),-6);assert.equal(y(10220),-6);
  assert.equal(y(8421),-33);assert.equal(y(8421,'medium'),-33);
  assert.ok(y(7620)>y(8421)&&y(10180)>y(9980));
  assert.equal(y(8421,'low'),-6);
  assert.equal(y(8421,'high','canyon',true),-6);
  assert.equal(y(8421,'high','canyon',false,'storm'),-6);
  assert.equal(y(8421,'high','aurora'),-6);
  assert.equal(backdrop.sea,floor);assert.equal(floor.material,material);assert.equal(floor.geometry,geometry);
 }finally{
  backdrop.disposeInactiveMountainGeometry();
  scene.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.();});
  box.dispose();
 }
});
