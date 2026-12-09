import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { sampleRoute, routeLength } from '../src/course-route-frame.ts';

const id='rock-gate-descent',width=graph.edges.find(e=>e.id===id).width/2;
test('Dune descent has broken red sandstone shelves behind a clean scree verge',()=>{
  const terrain=createDuneTerrain();
  try {
    terrain.group.updateMatrixWorld(true);
    const size=192, tiles=new Map(terrain.group.children.map(o=>[`${Math.floor(o.position.x/size)},${Math.floor(o.position.z/size)}`,o]));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    let high=0,low=0,red=0,verge=0;
    const at=(f,x)=>{
      const p=new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right),x);
      ray.ray.origin.copy(p);ray.ray.origin.y+=220;
      const object=tiles.get(`${Math.floor(p.x/size)},${Math.floor(p.z/size)}`);
      assert.ok(object);
      const hit=ray.intersectObject(object,false)[0];
      return {y:hit.point.y,road:p.y,green:object.geometry.attributes.color.getY(hit.face.a)};
    };
    for(let s=110;s<routeLength(graph,id)-100;s+=26){
      const f=sampleRoute(graph,id,s);
      for(const sign of [-1,1]){
        const near=at(f,sign*(width+5));
        assert.ok(near.y<near.road-.25);
        assert.equal(near.green,1,'track shoulder must not get shelf color');
        const toe=at(f,sign*(width+44));
        if(toe.green<.95&&toe.y<toe.road+18) verge++;
        const face=at(f,sign*(width+82));
        if(face.y>=face.road+25) high++;
        else if(face.y<face.road+19) low++;
        if(face.green<.77) red++;
      }
    }
    assert.ok(high>12 && low>12, `need stepped walls and gaps, got ${high}/${low}`);
    assert.ok(red>14 && verge>14,`need layered faces and a lower colored scree verge, got ${red}/${verge}`);
    assert.equal(new Set(terrain.group.children.map(o=>o.material)).size,1);
  } finally {terrain.dispose();}
});
