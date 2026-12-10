import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Scene, Vector3, Raycaster } from 'three';
import { createWorldTourScene, roadObstacles } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';
import { COASTAL_SEA_LEVEL } from '../src/coastal-waterline.ts';
import { trackPoint } from '../src/track-paths.ts';

test('the finite sea arch stands in the water as one irregular rock mesh, not two cones',()=>{
  const graph=new Scene(), world=createWorldTourScene(graph);
  const s=4840, track='coastal', sections=RACE_TRACKS[track].sections;
  const arch=()=>world.landmarks().find(o=>o.userData.entry.kind==='arch');
  const sample=(quality,endless=false)=>{
    world.update(track,s,quality,sections,0,false,endless);
    graph.updateMatrixWorld(true);
    const body=arch(), sceneHeight=trackPoint(track,s,endless).y, bounds=new Box3().setFromObject(body);
    return {body,status:body.userData.entry.kind,bounds,sceneHeight};
  };
  try{
    const a=sample('high');
    assert.equal(a.body.children.length,1);
    const mesh=a.body.children[0];
    assert.equal(mesh.name,'Coastal natural sea arch');
    assert.ok(mesh.geometry.index.count/3<300);
    assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
    assert.ok(mesh.geometry.getAttribute("normal").getX(14)<-.7,"outer cliff faces light outward");
    assert.ok(a.bounds.min.y+a.sceneHeight<COASTAL_SEA_LEVEL);
    assert.ok(a.bounds.max.y+a.sceneHeight>COASTAL_SEA_LEVEL+42);
    assert.ok(a.bounds.max.y+a.sceneHeight<COASTAL_SEA_LEVEL+78);
    const ray=new Raycaster(a.body.localToWorld(new Vector3(0,12,38)),new Vector3(0,0,1).transformDirection(a.body.matrixWorld).negate());
    assert.equal(ray.intersectObject(mesh).length,0,'rock arch retains an opening at the waterline');
    for(const [quality,endless] of [['low',false],['high',true]]){
      const old=sample(quality,endless); assert.notEqual(old.body.children[0].name,mesh.name);
      assert.ok(old.bounds.max.y+old.sceneHeight>COASTAL_SEA_LEVEL+78);
    }
    assert.equal(sample('medium').body.children[0].name,mesh.name);
    assert.deepEqual(roadObstacles(track),[]);
  }finally{world.dispose();}
});
