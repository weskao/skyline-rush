import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { addWetReflections } from '../src/courses/stormline-road-material.ts';

test('Stormline wet rail sheen is narrow and uses the reference amber and cool cyan',()=>{
  const material = new THREE.MeshStandardMaterial({roughness:.78});
  try {
    const flash={value:.3};
    addWetReflections(material,flash);
    const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/atlasEdge = smoothstep\(0\.32, 0\.5/);
    assert.match(shader.fragmentShader,/vec3 atlasRailAmber = vec3\(0\.245, 0\.112, 0\.028\)/);
    assert.match(shader.fragmentShader,/vec3 atlasRailCyan = vec3\(0\.026, 0\.18, 0\.23\)/);
    assert.doesNotMatch(shader.fragmentShader,/0\.24, 0\.055, 0\.24/);
    assert.equal(shader.uniforms.atlasStormFlash,flash);
    assert.equal(material.depthWrite,true);
    assert.equal(material.transparent,false);
    assert.equal(material.map,null);
  } finally { material.dispose(); }
});
