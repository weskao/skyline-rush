import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createCanyonBridgeScenery } from '../src/canyon-bridge-scenery.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

const route=classicRoadRoute('canyon');
const ENDS=[{s:CANYON_GAP.from,into:1},{s:CANYON_GAP.to,into:-1}];
function withBridge(check){
  const scene=new THREE.Scene(),kit=createCanyonBridgeScenery(scene);
  try{
    kit.update(route,3750,new THREE.Vector3(),'high');
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    scene.updateMatrixWorld(true);
    check(mesh);
    assert.equal(scene.children.length,1,'one mesh, one draw');
  }finally{kit.dispose();}
}

test('the broken deck shows a closed slab from the road surface down to its masonry',()=>{
  withBridge(mesh=>{
    const ray=new THREE.Raycaster(),open=[];
    for(const {s,into} of ENDS)for(let lane=-11.5;lane<=11.5;lane+=.5)for(const depth of [.08,.2,.35,.5,.8]){
      const height=route.elevation(s)-depth;
      const [x,z]=route.point(s+into*6,lane),[tx,tz]=route.point(s,lane);
      const from=new THREE.Vector3(x,height,z),to=new THREE.Vector3(tx,height,tz);
      ray.set(from,to.clone().sub(from).normalize());
      const hit=ray.intersectObject(mesh)[0];
      if(!hit||hit.distance>from.distanceTo(to)+1.3)open.push(`${s}:${lane}:${depth}`);
    }
    assert.deepEqual(open,[],'the ravine shows between the road and the blocks');
  });
});

test('torn reinforcement hangs out of both slab ends, under the road',()=>{
  withBridge(({geometry})=>{
    const p=geometry.getAttribute('position');
    for(const {s,into} of ENDS){
      const [ex,ez]=route.point(s),yaw=route.heading(s),deck=route.elevation(s);
      const tips=new Set();
      for(let i=0;i<geometry.userData.bridgeStructuralVertices;i++){
        const dx=p.getX(i)-ex,dz=p.getZ(i)-ez;
        const out=into*(dx*Math.sin(yaw)-dz*Math.cos(yaw)),lane=dx*Math.cos(yaw)+dz*Math.sin(yaw);
        if(out<.6||out>1.5||Math.abs(lane)>12)continue;
        assert.ok(p.getY(i)<deck-1,'a rod tip droops below the deck');
        tips.add(Math.round(lane/.5));
      }
      assert.ok(tips.size>=14,`${s} m shows ${tips.size} rod tips`);
    }
  });
});
