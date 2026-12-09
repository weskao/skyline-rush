import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Group, Mesh, BoxGeometry } from 'three';
import { createAeroVFX } from '../src/aero-vfx.js';

test('garage cosmetics bind shared Aero shaders without reallocating scene or mutating geometry', () => {
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car);
  const flow = aero.group.children.find(child => child.geometry?.attributes.flowType);
  const jet = aero.group.getObjectByName('Rear ports').children.find(child => child.name.startsWith('Cold gas nozzle'));
  const ribbon = scene.getObjectByName('Continuous dash ribbon');
  const shock = scene.getObjectByName('Ignition shockwave');
  const originalGeometry = { flow: flow.geometry, jet: jet.geometry, ribbon: ribbon.geometry };
  const count = scene.children.length;
  assert.deepEqual(flow.material.uniforms.skinTint.value.toArray(), [1, 1, 1]);
  aero.setSkins({ thruster: 'thruster-ion', airflow: 'airflow-slipstream', 'nitro-trail': 'nitro-trail-cyan', 'launch-flare': 'launch-flare-blue' });
  assert.deepEqual(flow.material.uniforms.skinTint.value.toArray(), [0.56, 1.35, 1.2]);
  assert.deepEqual(jet.material.uniforms.skinTint.value.toArray(), [0.38, 1.1, 1.8]);
  assert.deepEqual(ribbon.material.uniforms.skinTint.value.toArray(), [0.36, 1.4, 1.24]);
  assert.deepEqual(shock.material.color.toArray(), [0.35, 0.75, 1.65]);
  aero.setSkins({ thruster: '../../tampered', airflow: 'thruster-ion' });
  assert.deepEqual(flow.material.uniforms.skinTint.value.toArray(), [1, 1, 1]);
  assert.deepEqual(jet.material.uniforms.skinTint.value.toArray(), [1, 1, 1]);
  assert.equal(scene.children.length, count);
  assert.equal(flow.geometry, originalGeometry.flow);
  assert.equal(jet.geometry, originalGeometry.jet);
  assert.equal(ribbon.geometry, originalGeometry.ribbon);
});

test('blue launch flare ignites at race start without a BOOST/NITRO input or stat mutation', async () => {
  const { createRace } = await import('../src/game.js');
  const { Vector3 } = await import('three');
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), race = createRace(), origin = new Vector3();
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const visual = vfxSettings({ enabled: true, airflow: true });
  race.phase = 'countdown';
  race.player.boosting = false; race.player.nitroTime = 0; race.player.miniBoost = 0;
  aero.setSkins({ 'launch-flare': 'launch-flare-blue' });
  aero.update(race, 0.05, origin, visual, false);
  race.phase = 'racing';
  const before = structuredClone(race);
  aero.update(race, 0.05, origin, visual, false);
  assert.equal(car.getObjectByName('Launch flare burst').visible, true);
  assert.equal(scene.getObjectByName('Ignition shockwave').visible, false, 'the flare replaces the standard ring');
  assert.deepEqual(race, before);
  aero.reset();
  aero.setSkins({ 'launch-flare': 'launch-flare-basic' });
  race.phase = 'countdown'; aero.update(race, 0.05, origin, visual, false);
  race.phase = 'racing'; aero.update(race, 0.05, origin, visual, false);
  assert.equal(scene.getObjectByName('Ignition shockwave').visible, false, 'baseline launch remains unchanged');
});

// No new materials/geometry on selection; shape/motion is encoded in shader uniforms.
test('selected skins switch shape and timing patterns in the shared WebGL renderer', () => {
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car);
  const flow = aero.group.children.find(child => child.geometry?.attributes.flowType);
  const jet = aero.group.getObjectByName('Rear ports').children.find(child => child.name.startsWith('Cold gas nozzle'));
  const ribbon = scene.getObjectByName('Continuous dash ribbon');
  const shock = scene.getObjectByName('Ignition shockwave');
  const original = [flow.material, jet.material, ribbon.material, shock.geometry];
  for (let mode = 1; mode <= 3; mode++) {
    const ids = [
      { thruster: 'thruster-ion', airflow: 'airflow-slipstream', 'nitro-trail': 'nitro-trail-cyan', 'launch-flare': 'launch-flare-blue' },
      { thruster: 'thruster-plasma', airflow: 'airflow-vortex', 'nitro-trail': 'nitro-trail-gold', 'launch-flare': 'launch-flare-ring' },
      { thruster: 'thruster-void', airflow: 'airflow-prism', 'nitro-trail': 'nitro-trail-red', 'launch-flare': 'launch-flare-pulse' },
    ][mode - 1];
    aero.setSkins(ids);
    assert.equal(flow.material.uniforms.skinPattern.value, mode);
    assert.equal(jet.material.uniforms.skinPattern.value, mode);
    assert.equal(ribbon.material.uniforms.skinPattern.value, mode);
    assert.equal(shock.userData.skinPattern, mode);
    assert.deepEqual([flow.material, jet.material, ribbon.material, shock.geometry], original);
  }
  aero.setSkins({ thruster: 'airflow-vortex' });
  assert.equal(jet.material.uniforms.skinPattern.value, 0);
});


