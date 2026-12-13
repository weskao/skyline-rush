import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Scene } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('finite Canyon decorations extend their foot into the valley instead of floating above it',()=>{
  const scene=new Scene(), scenery=createClassicTrackScenery(scene), route=classicRoadRoute('canyon');
  const meshes=scenery.groups.canyon.children.slice(0,3);
  const matrix=new Matrix4(),world=new Matrix4();
  const bbox=(mesh,slot)=>{
    mesh.getMatrixAt(slot,matrix);
    mesh.geometry.computeBoundingBox();
    world.multiplyMatrices(mesh.matrixWorld,matrix);
    return new Box3().copy(mesh.geometry.boundingBox).applyMatrix4(world);
  };
  const update=(metres,quality='high',finite=true)=>{
    scenery.update('canyon',route,metres,quality,finite);
    scene.updateMatrixWorld(true);
  };
  const readGeom=mesh=>({
    indices:[...mesh.geometry.index.array],positions:[...mesh.geometry.attributes.position.array],
  });
  try {
    update(3650,'low');
    const stock=meshes.map(readGeom), mats=meshes.map(mesh=>mesh.material);
    for(const [metres,slot] of [[3650,3],[3810,7],[5345,8],[7770,5]]) {
      update(metres);
      const height=bbox(meshes[0],slot).min.y;
      assert.ok(height < -6.05,`the core rock at ${metres} m needs a valley footing; bottom ${height.toFixed(2)}`);
      const heights=meshes.map(mesh=>bbox(mesh,slot).min.y);
      assert.ok(Math.max(...heights)-Math.min(...heights)<.005,`all three rock foundations seat at the same height at ${metres} m`);
    }
    for(const [i,mesh] of meshes.entries()){
      const formed=readGeom(mesh), old=stock[i];
      assert.equal(mesh.material,mats[i]);
      assert.deepEqual(formed.indices,old.indices);
      assert.equal(formed.positions.length,old.positions.length);
      const zOffset=[0,.36,-.37][i];
      for(let j=0;j<old.positions.length;j+=3){
        const [x,y,z]=old.positions.slice(j,j+3);
        if(y===-.5){
          assert.ok(formed.positions[j+1]<y);
          const oldFoot=Math.hypot(x,z-zOffset), newFoot=Math.hypot(formed.positions[j],formed.positions[j+2]-zOffset);
          assert.ok(newFoot<=.81*oldFoot,'deep rock foot tapers under the original rock footprint');
        }else assert.deepEqual(formed.positions.slice(j,j+3),[x,y,z]);
      }
    }
    const detailed=meshes.map(x=>x.geometry);
    update(7770,'medium');
    assert.deepEqual(meshes.map(x=>x.geometry),detailed);
    update(7770,'low');
    assert.deepEqual(meshes.map(readGeom),stock);
    update(7770,'high',false);
    assert.deepEqual(meshes.map(readGeom),stock);
  } finally { scenery.dispose(); }
});
