import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { applyCanyonRockPatina, canyonRockDetail } from '../src/canyon-rock-patina.ts';
test('Canyon fractures vary by world position without changing meshes or Low material', () => {
  const material=new MeshStandardMaterial({vertexColors:true});
  const strength={value:1}, shader={...ShaderLib.standard,uniforms:{}};
  try {
    applyCanyonRockPatina(material,strength);
    material.onBeforeCompile(shader,undefined);
    assert.equal(shader.uniforms.atlasSandstoneDetail,strength);
    assert.match(shader.vertexShader,/instanceMatrix\s*\*\s*vec4/);
    assert.match(shader.fragmentShader,/canyonVerticalJoint/);
    assert.match(shader.fragmentShader,/canyonJointSeed/);
    assert.match(shader.fragmentShader,/canyonStoneGrit/);
    assert.match(shader.fragmentShader,/fwidth\(vertical\)/);
    assert.equal(material.map,null);
    assert.equal(material.transparent,false);
    assert.equal(canyonRockDetail('low'),0);
  } finally { material.dispose(); }
});