test('void pulse creates visible car-mounted energy beams, and toggling skins reuses GPU resources', async () => {
  const { createRace } = await import('../src/game.js');
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const { Vector3 } = await import('three');
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), race = createRace();
  const settings = vfxSettings({ enabled: true, airflow: true, quality: 'high' });
  race.phase = 'racing'; race.player.boosting = true; race.player.speed = 95;
  aero.setSkins({ thruster: 'thruster-void' });
  aero.update(race, 0.12, new Vector3(), settings, false, null, true);
  const beams = car.getObjectByName('Void pulse beams');
  assert.ok(beams, 'real car-mounted beam mesh, not just recoloured airflow');
  assert.ok(beams.visible, 'void pulse beams visible during preview');
  assert.equal(beams.count, 4, 'one instanced ray per rear nozzle');
  const geometry = beams.geometry, material = beams.material;
  aero.setSkins({ thruster: 'thruster-plasma' });
  aero.update(race, 0.12, new Vector3(), settings, false, null, true);
  assert.equal(beams.visible, false, 'void beams must not leak into other skins');
  aero.setSkins({ thruster: 'thruster-void' });
  aero.update(race, 0.12, new Vector3(), settings, false, null, true);
  assert.equal(beams.geometry, geometry);
  assert.equal(beams.material, material);
  assert.equal(beams.visible, true);
  aero.update(race, 0.12, new Vector3(), { ...settings, enabled: false }, false, null, true);
  assert.equal(beams.visible, false, 'VFX Off must hide beams');
});

test('ring and pulse flares loop visibly in Studio without altering race progress', async () => {
  const { createRace } = await import('../src/game.js');
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const { Vector3 } = await import('three');
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), race = createRace();
  const settings = vfxSettings({ enabled: true, airflow: true, quality: 'high' });
  race.phase = 'racing'; race.player.boosting = true;
  const before = structuredClone(race);
  const burst = car.getObjectByName('Launch flare burst');
  for (const id of ['launch-flare-ring', 'launch-flare-pulse']) {
    aero.setSkins({ 'launch-flare': id });
    aero.update(race, 0.05, new Vector3(), settings, false, null, true);
    assert.equal(burst.visible, true, `${id} must appear immediately after Preview`);
    assert.ok(burst.material.uniforms.power.value > 0, 'visible pulse must have positive power');
    let repetitions = 0, wasVisible = true;
    for (let n = 0; n < 150; n++) {
      aero.update(race, 1 / 60, new Vector3(), settings, false, null, true);
      if (!wasVisible && burst.visible) repetitions++;
      wasVisible = burst.visible;
    }
    assert.ok(repetitions >= 1, `${id} needs repeated studio demo pulses`);
  }
  assert.deepEqual(race, before, 'cosmetics do not change acceleration or race state');
});

test('Garage Home readied car previews NITRO ribbon and Void beams even without race boost', async () => {
  const { createRace } = await import('../src/game.js');
  const { Vector3 } = await import('three');
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), race = createRace();
  race.phase = 'ready'; race.player.speed = 0; race.player.boosting = false;
  race.player.nitroTime = race.player.miniBoost = 0;
  const original = structuredClone(race);
  const settings = vfxSettings({ enabled: true, airflow: true });
  aero.setSkins({ thruster: 'thruster-void', 'nitro-trail': 'nitro-trail-gold' });
  for (let i = 0; i < 90; i++) aero.update(race, 1 / 60, new Vector3(), settings, false, null, true);
  assert.equal(car.getObjectByName('Void pulse beams').visible, true);
  assert.ok(scene.getObjectByName('Continuous dash ribbon').geometry.attributes.alpha.array.some(a => a > 0),
    'ready-phase Home must preview the real wake, rather than hiding all NITRO skins');
  assert.deepEqual(race, original);
});

test('purple nebula NITRO is a moving shader ribbon, not an RGB-only static decal', async () => {
  const { createRace } = await import('../src/game.js');
  const { vfxSettings } = await import('../src/vfx-settings.ts');
  const { Vector3 } = await import('three');
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), race = createRace();
  race.phase = 'racing'; race.player.boosting = true;
  const ribbon = scene.getObjectByName('Continuous dash ribbon');
  const initialMaterial = ribbon.material;
  aero.setSkins({ 'nitro-trail': 'nitro-trail-purple' });
  aero.update(race, 0.05, new Vector3(), vfxSettings({ enabled: true }), false);
  assert.equal(ribbon.material.uniforms.skinPattern.value, 4);
  const firstTime = ribbon.material.uniforms.time.value;
  aero.update(race, 0.08, new Vector3(), vfxSettings({ enabled: true }), false);
  assert.ok(ribbon.material.uniforms.time.value > firstTime);
  assert.equal(ribbon.material, initialMaterial, 'live uniforms, no per-frame GPU allocation');
});

