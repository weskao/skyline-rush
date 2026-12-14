import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { stormlineLightningEnvelope } from '../src/courses/stormline-lightning.ts';

test('Stormline distant lightning is sparse, bounded, irregular and reconstructible from race time', () => {
  const peaks = [];
  let previous = 0;
  for (let frame = 0; frame < 100 * 120; frame++) {
    const t = frame / 120, value = stormlineLightningEnvelope(t);
    assert.ok(value >= 0 && value <= 1);
    if (value > 0 && previous === 0) peaks.push(t);
    previous = value;
  }
  assert.ok(peaks.length > 4 && peaks.length < 9);
  const gaps = peaks.slice(1).map((x, i) => x - peaks[i]);
  assert.ok(Math.min(...gaps) > 9);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 1);
  for (const t of [-1, NaN, Infinity]) assert.equal(stormlineLightningEnvelope(t), 0);
});

test('measured Stormline draws one depth-tested distant bolt only during an eligible pulse and reuses road materials', () => {
  const scene = new THREE.Scene();
  const storm = createStormlineRaceScene(scene);
  const bolt = storm.group.getObjectByName('stormline:distant-lightning');
  const road = storm.group.getObjectByName('stormline:road:final-interchange');
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <emissivemap_fragment>' };
  road.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /atlasStormFlash/);
  assert.equal(road.material.transparent, false);
  assert.ok(bolt.isLineSegments && bolt.material.depthTest && !bolt.material.depthWrite);
  assert.ok(bolt.geometry.getAttribute('position').count >= 32);
  assert.ok(bolt.geometry.boundingBox.min.y > 125);
  const pulse = Array.from({ length: 1200 }, (_, i) => i / 120).find(t => stormlineLightningEnvelope(t) > .7);
  assert.ok(pulse > 1);
  for (const [distance, time, reduced, quality] of [
    [0, pulse, false, 'high'], [13600, 0, false, 'high'], [13600, pulse, true, 'high'],
    [13600, pulse, false, 'medium'], [13600, pulse, false, 'low'],
  ]) {
    storm.update(distance, time, reduced, quality);
    assert.equal(bolt.visible, false);
    assert.equal(shader.uniforms.atlasStormFlash.value, 0);
  }
  const positions = bolt.geometry.getAttribute('position');
  storm.update(13600, pulse, false, 'high');
  assert.equal(bolt.visible, true);
  assert.ok(bolt.material.opacity > 0 && bolt.material.opacity <= .52);
  assert.ok(shader.uniforms.atlasStormFlash.value > 0 && shader.uniforms.atlasStormFlash.value <= 1);
  assert.equal(bolt.geometry.getAttribute('position'), positions);
  storm.hide();
  assert.equal(bolt.visible, false);
  assert.equal(shader.uniforms.atlasStormFlash.value, 0);
  let disposed = 0, materialDisposed = 0;
  bolt.geometry.addEventListener('dispose', () => disposed++);
  bolt.material.addEventListener('dispose', () => materialDisposed++);
  storm.dispose(); storm.dispose();
  assert.equal(disposed, 1);
  assert.equal(materialDisposed, 1);
  assert.equal(bolt.parent, null);
});
