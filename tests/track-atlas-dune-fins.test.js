import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { sampleRoute, routeLength } from '../src/course-route-frame.ts';

const length=id=>routeLength(graph,id),sample=(id,s)=>sampleRoute(graph,id,s);
const name='Dune layered wind-eroded sandstone fins';

test('layered Dune fins are a bounded opaque mesh confined outside the driving and flight corridors',()=>{
  const scene=new THREE.Scene(),id='rock-gate-descent';
  const full=createDuneTempestVisualChunk(scene,id,0,length(id),length,sample);
  try{
    const mesh=full.group.getObjectByName(name);
    assert.ok(mesh?.isMesh && mesh.material.vertexColors && mesh.material.depthWrite && !mesh.material.transparent);
    const vertices=mesh.geometry.getAttribute('position'), colors=mesh.geometry.getAttribute('color');
    assert.equal(vertices.count,colors.count);
    assert.ok(vertices.count>210&&vertices.count<1800);
    assert.ok(new Set(colors.array).size>=24);
    const roads=graph.edges.flatMap(edge=>Array.from({length:Math.ceil(length(edge.id)/12)},(_,i)=>sample(edge.id,i*12)));
    const v=new THREE.Vector3();
    for(let i=0;i<vertices.count;i++){
      v.fromBufferAttribute(vertices,i);
      for(const {point:p,width} of roads)
        assert.ok(Math.hypot(v.x-p[0],v.z-p[2])>width/2+7,'fin or its footing enters a race line');
    }
    for(let i=0;i<vertices.count;i++){
      const normal=mesh.geometry.getAttribute('normal');
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-4);
    }
    const pieces=[[0,340],[340,720],[720,length(id)]].map(([lo,hi])=>createDuneTempestVisualChunk(scene,id,lo,hi,length,sample));
    const joined=pieces.flatMap(p=>Array.from(p.group.getObjectByName(name).geometry.getAttribute('position').array));
    assert.deepEqual(joined,[...vertices.array],'entering the sector from another chunk must not reseed fins');
    pieces.forEach(p=>p.dispose());
    const air=createDuneTempestVisualChunk(scene,'canyon-air-crossing',0,length('canyon-air-crossing'),length,sample);
    assert.equal(air.group.getObjectByName(name),undefined);
    air.dispose();
  } finally {full.dispose();}
});

test('Dune striated fin bases meet the visible sand mesh rather than floating',async()=>{
  const {createDuneTerrain}=await import('../src/courses/dune-tempest-terrain.ts');
  const scene=new THREE.Scene(),terrain=createDuneTerrain();
  scene.add(terrain.group);
  terrain.group.updateMatrixWorld(true);
  const sender=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,170);
  for(const id of ['rock-gate-descent','canyon-approach']){
    const chunk=createDuneTempestVisualChunk(scene,id,0,length(id),length,sample);
    try {
      const points=chunk.group.getObjectByName(name).geometry.getAttribute('position');
      // Each fin has five base vertices and the same eight baked mineral bands.
      assert.equal(points.count%40,0);
      for(let i=0;i<points.count;i+=40)for(let j=0;j<5;j++){
        const x=points.getX(i+j),y=points.getY(i+j),z=points.getZ(i+j);
        sender.ray.origin.set(x,y+80,z);
        const ground=sender.intersectObjects(terrain.group.children,false)[0];
        assert.ok(ground && ground.point.y>=y-.15,`${id} has an unsupported stone base at ${i+j}`);
      }
    } finally {chunk.dispose();}
  }
  terrain.dispose();
});

test('Dune mineral bands differ on exposed and sheltered fin faces without re-seeding across a stream split',()=>{
  const scene=new THREE.Scene(),id='rock-gate-descent';
  const cuts=[[0,length(id)],[0,340],[340,720],[720,length(id)]];
  const pieces=cuts.map(([lo,hi])=>createDuneTempestVisualChunk(scene,id,lo,hi,length,sample));
  try{
    const layers=pieces.map(s=>s.group.getObjectByName(name).geometry.getAttribute('color'));
    assert.deepEqual(layers.slice(1).flatMap(a=>Array.from(a.array)),Array.from(layers[0].array));
    // Within one band a brightness-only coating retains the same red/green ratio.
    // The lee-side mineral colour is a different hue, not a new mesh or a light.
    const coats=Array.from({length:5},(_,i)=>layers[0].getX(20+i)/layers[0].getY(20+i));
    assert.ok(Math.max(...coats)-Math.min(...coats)>.14,'same-band windward and lee sides need distinct hues');
  }finally{pieces.forEach(s=>s.dispose());}
});

test('Dune fin fractures reuse the existing rock draw and scale with live quality changes',()=>{
  const scene=new THREE.Scene(), id='rock-gate-descent';
  const chunk=createDuneTempestVisualChunk(scene,id,0,length(id),length,sample,'high');
  try{
    const mesh=chunk.group.getObjectByName(name),{geometry,material}=mesh;
    const indices=geometry.index.array.slice(),positions=geometry.attributes.position.array.slice();
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    material.onBeforeCompile(shader);
    const detail=shader.uniforms.atlasSandstoneDetail;
    assert.ok(detail.value>.7);
    assert.match(shader.fragmentShader,/canyonVerticalJoint/);
    assert.match(shader.vertexShader,/vCanyonStone = position/);
    chunk.update(1,'medium',false);
    assert.ok(detail.value>.3&&detail.value<.7);
    chunk.update(2,'low',true);
    assert.equal(detail.value,0);
    assert.equal(mesh.material,material);
    assert.equal(mesh.geometry,geometry);
    assert.deepEqual(geometry.index.array,indices);
    assert.deepEqual(geometry.attributes.position.array,positions);
    assert.equal(chunk.group.children.filter(x=>x.name===name).length,1);
  }finally{chunk.dispose();}
});
