import assert from 'node:assert/strict';
import test from 'node:test';
import {ShaderLib} from 'three';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';

test('only the existing two inward gallery rib groups get a height-faded packed basalt stamp',()=>{
  const parts=[];
  const chunk=(n,q='medium')=>{
    const c=createVolcanicCrownChunk('ground-2',n,q);parts.push(c);return c;
  };
  try{
    for(const [n,delta] of [[4,0],[5,48],[6,48],[7,0]]){
      const c=chunk(n),right=c.group.getObjectByName('right-terrain'),left=c.group.getObjectByName('left-terrain');
      const mask=right.geometry.getAttribute('volcanicRibFace');
      assert.ok(mask.normalized);
      assert.equal(mask.count,right.geometry.attributes.position.count);
      assert.ok(mask.array instanceof Uint8Array);
      assert.equal(mask.array.filter(v=>v!==0).length,delta);
      assert.equal(mask.array.filter(v=>v===1).length,delta/2);
      assert.equal(mask.array.filter(v=>v===255).length,delta/2);
      assert.equal(left.geometry.getAttribute('volcanicRibFace').array.filter(v=>v!==0).length,0);
      assert.equal(right.material,left.material);
      const shader={...ShaderLib.standard,uniforms:{}};
      right.material.onBeforeCompile(shader,undefined);
      assert.match(shader.vertexShader,/attribute float volcanicRibFace/);
      assert.match(shader.fragmentShader,/fwidth\(atlasRibCourse\)/);
      c.update(0,true,false);
      assert.equal(shader.uniforms.atlasGalleryStoneEnabled.value,0);
      c.update(6,true,true);
      assert.equal(shader.uniforms.atlasGalleryStoneEnabled.value,1);
    }
    assert.equal(chunk(5,'low').group.getObjectByName('right-terrain').geometry.getAttribute('volcanicRibFace'),undefined);
  } finally {parts.forEach(c=>c.dispose());}
});
