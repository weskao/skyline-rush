import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, RepeatWrapping, Scene, Vector3 } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';

test('Taipei reuses one opaque paved sidewalk map across chunks, quality tiers and visits', () => {
  const scene=new Scene(), world=createWorldTourScene(scene);
  try {
    world.update('taipei',450,'medium');
    const sidewalk=scene.getObjectByName('World Tour sidewalk');
    assert.ok(sidewalk?.isInstancedMesh && sidewalk.material.depthWrite && !sidewalk.material.transparent);
    const tile=sidewalk.material.map, geometry=sidewalk.geometry;
    assert.ok(tile.isDataTexture && tile.generateMipmaps);
    assert.equal(tile.name,'Taipei brick sidewalk joints');
    assert.equal(tile.image.data.length,64*64*4);
    assert.deepEqual(tile.repeat.toArray(),[4,6]);
    const matrix=new Matrix4();
    sidewalk.getMatrixAt(6,matrix);
    assert.ok(Math.abs(new Vector3().setFromMatrixScale(matrix).x-6.8)<.001);
    assert.equal(tile.wrapS,RepeatWrapping);
    assert.equal(tile.wrapT,RepeatWrapping);
    assert.equal(sidewalk.material.roughnessMap,null,'no second texture lookup');
    const data=tile.image.data;
    assert.ok(new Set(data).size>26);
    world.update('taipei',2300,'low');
    assert.equal(sidewalk.geometry,geometry);
    assert.equal(sidewalk.material.map,tile);
    world.update('tokyo',200,'low');
    assert.notEqual(sidewalk.material.map,tile);
    sidewalk.getMatrixAt(6,matrix);
    assert.ok(Math.abs(new Vector3().setFromMatrixScale(matrix).x-3.2)<.001);
    world.update('taipei',980,'high');
    assert.equal(sidewalk.material.map,tile);
    let disposed=0;
    tile.addEventListener('dispose',()=>disposed++);
    world.dispose();
    assert.equal(disposed,1);
  } catch (error) {
    world.dispose();
    throw error;
  }
});
