import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('Alpine snow-streaked granite reuses the paired terrain batch and leaves road, rails and Low alone', () => {
  const kit=createSceneryKit(), placed=[];
  try {
    const get=(i,low=false,finite=true,id='alpine')=>{
      const group=kit.terrain(id,i,low,true,null,true,finite);
      placed.push(group);
      assert.equal(group.children.length,1);
      return group.children[0];
    };
    const wall=get(27), next=get(28), standard=get(27,false,false), low=get(27,true), nonAlpine=get(27,false,true,'coastal');
    assert.equal(wall.material,next.material);
    assert.equal(wall.material.transparent,false);
    assert.equal(wall.material.map,null);
    assert.match(wall.material.customProgramCacheKey(),/alpine-snow-granite/);
    assert.doesNotMatch(standard.material.customProgramCacheKey(),/alpine-snow-granite/);
    assert.equal(low.geometry.getAttribute('alpineSlope'),undefined);
    assert.equal(nonAlpine.geometry.getAttribute('alpineSlope'),undefined);
    const a=wall.geometry.attributes.alpineSlope;
    assert.equal(a.count,wall.geometry.attributes.position.count);
    assert.deepEqual(wall.geometry.attributes.position.array,standard.geometry.attributes.position.array);
    assert.deepEqual(wall.geometry.index.array,standard.geometry.index.array);
    assert.deepEqual(wall.geometry.attributes.color.array,standard.geometry.attributes.color.array);
    const pack=a.array;
    assert.equal(pack[0],0,'inner shoulder ring has no relief');
    assert.ok(pack[2]>.8);
    assert.ok(pack.filter(v=>v===0).length>pack.length*.50,'rack, stonework, and runway hardware remain untextured');
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    wall.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fwidth\(alpineVeinPhase\)/);
    assert.match(shader.fragmentShader,/float alpineFractureBreak = smoothstep/);
    assert.match(shader.fragmentShader,/float alpineFrac = alpineFractureBreak/);
    assert.doesNotMatch(shader.fragmentShader,/\btexture\(|\bdiscard\s*;/);
  } finally {placed.forEach(group=>group.children.forEach(mesh=>mesh.geometry.dispose()));kit.dispose();}
});
