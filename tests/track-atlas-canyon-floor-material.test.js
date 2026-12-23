import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene, Vector3 } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

test('the finite Canyon floor adds world-anchored sandstone grain without changing the shared ravine mask or draw',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const backdrop=createClassicBackdrop(scene,box,()=>{});
  const {sea,updateSky}=backdrop, origin=new Vector3(-115,4,-570);
  try {
    const originalCount=scene.children.length, geometry=sea.geometry, material=sea.material;
    updateSky('canyon','track',false,'high',0,5345,origin);
    const cutFloor=sea.geometry;
    const floor=material.uniforms.canyonFloorOrigin?.value;
    assert.ok(floor,'the existing ground plane needs stable canyon material coordinates');
    assert.deepEqual(floor.toArray(),[-115,-570,1]);
    assert.match(material.fragmentShader,/canyonSandstoneGrain/);
    assert.match(material.fragmentShader,/p\.xz\s*\+\s*canyonFloorOrigin\.xy/);
    const cut=material.uniforms.canyonRavine.value;
    cut.set(1,2,.6,.8);
    origin.set(-135,2,-590);
    updateSky('canyon','track',false,'medium',12,5380,origin);
    assert.deepEqual(floor.toArray(),[-135,-590,.65]);
    assert.deepEqual(cut.toArray(),[1,2,.6,.8]);
    assert.equal(scene.children.length,originalCount);
    // 5345-5380 m lie in the descent cut: the same one floor mesh, one cut geometry kept between updates.
    assert.notEqual(cutFloor,geometry);
    assert.equal(sea.geometry,cutFloor);
    assert.equal(sea.material,material);
    for (const [id,preset,endless,quality] of [
      ['canyon','track',false,'low'],['canyon','sunny',false,'high'],
      ['canyon','track',true,'high'],['aurora','track',false,'high'],['neon','track',false,'high'],
    ]) {
      updateSky(id,preset,endless,quality,12,5380,origin);
      assert.deepEqual(floor.toArray(),[0,0,0]);
      assert.equal(sea.geometry,geometry);
    }
  } finally {
    backdrop.disposeInactiveMountainGeometry();
    for(const mesh of scene.children)if(mesh.isMesh){mesh.geometry.dispose();mesh.material.dispose();}
  }
});
