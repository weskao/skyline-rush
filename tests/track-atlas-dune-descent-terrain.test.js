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
    let joins=0;
    for(const [key,tile] of tiles){
      if(!tile.userData.descentScour)continue;
      const [x,z]=key.split(',').map(Number);
      for(const [dx,dz] of [[1,0],[0,1]]){
        const neighbor=tiles.get(`${x+dx},${z+dz}`);
        if(!neighbor)continue;
        const a=tile.geometry.attributes,b=neighbor.geometry.attributes;
        assert.equal(a.position.count,b.position.count);
        assert.equal(a.color.array.byteLength,b.color.array.byteLength);
        const n=Math.sqrt(a.position.count);
        for(let i=0;i<n;i++){
          const ai=dx?i*n+n-1:(n-1)*n+i, bi=dx?i*n:i;
          assert.equal(a.position.getY(ai),b.position.getY(bi));
          assert.equal(a.color.getX(ai),b.color.getX(bi));
          assert.equal(a.color.getY(ai),b.color.getY(bi));
          assert.equal(a.color.getZ(ai),b.color.getZ(bi));
          joins++;
        }
      }
    }
    assert.ok(joins>150,'must inspect real shared vertices through the descent');
  } finally {terrain.dispose();}
});

test('wind flutes carve a bounded, deterministic profile only into the exposed rock, not its base', async()=>{
 const {duneWindFlutes}=await import('../src/courses/dune-tempest-terrain.ts');
 assert.equal(typeof duneWindFlutes,'function');
 const values=[];
 for(let x=-1200;x<1200;x+=17){
  const z=x*.63+480;
  assert.equal(duneWindFlutes(x,z,0),0);
  const d=duneWindFlutes(x,z,1);
  assert.equal(d,duneWindFlutes(x,z,1));
  assert.ok(Number.isFinite(d)&&d>=0&&d<=3.8);
  assert.ok(Math.abs(duneWindFlutes(x,z,.5)*2-d)<1e-9);
  values.push(d);
 }
 assert.ok(values.some(x=>x>.9)&&values.some(x=>x<.05));
});
