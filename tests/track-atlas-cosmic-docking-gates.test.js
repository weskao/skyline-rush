import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCosmicDockingGates } from '../src/cosmic-docking-gates.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('the Cosmic bays share an opaque frame and leave a full flight envelope to the finish',()=>{
  const surface=new THREE.MeshStandardMaterial({vertexColors:true});
  const first=createCosmicDockingGates(9600,9720,surface);
  const next=createCosmicDockingGates(10200,10320,surface);
  assert.ok(first?.isInstancedMesh && next?.isInstancedMesh);
  assert.equal(first.count,1);
  assert.equal(first.geometry,next.geometry);
  assert.ok(!surface.transparent && surface.depthWrite);
  const p=first.geometry.getAttribute('position');
  assert.equal(first.geometry.getAttribute('color').count,p.count);
  assert.ok(p.count<=450);
  // Check the actual triangles as well as vertices: long crossmembers could otherwise span the lane.
  const local=new THREE.Mesh(first.geometry,surface);
  for(let x=-12;x<=12;x+=2) for(let y=0;y<=15;y+=1.25)
    assert.equal(new THREE.Raycaster(new THREE.Vector3(x,y,-20),new THREE.Vector3(0,0,1),0,45).intersectObject(local).length,0);
  assert.equal(createCosmicDockingGates(9720,9840,surface),null);
  first.dispose(); next.dispose(); surface.dispose();
});

test('Cosmic frame streams at the timing approach and its runout, never when that runout is disabled',()=>{
  const kit=createSceneryKit();
  try {
    const names=chunk=>chunk?.children.map(m=>m.name)??[];
    assert.ok(names(kit.terrain('cosmic',80)).includes('Cosmic docking bay frames'));
    assert.ok(names(kit.terrain('cosmic',85,true,true)).includes('Cosmic docking bay frames'));
    assert.equal(kit.terrain('cosmic',85,false,false),null);
    assert.ok(!names(kit.terrain('cosmic',84,true,true)).includes('Cosmic docking bay frames'));
  } finally {kit.dispose();}
});
