import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

function islands(world,meshName) {
  return world.group.children.flatMap(chunk=>chunk.children).filter(node=>node.name===meshName);
}

test('Skyfall island chunks share their geometry and material, but release instance data on unload',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try{
    world.setFocus([{edgeId:'approach',localS:60},{edgeId:'descent',localS:1000}]);
    for(const meshName of ['Skyfall playable hanging island meshes','Skyfall playable island terraces']) {
      const instances=islands(world,meshName);
      assert.ok(instances.length>=3);
      assert.ok(instances.every(mesh=>mesh.isInstancedMesh));
      assert.equal(new Set(instances.map(mesh=>mesh.geometry)).size,1);
      assert.equal(new Set(instances.map(mesh=>mesh.material)).size,1);
      assert.equal(new Set(instances.map(mesh=>mesh.instanceMatrix)).size,instances.length);
    }
    const active=islands(world,'Skyfall playable island terraces').find(mesh=>mesh.parent.name.includes('approach'));
    const fixture=active.geometry,coat=active.material;
    let chunkDisposals=0, geometryDisposals=0, materialDisposals=0;
    active.addEventListener('dispose',()=>chunkDisposals++);
    fixture.addEventListener('dispose',()=>geometryDisposals++);
    coat.addEventListener('dispose',()=>materialDisposals++);
    world.setFocus([{edgeId:'descent',localS:1000}]);
    assert.equal(chunkDisposals,1);
    assert.equal(geometryDisposals,0);
    assert.equal(materialDisposals,0);
    world.setFocus([{edgeId:'approach',localS:60}]);
    assert.equal(islands(world,active.name)[0].geometry,fixture);
    assert.equal(islands(world,active.name)[0].material,coat);
    world.dispose(); world.dispose();
    assert.equal(geometryDisposals,1);
    assert.equal(materialDisposals,1);
  } finally { world.dispose(); }
});

test('Skyfall cliff strata taper irregularly without widening the rock or pulling away from the turf rim',()=>{
  const world=createSkyfallWorld(new THREE.Scene(),'high');
  try {
    const rock=islands(world,'Skyfall playable hanging island meshes')[0].geometry;
    const verts=rock.getAttribute('position');
    const bands=new Map();
    for(let i=0;i<verts.count;i++){
      const y=verts.getY(i), r=Math.hypot(verts.getX(i),verts.getZ(i));
      assert.ok(r<=1.000001,'no vertex may extend beyond the original padded island radius');
      if(r>.001) {
        if(!bands.has(y)) bands.set(y,[]);
        bands.get(y).push(r);
      }
    }
    const [widest,...below]=[...bands.entries()].sort((a,b)=>a[0]-b[0]);
    assert.ok(widest[1].every(r=>r>=.955),'grass still overlaps a continuous cliff rim');
    assert.ok(below.every(([,radii])=>Math.max(...radii)-Math.min(...radii)>.035),'each rock seam must visibly vary in depth');
    for(const n of rock.getAttribute('normal').array)assert.ok(Number.isFinite(n));
    assert.equal(verts.count,new THREE.ConeGeometry(1,1.7,11,3).getAttribute('position').count);
  } finally { world.dispose(); }
});
