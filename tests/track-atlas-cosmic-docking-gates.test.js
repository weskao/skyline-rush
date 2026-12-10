import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCosmicDockingGates } from '../src/cosmic-docking-gates.ts';
import { trackFrame } from '../src/track-paths.ts';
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

test('finite Mid/High docking grows into an illuminated bay without enclosing the flight corridor',()=>{
  const surface=new THREE.MeshStandardMaterial({vertexColors:true});
  const scene=createSceneryKit();
  const current=createCosmicDockingGates(9600,9720,surface);
  const old=createCosmicDockingGates(9600,9720,surface,false);
  const assembledGates=createCosmicDockingGates(9600,10320,surface);
  try {
    assert.ok(current?.isInstancedMesh && old?.isInstancedMesh);
    const body=current.geometry;
    assert.notEqual(body,old.geometry);
    body.computeBoundingBox(); old.geometry.computeBoundingBox();
    assert.ok(body.boundingBox.max.z>=23&&body.boundingBox.min.z<=-23);
    assert.ok(old.geometry.boundingBox.max.z<6&&old.geometry.boundingBox.min.z>-6);
    assert.ok(body.boundingBox.max.x>32&&body.boundingBox.min.x>-28,'service wing remains right of the two original legs');
    const local=new THREE.Mesh(body,surface);
    const ray=(x,y,z,dx,dy,dz,max=75)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,dy,dz),0,max)
      .intersectObject(local);
    for(let x=-14;x<=14;x+=2) for(let y=0;y<=15;y+=1.25)
      assert.equal(ray(x,y,-35,0,0,1).length,0);
    for(const z of [-19,-6,6,19]){
      const ceiling=ray(0,15,z,0,1,0,12)[0];
      assert.ok(ceiling&&ceiling.point.y>20,'a navigable interior has a roof at every fixture position');
      assert.ok(ray(0,15,z,1,0,0,44)[0].point.x>=18);
    }
    const mode=(low,finite)=>{
      const chunk=scene.terrain('cosmic',80,low,true,null,true,finite);
      const gates=chunk.getObjectByName('Cosmic docking bay frames');
      chunk.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
      return gates.geometry;
    };
    assert.equal(mode(false,true),body);
    assert.equal(mode(false,false),old.geometry);
    assert.equal(mode(true,true),old.geometry);
    assert.equal(mode(true,false),old.geometry);
    const matrix=new THREE.Matrix4(), raycaster=new THREE.Raycaster();
    for(const [i,station] of [9630,10250].entries()){
      assembledGates.getMatrixAt(i,matrix);
      const assembled=new THREE.Mesh(body,surface);
      assembled.matrixWorld.copy(matrix);
      for(const d of [-18,0,18])for(const x of [-12,0,12]){
        const f=trackFrame('cosmic',station+d,true);
        const up=new THREE.Vector3(...f.up);
        raycaster.set(new THREE.Vector3(f.point.x,f.point.y,f.point.z)
          .addScaledVector(new THREE.Vector3(...f.right),x).addScaledVector(up,15),up);
        const hit=raycaster.intersectObject(assembled)[0];
        assert.ok(hit&&hit.distance>=5&&hit.distance<=10,'shell follows both race approaches with flight clearance');
      }
    }
    assert.ok(body.getAttribute('position').count<=450);
  } finally { current?.dispose(); old?.dispose(); assembledGates?.dispose(); scene.dispose(); surface.dispose(); }
});
