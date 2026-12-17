import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';

const compile = (material) => {
  const shader = { uniforms:{}, vertexShader:ShaderLib.basic.vertexShader, fragmentShader:ShaderLib.basic.fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};
test('Harbor shore wave phase holds in reduced motion, resumes without a jump, and leaves Low stock', () => {
  const scene = new Scene(), harbor = createCircuitScene(scene);
  try {
    harbor.update(980, 'high', 29);
    const sea = scene.getObjectByName('Harbor rocky waterfront sea');
    const geometry = sea.geometry, color = geometry.getAttribute('color');
    const high = compile(sea.material);
    const clock = high.uniforms.harborSurfTime;
    assert.ok(clock, 'native existing opaque sea must have a working surf clock');
    assert.match(high.fragmentShader, /vHarborShore/);
    assert.equal(sea.material.transparent,false);
    const edge = geometry.getAttribute('harborShoreOffset');
    assert.equal(edge.count, geometry.getAttribute('position').count);
    assert.ok(edge.array[0] < 0 && edge.array.at(-1) > 3000);
    const start = clock.value;
    harbor.update(980,'high',32);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',35,true);
    assert.equal(clock.value,start+3, 'the visible authored phase does not jump on entry to reduced motion');
    harbor.update(980,'medium',42,true);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',42,false);
    assert.equal(clock.value,start+3);
    harbor.update(980,'medium',45,false);
    assert.equal(clock.value,start+6);
    harbor.update(980,'low',50);
    assert.equal(compile(sea.material).uniforms.harborSurfTime,undefined);
    assert.equal(sea.geometry,geometry);
    assert.equal(sea.geometry.getAttribute('color'),color);
  } finally { harbor.dispose(); }
});