test('void beams are tapered glowing rods, bright along their core, so they keep depth seen from behind', () => {
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  createAeroVFX(scene, car);
  const beams = car.getObjectByName('Void pulse beams');
  const { radiusTop, radiusBottom } = beams.geometry.parameters;
  assert.ok(radiusBottom > radiusTop * 1.8, 'wide at the nozzle, narrowing into the distance');
  assert.match(beams.material.vertexShader, /vFacing=abs\(dot\(/, 'view-facing term gives the rod volume');
  assert.match(beams.material.fragmentShader, /vFacing/);
});

test('all airflow skins keep the fitted roof, flank and underbody directions after a model change', () => {
  const scene = new Scene(), car = new Group();
  const body = new Mesh(new BoxGeometry(2, 1, 4));
  body.position.y = .7;
  car.userData.body = body;
  car.add(body);
  const aero = createAeroVFX(scene, car);
  const [flow, pressure] = aero.group.children;
  const model = new Group();
  const tallBody = new Mesh(new BoxGeometry(3, 1.6, 5));
  tallBody.position.set(.2, 1, .5);
  model.add(tallBody);
  const material = flow.material;
  for (const displayed of [model, undefined]) {
    aero.fitAirflow(displayed);
    const geometry = flow.geometry;
    const { flowOutward, flowType, lane } = geometry.attributes;
    assert.ok(flowOutward, 'the fitted streamlines carry the outward direction used by skin motion');
    for (const [mode, skin] of ['airflow-basic', 'airflow-slipstream', 'airflow-vortex', 'airflow-prism'].entries()) {
      aero.setSkins({ airflow: skin });
      assert.equal(flow.material.uniforms.skinPattern.value, mode);
      assert.deepEqual(pressure.material.uniforms.skinTint.value.toArray(), flow.material.uniforms.skinTint.value.toArray());
      assert.equal(flow.geometry, geometry, 'changing equipment reuses the fitted mesh');
      assert.equal(flow.material, material);
    }
    const directions = new Set();
    for (let i = 0; i < flowOutward.count; i++) {
      const direction = [flowOutward.getX(i), flowOutward.getY(i)];
      if (lane.getX(i) < .2) assert.deepEqual(direction, [0, 1], 'roof motion stays above the model');
      if (flowType.getX(i) === 1) assert.equal(direction[1], 0, 'underbody motion stays parallel to the ground');
      directions.add(direction.join());
    }
    assert.deepEqual([...directions].sort(), ['-1,0', '0,1', '1,0']);
  }
});

test('void, plasma and prism use continuous lighting envelopes', () => {
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car);
  const beams = car.getObjectByName('Void pulse beams').material.fragmentShader;
  assert.match(beams, /fract\(axial\*4\.5-time\+/, 'the helix still travels (on a phase the speed accumulates)');
  assert.doesNotMatch(beams, /sin\(time|float flash/);
  const jets = car.getObjectByName('Cold gas nozzle 1').material.fragmentShader;
  assert.match(jets, /skinPattern>1\.5\) shape=\.58\+/);
  const airflow = aero.group.children[0].material.fragmentShader;
  assert.doesNotMatch(airflow, /pattern=step\(/);
  assert.match(airflow, /float segment=smoothstep/);
});

test('wake budgets scale with quality and reuse the same particles when switching tiers', async () => {
  const [{ createRace }, { Vector3 }, { vfxSettings }] = await Promise.all([
    import('../src/game.js'), import('three'), import('../src/vfx-settings.ts'),
  ]);
  const scene = new Scene(), car = new Group();
  car.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  const aero = createAeroVFX(scene, car), wake = scene.getObjectByName('World space gas wake');
  const flow = aero.group.children.find(child => child.geometry?.attributes.flowType);
  const particles = wake.geometry.attributes.position, race = createRace(), origin = new Vector3();
  aero.setSkins({ thruster: 'thruster-void', airflow: 'airflow-prism', 'nitro-trail': 'nitro-trail-purple' });
  race.phase = 'racing'; race.player.nitroTime = 2; race.player.speed = 90;
  const update = (quality, extra = {}, reducedMotion = false) =>
    aero.update(race, 1 / 60, origin, vfxSettings({ quality, airflow: true, ...extra }), reducedMotion);
  for (const [quality, count, sparks, seams] of [
    ['ultra', 512, 0.32, 1], ['high', 512, 0.18, 0.55], ['medium', 256, 0, 0], ['low', 128, 0, 0], ['high', 512, 0.18, 0.55],
  ]) {
    update(quality);
    assert.equal(wake.geometry.drawRange.count, count);
    assert.equal(wake.material.uniforms.sparkShare.value, sparks);
    assert.equal(flow.material.uniforms.edgeDetail.value, seams);
    assert.equal(wake.geometry.attributes.position, particles);
  }
  update('ultra', { comfortable: true });
  assert.equal(wake.material.uniforms.sparkShare.value, 0);
  assert.equal(flow.material.uniforms.edgeDetail.value, 0);
  assert.equal(wake.geometry.drawRange.count, 256);
  update('ultra', {}, true);
  assert.equal(wake.material.uniforms.sparkShare.value, 0);
  update('ultra', { enabled: false });
  assert.equal(wake.visible, false);
});
