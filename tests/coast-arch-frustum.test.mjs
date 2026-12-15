import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Sphere, Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {COAST_PIECES,COAST_FAR_LOD,coastChunkWindow,coastFarWindow,createCoastModelLayer} from '../src/coast-scenery-glb.ts';

test('the Coast arch pool uses conservative bounds refreshed only when placements change',()=>{
  const source=new Group(), geometry=new BoxGeometry(14,14,19), material=new MeshStandardMaterial();
  for(const key of new Set([...COAST_PIECES,...Object.values(COAST_FAR_LOD)])){
    const group=new Group();group.name=key;
    const front=new Mesh(geometry,material);group.add(front);
    if(key==='sea_arch'){
      // Opposite-facing parts reuse the same geometry/material in the shipped asset.
      const back=new Mesh(geometry,material);back.rotation.y=Math.PI;
      back.position.set(0,7,5);group.add(back);
    }
    source.add(group);
  }
  const root=new Group(), stamps=[], stock=createCoastModelLayer(source,{begin(){},stamp(...v){stamps.push(v);},end(){}});
  root.add(...stock.meshes);
  const route=classicRoadRoute('coast'), at=5030, opts=coastChunkWindow(at,'high');
  const arch=root.getObjectByName('sea_arch'), cliff=root.getObjectByName('cliff_a');
  assert.equal(arch.frustumCulled,true);
  assert.equal(cliff.frustumCulled,false);
  stock.place(route,opts,0,undefined,coastFarWindow(at,'high'));
  assert.equal(arch.count,2,'the actual late arch packs both source transforms');
  assert.ok(arch.boundingSphere.radius>0);
  const individual=new Sphere(), matrices=new Matrix4();
  geometry.computeBoundingSphere();
  for(let i=0;i<arch.count;i++){
    arch.getMatrixAt(i,matrices);
    individual.copy(geometry.boundingSphere).applyMatrix4(matrices);
    assert.ok(arch.boundingSphere.center.distanceTo(individual.center)+individual.radius<=arch.boundingSphere.radius+1e-6);
  }
  const [x,z]=route.point(at);
  root.position.set(-x,0,-z);root.updateMatrixWorld(true);
  const camera=new PerspectiveCamera(70,16/9,.1,5000);
  camera.position.set(0,6,10);
  camera.lookAt(0,0,-80);camera.updateMatrixWorld(true);
  const visible=new Frustum(), projection=new Matrix4();
  const hasArch=()=>visible.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsObject(arch);
  assert.equal(hasArch(),false,'behind a normal forward-facing runout view');
  camera.lookAt(arch.boundingSphere.center.clone().applyMatrix4(arch.matrixWorld));camera.updateMatrixWorld(true);
  assert.equal(hasArch(),true,'reverse/gallery or secondary views must still draw the visible arch');
  const centers=arch.boundingSphere.center.clone();
  stock.place(route,opts,200,undefined,coastFarWindow(at,'high'));
  assert.ok(Math.abs(arch.boundingSphere.center.z-centers.z-200)<1e-5);
  assert.ok(stamps.length>0,'frustum policy does not change water stamps or placement');
  const atNext=5180;
  stock.place(route,coastChunkWindow(atNext,'high'),200,undefined,coastFarWindow(atNext,'high'));
  assert.equal(arch.count,0);
  assert.equal(coastChunkWindow(at,'low'),null);
  stock.place(route,opts,0,undefined,coastFarWindow(at,'high'));
  assert.equal(arch.count,2);
  assert.ok(arch.boundingSphere.center.distanceTo(centers)<1e-5,'re-entering the arch window repairs cached bounds');
  stock.dispose();
});
