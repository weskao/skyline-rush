import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

function compiled(mesh) {
  const shader={...ShaderLib.standard,uniforms:{}};
  mesh.material.onBeforeCompile(shader,undefined);
  return shader;
}

test('Volcano gallery basalt shares one opaque layered-stone material; low switches it off and comfort keeps it static',()=>{
  const gallery=createVolcanicCrownChunk('ground-2',4,'medium');
  const ordinary=createVolcanicCrownChunk('ground-2',0,'medium');
  const low = createVolcanicCrownChunk('ground-2',4,'low');
  try{
    const left=gallery.group.getObjectByName('left-terrain'), right=gallery.group.getObjectByName('right-terrain');
    assert.equal(left.material,right.material,'both shoulders must remain eligible for exit packing');
    assert.equal(left.material.transparent,false);
    assert.equal(left.material.depthWrite,true);
    const shade=compiled(left);
    assert.match(shade.fragmentShader,/atlasBasaltSeam/);
    assert.match(shade.fragmentShader,/atlasGalleryBounce/);
    assert.equal(shade.uniforms.atlasGalleryStoneEnabled.value,1);
    assert.ok(shade.uniforms.atlasGalleryStoneBank.value.toArray().every(Number.isFinite));
    assert.doesNotMatch(compiled(ordinary.group.getObjectByName('left-terrain')).fragmentShader,/atlasGalleryBounce/);
    assert.doesNotMatch(compiled(low.group.getObjectByName('left-terrain')).fragmentShader,/atlasGalleryBounce/);
    const start=left.geometry.getAttribute('position');
    gallery.update(14,true,false);
    assert.equal(shade.uniforms.atlasGalleryStoneEnabled.value,0);
    gallery.update(26,true,true);
    assert.equal(shade.uniforms.atlasGalleryStoneEnabled.value,1,'reduced motion retains stationary basalt');
    assert.equal(left.geometry.getAttribute('position'),start);
    assert.equal(gallery.group.getObjectByName('volcanic-gallery-steam').visible,false);
  }finally{gallery.dispose();ordinary.dispose();low.dispose();}
});
