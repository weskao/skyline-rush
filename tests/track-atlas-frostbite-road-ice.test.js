import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

test('glacial ice changes shading on the shared opaque road, without another mesh or a Low shader swap', () => {
  const scene = new THREE.Scene(), race = createFrostbiteRaceScene(scene);
  try {
    race.update(900,'medium');
    const road = race.group.getObjectByName('race-road');
    const material = road.material, geometry = road.geometry;
    const hook = material.onBeforeCompile;
    assert.equal(material.transparent,false);
    assert.equal(material.depthWrite,true);
    assert.match(material.customProgramCacheKey(), /frostbite-road-ice/);
    const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.standard.vertexShader, fragmentShader:THREE.ShaderLib.standard.fragmentShader };
    hook(shader,null);
    assert.match(shader.vertexShader,/atlasIcePosition = position.xz/);
    assert.match(shader.fragmentShader,/roughnessFactor = mix\(roughnessFactor/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \+=/);
    assert.equal(shader.uniforms.atlasIceStrength.value,1);
    race.update(957,'low');
    assert.equal(shader.uniforms.atlasIceStrength.value,0);
    assert.equal(material.onBeforeCompile,hook);
    assert.equal(road.material,material);
    assert.equal(road.geometry,geometry);
    race.update(963,'high');
    assert.equal(shader.uniforms.atlasIceStrength.value,1);
  } finally { race.dispose(); }
});
