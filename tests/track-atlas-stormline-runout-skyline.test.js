import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { STORMLINE_TRACK } from '../src/courses/stormline-megacity-race.ts';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';
import { STORMLINE_MEGACITY } from '../src/courses/stormline-megacity.ts';

test('terminal service buildings have a tight skyline batch and reuse the existing facade material',()=>{
  const id='skyline-finish', length=stormlineRoadLength(id), from=Math.floor((length-.00001)/300)*300;
  const frame=sampleStormlineRoad(id,length), right=new Vector3(frame.right[0],0,frame.right[2]).normalize();
  const forward=new Vector3(right.z,0,-right.x), name='stormline:terminal-skyline';
  const road=STORMLINE_MEGACITY.edges.find(e=>e.id===id);
  const scene=new Scene(), race=createStormlineRaceScene(scene);
  const chunk=scene.getObjectByName(`stormline:chunk:${id}:${from}`);
  const low=createStormlineChunk(id,from,length,sampleStormlineRoad,'low');
  try{
    const existing=chunk.getObjectByName(`stormline:buildings:${id}`), finish=STORMLINE_TRACK.length;
    race.update(finish-900,0,false,'high');assert.ok(!scene.getObjectByName(name),'no terminal batch allocated');
    race.update(finish+80,0,false,'low');assert.ok(!scene.getObjectByName(name),'no terminal batch allocated');
    race.update(finish+80,0,false,'high');
    const tail=scene.getObjectByName(name);
    assert.ok(tail?.isInstancedMesh && existing?.isInstancedMesh);
    assert.equal(tail.material,existing.material,'use the worn city glass and window shader already on the last chunk');
    assert.equal(tail.count,8);
    assert.equal(tail.geometry.index.count/3*tail.count,96,'a tight batch must never redraw the whole substation');
    assert.equal(low.group.getObjectByName(name),undefined);
    const mat=new Matrix4(), anchor=new Vector3(...frame.point), centre=new Vector3(), size=new Vector3();
    const facade=tail.geometry.getAttribute('atlasStormFacade');
    for(let i=0;i<tail.count;i++){
      tail.getMatrixAt(i,mat);centre.setFromMatrixPosition(mat).sub(anchor);size.setFromMatrixScale(mat);
      assert.ok(centre.dot(forward)>30&&centre.dot(forward)<470);
      assert.ok(Math.abs(centre.dot(right))-Math.hypot(size.x,size.z)/2>road.width/2+18);
      assert.ok(facade.getX(i)>=4&&facade.getY(i)>=4);
      assert.ok(centre.y+anchor.y-size.y/2<=.01,'buildings sit on the city floor');
    }
    race.update(finish-900,0,false,'high');assert.equal(tail.visible,false);
    race.update(finish+80,0,false,'low');assert.equal(tail.visible,false);
    race.update(finish+80,0,false,'high');assert.equal(tail.visible,true);
    assert.equal(chunk.children.filter(o=>o.isInstancedMesh).length,1);
  }finally{race.dispose();low.dispose();}
});
