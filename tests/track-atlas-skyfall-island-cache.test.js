import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from '../src/courses/skyfall-archipelago.ts';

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

test('Skyfall approach crags reuse the existing island batches and stay beside every playable path',()=>{
  const expectedLocations=new Map();
  const paths=SKYFALL_COURSE.edges.flatMap(edge=>{
    const length=getSkyfallEdgeLength(edge.id);
    return Array.from({length:Math.floor(length/8)+1},(_,i)=>{
      const frame=sampleSkyfallRoad(edge.id,i*8);
      return {point:new THREE.Vector3(frame.point.x,frame.point.y,frame.point.z),width:frame.width};
    });
  });
  for(const quality of ['high','medium','low']){
    const world=createSkyfallWorld(new THREE.Scene(),quality);
    try{
      world.setFocus([{edgeId:'approach',localS:160},{edgeId:'approach',localS:740},{edgeId:'approach',localS:1440}]);
      world.group.updateMatrixWorld(true);
      const terraces=islands(world,'Skyfall playable island terraces');
      const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,120);
      const center=new THREE.Vector3();
      const seen=[];
      for(const chunk of world.group.children.filter(n=>n.name.startsWith('Skyfall streamed chunk approach:'))){
        const rock=chunk.children.filter(n=>n.name==='Skyfall playable hanging island meshes');
        const turf=chunk.children.filter(n=>n.name==='Skyfall playable island terraces');
        assert.equal(rock.length,turf.length);
        assert.ok(rock.length<=1,'do not add another draw for separate crags');
        if(!rock.length)continue;
        const [mesh]=rock, rockShape=mesh.geometry;
        rockShape.computeBoundingBox();
        const tx=new THREE.Matrix4();
        const base=mesh.userData.baseIslandCount;
        assert.equal(turf[0].count,mesh.count,'every mesa has a matching turf cap');
        assert.equal(turf[0].userData.baseIslandCount,base);
        for(let i=base;i<mesh.count;i++){
          mesh.getMatrixAt(i,tx);
          const box=rockShape.boundingBox.clone().applyMatrix4(tx);
          assert.match(chunk.name,/approach:[013]$/);
          if(i===mesh.userData.startTerraceIndex){
            // The apron support is a distinct, planned instance, not one of the tall crags
            // articulated over the stock shelf. Every corner is behind the track's start plane.
            assert.equal(chunk.name,'Skyfall streamed chunk approach:0');
            const f=sampleSkyfallRoad('approach',0);
            const p=new THREE.Vector3(f.point.x,f.point.y,f.point.z), along=new THREE.Vector3(...f.forward);
            for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])
              assert.ok(new THREE.Vector3(x,box.max.y,z).sub(p).dot(along)<-1);
            assert.ok(box.max.y<f.point.y-5);
            assert.equal(turf[0].userData.startTerraceIndex,i);
            continue;
          }
          for(const {point,width} of paths){
            const lateral=Math.hypot(Math.max(box.min.x-point.x,0,point.x-box.max.x),Math.max(box.min.z-point.z,0,point.z-box.max.z));
            assert.ok(lateral>width/2+5,'crag clears the nearest lane including alternative paths');
          }
          // Hanging islets float free by design; their own test covers them. Every crag stays rooted in an island.
          const islet=i>=mesh.count-mesh.userData.isletCount;
          if(!islet){
            assert.ok(box.max.y-box.min.y>45 && box.max.y-box.min.y<80);
            center.setFromMatrixPosition(tx);
            ray.ray.origin.set(center.x,box.max.y+3,center.z);
            const contact=ray.intersectObjects(terraces,false).find(hit=>hit.instanceId<hit.object.userData.baseIslandCount)?.point.y;
            assert.ok(contact>box.min.y+1&&contact<box.max.y-1,'crag base is actually buried in its floating island');
          }
          const cap=new THREE.Matrix4();
          turf[0].getMatrixAt(i,cap);
          assert.ok(Math.abs(cap.elements[13]-box.max.y)<.05,'turf cap lines up with the flat top');

          if(!islet)seen.push(tx.toArray());
        }
      }
      assert.equal(seen.length,quality==='low'?0:19,'both banks extend the same formations while retaining two existing draws per chunk');
      expectedLocations.set(quality,seen);
    }finally{world.dispose();}
  }
  assert.deepEqual(expectedLocations.get('high'),expectedLocations.get('medium'),'absolute cliff placements do not shift by quality');
});
