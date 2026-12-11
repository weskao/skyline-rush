import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

test('five Skyfall cascades start in one batched rock lip and keep main and air lanes open',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'medium');
  try{
    world.group.updateMatrixWorld(true);
    const mouth=world.group.getObjectByName('Skyfall waterfall rock lips');
    assert.ok(mouth?.isInstancedMesh && mouth.count===5,'anchor each visible waterfall in one opaque rock batch');
    const falls=world.group.children.filter(o=>o.name==='Skyfall hanging waterfall');
    assert.equal(falls.length,5,'one sheet per location and no separate mist overlay');
    assert.equal(new Set(falls.map(o=>o.material)).size,1);
    const geometryBelow = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0),0,7);
    const node=new THREE.Vector3(), routes=SKYFALL_COURSE.edges.flatMap(({id})=>{
      const steps=Math.ceil(getSkyfallEdgeLength(id)/25);
      return Array.from({length:steps+1},(_,i)=>sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*i/steps));
    });
    const verifyEnvelope = bounds => {
      for(const {point,width} of routes){
        node.set(point.x,bounds.min.y,point.z);
        assert.ok(bounds.distanceToPoint(node)>width/2+12,
          'whole water or rock footprint must stay away from the sampled driving envelope');
      }
    };
    for(const fall of falls){
      const mesh=fall.geometry;
      const verts=mesh.getAttribute('position');
      assert.ok(verts.count>=30&&verts.count<=80,'tiered water, with a bounded vertex budget');
      assert.ok(mesh.getAttribute('uv')?.count===verts.count);
      mesh.computeBoundingBox();
      assert.ok(mesh.boundingBox.min.y < (fall===falls[3]?-70:-140) && mesh.boundingBox.max.y===0);
      assert.ok(mesh.boundingBox.min.z < -10,'fall fans away from the rock as gravity takes hold');
      verifyEnvelope(mesh.boundingBox.clone().applyMatrix4(fall.matrixWorld));
      geometryBelow.ray.origin.copy(fall.position).add(new THREE.Vector3(0,5,0));
      assert.ok(geometryBelow.intersectObject(mouth,false).length>0,'water mouth hovers above empty sky');
      for(let i=0;i<verts.count;i++){
        node.fromBufferAttribute(verts,i).applyMatrix4(fall.matrixWorld);
        for(const {point,width} of routes)assert.ok(Math.hypot(node.x-point.x,node.z-point.z)>width/2+20);
      }
    }
    const matrix=new THREE.Matrix4(), rockPosition=mouth.geometry.getAttribute('position');
    mouth.geometry.computeBoundingBox();
    for(let instance=0;instance<mouth.count;instance++){
      mouth.getMatrixAt(instance,matrix);
      verifyEnvelope(mouth.geometry.boundingBox.clone().applyMatrix4(matrix).applyMatrix4(mouth.matrixWorld));
      for(let i=0;i<rockPosition.count;i++){
        node.fromBufferAttribute(rockPosition,i).applyMatrix4(matrix).applyMatrix4(mouth.matrixWorld);
        for(const {point,width} of routes)assert.ok(Math.hypot(node.x-point.x,node.z-point.z)>width/2+20);
      }
    }
    world.update(9,false);
    assert.equal(falls[0].material.uniforms.flowTime.value,9);
    world.update(9,true);
    assert.equal(falls[0].material.uniforms.flowTime.value,0);
  } finally {world.dispose();}
});

test('Skyfall releases both streamed island and static waterfall-rock instance buffers once',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'low');
  let rockReleased=0,terraceReleased=0;
  const bank=world.group.getObjectByName('Skyfall waterfall rock lips');
  bank.addEventListener('dispose',()=>rockReleased++);
  const terrace=world.group.getObjectByName('Skyfall playable island terraces');
  terrace.addEventListener('dispose',()=>terraceReleased++);
  world.setFocus([{edgeId:'descent',localS:1400}]);
  assert.equal(terraceReleased,1);
  assert.equal(rockReleased,0);
  world.dispose();world.dispose();
  assert.equal(rockReleased,1);
  assert.equal(terraceReleased,1);
});

test('Skyfall waterfall ribbons keep a narrow rock contact and broaden below the crest',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try{
    const falls=world.group.children.filter(o=>o.name==='Skyfall hanging waterfall');
    for(const fall of falls){
      const p=fall.geometry.getAttribute('position');
      const middle=p.count/3, lip=p.getX(middle+1)-p.getX(middle);
      const drop=p.getX(2*middle-1)-p.getX(2*middle-2);
      assert.ok(drop>=lip*2.2,`lower sheet should fan out while the crest stays attached: ${drop/lip}`);
      assert.equal(p.count,42);
      assert.equal(fall.geometry.index.count,108);
    }
  }finally{world.dispose();}
});

test('the three native waterfall crests read from the road on the same side of each island',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try{
    const falls=world.group.children.filter(o=>o.name==='Skyfall hanging waterfall');
    const bank=[['approach',.8],['b-ground',.85],['descent',.64]];
    assert.equal(falls.length,bank.length+2);
    const opening=sampleSkyfallRoad('approach',getSkyfallEdgeLength('approach')*.102);
    const d0=new THREE.Vector3(falls[3].position.x-opening.point.x,0,falls[3].position.z-opening.point.z);
    assert.ok(d0.dot(new THREE.Vector3(opening.right[0],0,opening.right[2]).normalize()) < -70);
    for(const [i,[id,fraction]] of bank.entries()){
      const pose=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*fraction);
      const d=new THREE.Vector3(falls[i].position.x-pose.point.x,0,falls[i].position.z-pose.point.z);
      const side=d.dot(new THREE.Vector3(pose.right[0],0,pose.right[2]).normalize());
      assert.ok(side>=78&&side<=105,`waterfall ${id} is too far from the authored view: ${side}`);
      assert.ok(Math.abs(new THREE.Vector3(pose.forward[0],0,pose.forward[2]).normalize().dot(d))<.001);
    }
  }finally{world.dispose();}
});

test('the waterfall sheets show their face rather than disappearing edge-on from the approach',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try{
    world.group.updateMatrixWorld(true);
    const falls=world.group.children.filter(o=>o.name==='Skyfall hanging waterfall');
    for(const [i,[id,f]] of [['approach',.8],['b-ground',.85],['descent',.64]].entries()){
      const fall=falls[i], approach=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*f-240).point;
      const view=new THREE.Vector3(approach.x-fall.position.x,0,approach.z-fall.position.z).normalize();
      const face=new THREE.Vector3(0,0,1).transformDirection(fall.matrixWorld);
      assert.ok(Math.abs(face.dot(view))>=.72,`${id} water sheet is close to edge-on`);
    }
  }finally{world.dispose();}
});
