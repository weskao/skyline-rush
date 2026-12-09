import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

test('Skyfall air gaps have solid-looking rock rims under real takeoffs and landings only',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try {
    for(const edge of SKYFALL_COURSE.edges.filter(e=>e.mode==='air')){
      const [gap]=edge.gaps;
      world.setFocus([{edgeId:edge.id,localS:gap.from},{edgeId:edge.id,localS:gap.to}]);
      const rims=[];
      world.group.traverse(o=>{if(o.isMesh&&o.name===`Skyfall ${edge.id} flight cliff plinths`)rims.push(o);});
      assert.ok(rims.length>=1 && rims.length<=2,`expected a support batch on ${edge.id}`);
      const verts=[];
      for(const rim of rims){
        assert.equal(rim.material.transparent,false);
        assert.equal(rim.material.depthWrite,true);
        assert.ok(rim.material.vertexColors);
        assert.ok(rim.geometry.index.count<=720);
        const p=rim.geometry.attributes.position;
        for(let i=0;i<p.count;i++)verts.push(new THREE.Vector3().fromBufferAttribute(p,i));
      }
      const len=getSkyfallEdgeLength(edge.id);
      const ground=[];
      for(let s=0;s<=len;s+=2)ground.push([s,new THREE.Vector3().copy(sampleSkyfallRoad(edge.id,s).point)]);
      let start=0,end=0;
      for(const v of verts){
        const [s,p]=ground.reduce((a,b)=>Math.hypot(v.x-b[1].x,v.z-b[1].z)<Math.hypot(v.x-a[1].x,v.z-a[1].z)?b:a);
        assert.ok(s < gap.from+2 || s > gap.to-2,`${edge.id} ${s} unexpectedly in open gap`);
        assert.ok(v.y<p.y-.55,`${edge.id} ${s} intersects landing pavement`);
        if(s<gap.from)start++; if(s>gap.to)end++;
      }
      assert.ok(start>=20&&end>=20);
      world.group.updateMatrixWorld(true);
      const clearance=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0),0,8);
      for(const road of SKYFALL_COURSE.edges.filter(e=>e.mode==='ground')){
        for(let s=0;s<getSkyfallEdgeLength(road.id);s+=12){
          const f=sampleSkyfallRoad(road.id,s);
          for(const lane of [-.45,0,.45]){
            clearance.ray.origin.copy(f.point).addScaledVector(new THREE.Vector3(...f.right),lane*road.width);
            assert.equal(clearance.intersectObjects(rims,false).length,0,`${edge.id} over ${road.id} ${s} lane ${lane}`);
          }
        }
      }
      let released=false;rims[0].geometry.addEventListener('dispose',()=>released=true);
      world.setFocus([{edgeId:'approach',localS:0}]);
      assert.equal(released,true);
    }
  } finally { world.dispose(); }
});
