import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

test('Canyon bridge ends expose supported deck and never fill the flight gap',()=>{
  const scene=new THREE.Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  try{
    scenery.update('canyon',route,CANYON_GAP.from-100,'medium');
    const kit=scene.getObjectByName('Canyon broken bridge structure');
    assert.ok(kit?.isMesh && kit.visible);
    assert.ok(kit.material.depthWrite && !kit.material.transparent);
    const geom=kit.geometry, pos=geom.getAttribute('position');
    assert.equal(geom.getAttribute('color').count,pos.count);
    const bridgeCount=geom.userData.bridgeStructuralVertices;
    assert.ok(bridgeCount>=144 && bridgeCount<=1200 && pos.count<=1500,'bounded one-draw bridge and valley mesh');
    let departure=0,arrival=0;
    const samples=Array.from({length:490},(_,i)=>{
      const s=3450+i*1.25, [x,z]=route.point(s), yaw=route.heading(s);
      return {s,x,z, fx:Math.sin(yaw),fz:-Math.cos(yaw),rx:Math.cos(yaw),rz:Math.sin(yaw)};
    });
    for(let i=0;i<bridgeCount;i++){
      let best=Infinity,station=0,lane=0;
      for(const p of samples){
        const dx=pos.getX(i)-p.x,dz=pos.getZ(i)-p.z;
        const along=Math.abs(dx*p.fx+dz*p.fz);
        if(along<best){
          best=along;station=p.s;lane=dx*p.rx+dz*p.rz;
        }
      }
      assert.ok(station<CANYON_GAP.from+1.5||station>CANYON_GAP.to-1.5,'mesh spans the flying gap');
      assert.ok(pos.getY(i)<route.elevation(station)+.02,'mesh is above the skid surface');
      assert.ok(Math.abs(lane)<14,'bridge body escapes the authored deck edge');
      if(pos.getY(i)<route.elevation(station)-35)station<CANYON_GAP.from ? departure++ : arrival++;
    }
    assert.ok(departure>=8&&arrival>=8,'real concrete piers reach well below both slabs');
    scenery.update('canyon',route,CANYON_GAP.to+35,'high');
    assert.equal(kit.geometry,geom,'tiers and motion should reuse geometry');
    scenery.update('canyon',route,5600,'low');
    assert.equal(kit.visible,false,'do not draw far beyond the valley');
    scenery.update('aurora',classicRoadRoute('aurora'),3672,'high');
    assert.equal(kit.visible,false);
  }finally{
    scenery.dispose();
    assert.equal(scene.getObjectByName('Canyon broken bridge structure'),undefined);
  }
});

test('the Canyon ravine reveals a real floor below the bridge and restores the common backdrop', async()=>{
  const {createClassicBackdrop}=await import('../src/classic-backdrop.ts');
  const scene=new THREE.Scene(), route=classicRoadRoute('canyon');
  const box=new THREE.BoxGeometry();
  const {sea}=createClassicBackdrop(scene,box,()=>{});
  const scenery=createClassicTrackScenery(scene,sea);
  try{
    scenery.update('canyon',route,3560,'medium');
    const cut=sea.material.uniforms.canyonRavine?.value;
    assert.ok(cut?.isVector4 && cut.z*cut.z+cut.w*cut.w>.98);
    assert.match(sea.material.fragmentShader,/discard/);
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    const pos=mesh.geometry.getAttribute('position'), count=mesh.geometry.userData.bridgeStructuralVertices;
    assert.ok(count<pos.count && count>140,'the ravine must share the same opaque mesh, after the bridge vertices');
    let deepest=Infinity;
    for(let n=count;n<pos.count;n++)deepest=Math.min(deepest,pos.getY(n));
    assert.ok(deepest<route.elevation(3752)-75,'visible valley floor must lie below the concrete supports');
    const worldGround=sea.position.y+route.elevation(3560);
    scenery.update('canyon',route,3880,'low');
    assert.ok(Math.abs(sea.position.y+route.elevation(3880)-worldGround)<1e-5);
    scenery.update('aurora',classicRoadRoute('aurora'),3555,'medium');
    assert.equal(cut.z,0);
    assert.equal(cut.w,0);
    assert.equal(sea.position.y,-6);
  }finally{scenery.dispose();box.dispose();}
});
