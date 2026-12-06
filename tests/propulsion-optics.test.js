import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AdditiveBlending, Group } from 'three';
import { REAR_PORTS } from '../src/aero-vfx.js';
import { createSprintPlume } from '../src/sprint-plume.ts';
import { createNitroTrail } from '../src/garage-nitro-trail.js';

test('each standard exhaust is attached to its own nozzle with direction-dependent light, not a luminous sheet', () => {
  const parent = new Group();
  const { jets } = createSprintPlume(parent, REAR_PORTS);
  assert.equal(parent.children.length, 6, 'preserve the exhaust draw budget');
  for (const [i, jet] of jets.entries()) {
    assert.deepEqual(jet.position.toArray(), REAR_PORTS[i].position);
    assert.equal(jet.material.blending, AdditiveBlending);
    assert.equal(jet.material.depthWrite, false);
    assert.match(jet.material.fragmentShader, /float beamCore=.*rim/);
    assert.match(jet.material.fragmentShader, /float beamAlpha=.*beamCore/);
    assert.equal(Math.sign(jet.material.uniforms.fan.value), Math.sign(REAR_PORTS[i].position[0]));
  }
});

test('the near-axis chase view suppresses overlapping shoulders without reducing the fine core', () => {
  const { jets } = createSprintPlume(new Group(), REAR_PORTS);
  const shader = jets[0].material.fragmentShader;
  assert.match(shader, /chaseShoulder=mix\(\.64,1\.,smoothstep\(\.28,\.78,vAxis\)\)/);
  const alpha = shader.match(/float beamAlpha=(.*);/)[1];
  assert.match(alpha, /^beamCore\*\(beam\.y\+hair\*\.18\)\*shaftDecay\+/);
  assert.match(alpha, /shoulder\*chaseShoulder/);
});

test('chaining NITRO speeds the fine filaments without speeding the broad animation', () => {
  const frames = chain => {
    const trail = createNitroTrail(new Group(), REAR_PORTS);
    trail.setStyle(1, [0.25, 1, 1]);
    trail.update(0, 1, 1, true, 70, true, chain);
    trail.update(1, 1, 1, true, 70, true, chain);
    return trail.streaks.material.uniforms;
  };
  const normal = frames(0), chained = frames(0.4);
  assert.equal(chained.time.value, normal.time.value);
  assert.ok(chained.filamentTime.value > normal.filamentTime.value);
  assert.equal(chained.power.value, normal.power.value);
  assert.ok(chained.trailLength.value > normal.trailLength.value);
});
