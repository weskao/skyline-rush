import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';

test('the Home actor enters from beyond the view and settles into the exact existing showcase pose', async () => {
  const { createHomeArrival } = await import('../src/cinematic-home-arrival.ts');
  for (const aspect of [16 / 9, 390 / 844, 844 / 390]) {
    const actor = new Group();
    actor.position.set(2, .2, -4);
    actor.rotation.y = .45;
    const camera = new PerspectiveCamera(43, aspect);
    camera.position.set(2, 1.8, 5);
    camera.lookAt(actor.position);
    camera.updateMatrixWorld();
    const initial = actor.position.clone(), orientation = actor.quaternion.clone();
    const arrival = createHomeArrival();
    const projected = p => arrival(actor, camera, p, () => actor.getWorldPosition(new Vector3()).project(camera));
    assert.ok(projected(0).x > 1.45, 'starts well outside the right edge');
    assert.ok(projected(.61).x > 0 && projected(.61).x < 1, 'slides through the actual view');
    assert.ok(Math.abs(projected(1).x) < 1e-8);
    assert.ok(actor.position.equals(initial) && actor.quaternion.equals(orientation));
    assert.throws(() => arrival(actor, camera, .4, () => { throw Error('skip'); }), /skip/);
    assert.ok(actor.position.equals(initial) && actor.quaternion.equals(orientation));
  }
});

test('a bounded preview cue powers the entry, drifts, and decays before the handoff', async () => {
  const { homeArrivalCue } = await import('../src/cinematic-home-arrival.ts');
  assert.equal(homeArrivalCue(.28).nitro, true);
  assert.equal(homeArrivalCue(.28).drift, false);
  assert.equal(homeArrivalCue(.62).drift, true);
  assert.equal(homeArrivalCue(.62).nitro, false);
  assert.deepEqual(homeArrivalCue(1), { speed: 0, steer: 0, nitro: false, drift: false, lateral: 0, yaw: 0 });
});

test('the showcase assembles a supported trail pair without changing the equipped loadout or the race actor', async () => {
  const { createRace } = await import('../src/game.js');
  const { createHomeArrivalEffects, HOME_ARRIVAL_SKINS, homeArrivalCue } = await import('../src/cinematic-home-arrival.ts');
  const r = createRace('coast'), applied = [];
  const fx = createHomeArrivalEffects(ids => applied.push(ids));
  const owned = { 'nitro-trail': 'nitro-trail-purple' };
  fx.setEquipped(owned);
  const temporary = fx.begin(r, homeArrivalCue(.28));
  assert.notEqual(temporary.player, r.player);
  assert.equal(temporary.player.nitroTime, 1);
  assert.equal(temporary.phase, 'ready');
  assert.equal(r.player.nitroTime, 0);
  assert.equal(fx.begin(r, homeArrivalCue(.65)), temporary);
  assert.ok(temporary.player.drift);
  assert.equal(r.player.drift, null);
  assert.deepEqual(applied, [owned, HOME_ARRIVAL_SKINS]);
  assert.equal(fx.stop(), true);
  assert.equal(fx.stop(), false);
  assert.deepEqual(applied, [owned, HOME_ARRIVAL_SKINS, owned]);
});

test('the posed Home car can leave trails in the painted showroom without changing ordinary layers', async () => {
  const { createHomeArrivalLayers } = await import('../src/cinematic-home-arrival.ts');
  const group = new Group(), trail = new Group();
  group.add(trail);
  const layers = createHomeArrivalLayers(group, null);
  const previous = [group.layers.mask, trail.layers.mask];
  const restore = layers();
  assert.equal(trail.layers.isEnabled(29), true);
  restore();
  assert.deepEqual([group.layers.mask, trail.layers.mask], previous);
});

test('the nose leads the screen-left approach before turning into the showcase pose', async () => {
  const { createHomeArrival } = await import('../src/cinematic-home-arrival.ts');
  const actor = new Group();
  const camera = new PerspectiveCamera(43, 16 / 9);
  camera.position.set(0, 1.5, 10); camera.lookAt(actor.position); camera.updateMatrixWorld();
  const heading = createHomeArrival()(actor, camera, .28, () =>
    new Vector3(0, 0, -1).applyQuaternion(actor.quaternion));
  assert.ok(heading.x < -.75, 'the approach points forward rather than sliding backward');
});

test('a car from offstage reaches the frame edge in the first quarter of the Home shot', async () => {
  const { createHomeArrival } = await import('../src/cinematic-home-arrival.ts');
  for (const aspect of [16 / 9, 390 / 844, 844 / 390]) {
    const actor = new Group();
    const camera = new PerspectiveCamera(43, aspect);
    camera.position.set(0, 2, 10); camera.lookAt(actor.position); camera.updateMatrixWorld();
    const arrive = createHomeArrival();
    const x = at => arrive(actor, camera, at, () => actor.getWorldPosition(new Vector3()).project(camera).x);
    assert.ok(x(0) > 1.45, 'still begins outside the screen');
    assert.ok(x(.22) < 1.04, 'no long empty hold before seeing the car');
    assert.ok(x(.55) > 0 && x(.55) < x(.22), 'travels in the correct screen direction');
  }
});

test('the runway approach is calibrated in the actual zoomed Home projection', async () => {
  const { createHomeArrival, homeArrivalCue } = await import('../src/cinematic-home-arrival.ts');
  const actor = new Group();
  actor.rotation.y = -.65; // the visible Home nose points to screen right
  const camera = new PerspectiveCamera(43, 390 / 844);
  camera.position.set(0, 2, 10); camera.lookAt(actor.position); camera.zoom = 1.35;
  camera.setViewOffset(390, 844, -28, 0, 390, 844);
  camera.updateMatrixWorld();
  const base = actor.getWorldPosition(new Vector3()).project(camera);
  createHomeArrival()(actor, camera, .3, () => {
    const entering = actor.getWorldPosition(new Vector3()).project(camera);
    assert.ok(Math.abs(base.x - entering.x - homeArrivalCue(.3).lateral) < 1e-6);
    assert.ok(Math.abs(entering.y - base.y) < 1e-6, 'no lift or drop from camera shift');
    assert.ok(new Vector3(0, 0, -1).applyQuaternion(actor.quaternion).x > .6, 'travel toward the visible nose');
  });
});
