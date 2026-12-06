import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AdditiveBlending, Group } from 'three';
import { REAR_PORTS } from '../src/aero-vfx.js';
import { createSprintPlume } from '../src/sprint-plume.ts';
import { createNitroTrail } from '../src/garage-nitro-trail.js';
import { createVoidPulseBeams } from '../src/garage-void-beams.js';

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

test('Void pulse keeps the four individual jet beams under its violet rays, like every other thruster', async () => {
  const { Scene, Vector3, Mesh, BoxGeometry } = await import('three');
  const { createAeroVFX } = await import('../src/aero-vfx.js');
  const { createRace } = await import('../src/game.js');
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const scene = new Scene(), vehicle = new Group();
  vehicle.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  scene.add(vehicle);
  const vfx = createAeroVFX(scene, vehicle), race = createRace();
  race.phase = 'racing'; race.player.boosting = true; race.player.speed = 80;
  vfx.setSkins({ thruster: 'thruster-void' });
  for (let i = 0; i < 10; i++) vfx.update(race, 0.05, new Vector3(), vfxSettings({}), false);
  const jets = vehicle.getObjectByName('Rear ports').children.filter(child => child.material?.uniforms?.diamonds);
  assert.equal(vfx.inspectCosmetics().voidBeams, true, 'the Void rays still draw');
  assert.ok(jets.length === 4 && jets.every(jet => jet.visible), 'each nozzle keeps its own beam');
});

test('Void pulse rays read as four separate plumes: per-instance phase, shock-diamond banding, bounded flicker', () => {
  const { mesh } = createVoidPulseBeams(new Group(), REAR_PORTS);
  const { vertexShader, fragmentShader } = mesh.material;
  assert.match(vertexShader, /vPhase=instanceMatrix\[3\]/, 'each beam reads its own world position so the four do not pulse in lockstep');
  assert.match(fragmentShader, /vPhase/, 'the phase offset reaches the fragment shader');
  assert.match(fragmentShader, /diamond=pow\(max\(0\.,1\.-abs\(fract\(axial\*mix\(/, 'shock-diamond rings give the plume axial depth, like a real afterburner');
  assert.doesNotMatch(fragmentShader, /sin\(time|float flash/, 'no unbounded flicker term');
});

test('Void pulse rays build up with car speed: longer, brighter and a faster helix', () => {
  const run = speed => {
    const beams = createVoidPulseBeams(new Group(), REAR_PORTS);
    beams.setSelected(true);
    beams.update(0, 1, 1, true, speed);
    beams.update(1, 1, 1, true, speed);
    return beams.mesh.material.uniforms;
  };
  const crawl = run(20), top = run(88), parked = run(0);
  assert.ok(top.surge.value > crawl.surge.value && crawl.surge.value > parked.surge.value);
  assert.equal(top.surge.value, 1);
  assert.ok(top.time.value > crawl.time.value, 'the helix travels faster at speed');
  const shader = createVoidPulseBeams(new Group(), REAR_PORTS).mesh.material;
  assert.match(shader.vertexShader, /surge/, 'the rays lengthen with speed');
  assert.match(shader.fragmentShader, /surge/, 'the rays brighten with speed');
});
