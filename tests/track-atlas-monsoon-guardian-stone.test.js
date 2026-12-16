import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('only the existing guardian backing gets opaque damp masonry courses', () => {
  const chunk = createMonsoonRuinsChunk({from:5280,to:5520,quality:'high'});
  try {
    const root = chunk.group.getObjectByName('monsoon-colossal-guardian-temple');
    const wall = root.getObjectByName('guardian fractured backing');
    const adjacent = [root.getObjectByName('colossal-ancient-guardian-face'),
      root.getObjectByName('moss-covered stepped sanctuary'),
      root.getObjectByName('carved temple pillar')];
    const program = material => {
      const shader = {uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
      material.onBeforeCompile(shader, undefined);
      return shader;
    };
    const shader = program(wall.material);
    assert.match(shader.vertexShader, /vGuardianStone = position/);
    assert.match(shader.fragmentShader, /guardianMortar[\s\S]+fwidth/);
    assert.notEqual(wall.material.customProgramCacheKey(), adjacent[2].material.customProgramCacheKey());
    for (const mesh of adjacent) assert.doesNotMatch(program(mesh.material).fragmentShader, /guardianMortar/);
    assert.ok(wall.material.depthWrite && !wall.material.transparent);
    assert.equal(wall.geometry.index.count, 9 * 36, 'keeps all nine existing stones');
    assert.equal(wall.geometry.attributes.position.count, 9 * 24);
    chunk.update(80,true,'low');
    assert.equal(wall.visible,false,'existing low tier still omits the backing');
  } finally {
    chunk.dispose();
  }
});
