import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { framePoint, sampleSkyfallRoad } from '../src/courses/skyfall-world-roads.ts';
import { SKYFALL_OBSTACLES } from '../src/courses/skyfall-archipelago.ts';

test('Skyfall road obstacles are drawn as weathered rock at their unchanged solid place and size',()=>{
  for(const quality of ['low','medium','high']){
    const world=createSkyfallWorld(new THREE.Scene(),quality);
    try{
      for(const o of SKYFALL_OBSTACLES){
        world.setFocus([{edgeId:o.edgeId,localS:o.distance}]);
        const label=`${quality} ${o.id} ${o.kind}`, found=[];
        world.group.traverse(n=>{if(n.userData.skyfallObstacleId===o.id)found.push(n);});
        assert.equal(found.length,1,`${label}: one draw per obstacle`);
        const [mesh]=found, column=o.kind==='column', height=column?6:2;
        assert.ok(mesh.position.distanceTo(framePoint(sampleSkyfallRoad(o.edgeId,o.distance),o.lateral,height))<1e-6,`${label} moved`);
        const {position,color}=mesh.geometry.attributes;
        assert.ok(color,`${label} is one flat colour`);
        assert.ok(mesh.material.vertexColors&&!mesh.material.transparent,label);
        const v=new THREE.Vector3(), tones=new Set(), warm=new THREE.Color();
        let near=Infinity, far=0;
        for(let i=0;i<position.count;i++){
          v.fromBufferAttribute(position,i);
          warm.fromBufferAttribute(color,i); tones.add(warm.getHexString());
          const reach=column?Math.hypot(v.x,v.z):v.length();
          if(!column||reach>.01){near=Math.min(near,reach/o.radius);far=Math.max(far,reach/o.radius);}
        }
        assert.ok(tones.size>=12,`${label}: ${tones.size} tones`);
        // The drawn rock fills the solid part and never sticks out of it.
        assert.ok(far<=1.0001&&far>=.97,`${label} reach ${far}`);
        assert.ok(near>=(column?.6:.79),`${label} hollow ${near}`);
        assert.ok(position.count<=960,`${label}: ${position.count} vertices`);
      }
    }finally{world.dispose();}
  }
});
