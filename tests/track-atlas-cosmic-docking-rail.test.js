import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { poolStaticChunks, releaseStaticPool } from '../src/world-tour-batching.ts';

test('Cosmic docking curbs extend the finish vista in shared opaque batches, outside both lanes',()=>{
  const kit=createSceneryKit();
  const parent=new THREE.Group();
  try {
    assert.equal(kit.terrain('cosmic',69,false,true),null);
    assert.equal(kit.terrain('cosmic',96,false,false),null,'non-race preview should not extend past the endpoint');
    const first=kit.terrain('cosmic',82,false,true), second=kit.terrain('cosmic',83,false,true);
    const pastFinish=kit.terrain('cosmic',95,false,true);
    assert.ok(first && second && pastFinish,'rail should continue toward the end of the camera runout');
    parent.add(first,second,pastFinish);
    for(const [i,chunk] of [first,second,pastFinish].entries()){
      assert.equal(chunk.children.length,1);
      chunk.userData.chunkIndex=[82,83,95][i];
      const rail=chunk.children[0];
      assert.ok(rail.isInstancedMesh && !rail.material.transparent && rail.material.depthWrite);
      const geom=rail.geometry, pts=geom.getAttribute('position');
      assert.ok(geom.getAttribute('color')?.count===pts.count);
      assert.ok(pts.count<=130);
      assert.equal(rail.geometry,first.children[0].geometry);
      assert.equal(rail.material,first.children[0].material);
      const vector=new THREE.Vector3(), delta=new THREE.Vector3(), point=new THREE.Vector3(), transform=new THREE.Matrix4();
      const start=120*chunk.userData.chunkIndex;
      const samples=Array.from({length:65},(_,j)=>trackFrame('cosmic',start-4+j*2,true));
      for(let k=0;k<rail.count;k++){
        rail.getMatrixAt(k,transform);
        for(let v=0;v<pts.count;v++){
          point.fromBufferAttribute(pts,v).applyMatrix4(transform);
          let best=Infinity, lateral=0;
          for(const f of samples){
            delta.set(point.x-f.point.x,point.y-f.point.y,point.z-f.point.z);
            const along=Math.abs(delta.dot(vector.fromArray(f.forward)));
            if(along<best){best=along;lateral=delta.dot(vector.fromArray(f.right));}
          }
          assert.ok(Math.abs(lateral)>12.35,'curb entered the rendered road');
        }
      }
    }
    const pool=poolStaticChunks(parent,[first,second,pastFinish],null,2);
    assert.equal(pool.children.length,1,'the neighbouring curbs must instance into the same draw');
    assert.equal(pool.userData.drawsSaved,1);
    releaseStaticPool(pool);
    for(const root of [first,second,pastFinish])root.children[0].dispose();
  } finally {kit.dispose();}
});

test('the rendered Cosmic finish keeps docking guards and reuses the source across graphic tiers',async()=>{
  const {createWorldTourScene,roadObstacles}=await import('../src/world-tour-scene.js');
  const {RACE_TRACKS}=await import('../src/game.js');
  const scene=new THREE.Scene(), tour=createWorldTourScene(scene);
  try{
    const length=RACE_TRACKS.cosmic.length, sections=RACE_TRACKS.cosmic.sections;
    const physics=roadObstacles('cosmic');
    let rail;
    for(const tier of ['low','medium','high']){
      tour.update('cosmic',length-1,tier,sections,0,false,false,0,true);
      const firstPast=scene.getObjectByName('world-tour-cosmic-chunk-84');
      const source=firstPast?.getObjectByName('Cosmic docking runway guard rails');
      assert.ok(source?.isInstancedMesh,'missing guards beyond the line on '+tier);
      rail??=source.geometry;
      assert.equal(source.geometry,rail,'all graphics tiers share the same geometry');
      assert.ok(source.count<25,'bounded curb geometry per streamed chunk');
      const pool=scene.getObjectByName('World Tour shared draw batches');
      assert.ok(pool.children.filter(x=>x.geometry===rail).length<=7,'capped two-chunk draw buckets');
      assert.equal(roadObstacles('cosmic'),physics);
    }
  } finally {tour.dispose();}
});
