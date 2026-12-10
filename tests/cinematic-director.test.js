import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCinematicDirector } from '../src/cinematic-director.ts';
import { OPENING, sampleCinematic } from '../src/cinematic-shots.ts';

test('the opening owns exactly 18 seconds with all twelve shots in order', () => {
  assert.equal(OPENING.length, 12);
  assert.equal(OPENING.reduce((s, shot) => s + shot.ms, 0), 18_000);
  let t = 0;
  for (const [index, shot] of OPENING.entries()) {
    assert.equal(sampleCinematic(OPENING, t).index, index);
    assert.equal(sampleCinematic(OPENING, t + shot.ms - 0.1).index, index);
    t += shot.ms;
  }
  assert.equal(sampleCinematic(OPENING, t), null);
});

test('camera interpolation holds its endpoints, remains normalized and never changes projection aspect', () => {
  const camera = new PerspectiveCamera(57, 390 / 844, .1, 600);
  const director = createCinematicDirector();
  const car = new Vector3(0, 0, 0), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 0, () => {});
  assert.equal(director.apply(0, camera, car, forward), true);
  const first = camera.position.clone();
  director.apply(700, camera, car, forward);
  assert.ok(first.distanceTo(camera.position) > .02);
  assert.ok(Math.abs(camera.quaternion.length() - 1) < 1e-10);
  assert.equal(camera.aspect, 390 / 844);
  assert.ok(camera.fov >= 15 && camera.fov <= 85);
});

test('finish, skip and replacement release a sequence once, and never apply stale samples', () => {
  const events = [];
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera();
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 1200, reason => events.push(['first', reason]));
  director.start(OPENING, 1300, reason => events.push(['second', reason]));
  assert.equal(director.apply(1400, camera, car, forward), true);
  director.stop('skip');
  const oldPose = camera.position.clone();
  assert.equal(director.apply(1500, camera, car, forward), false);
  assert.ok(camera.position.equals(oldPose));
  director.stop('skip');
  director.start(OPENING, 1450, reason => events.push(['last', reason]));
  assert.equal(director.apply(19450, camera, car, forward), false);
  assert.deepEqual(events, [['first', 'cancel'], ['second', 'skip'], ['last', 'complete']]);
});

test('when the opening reaches its last frame, the existing live camera pose owns the handoff', () => {
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(61, 2);
  camera.position.set(2, 3, 8);
  camera.lookAt(0, 0, -15);
  const before = camera.position.clone(), rotation = camera.quaternion.clone();
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  director.start(OPENING, 0, () => {});
  assert.equal(director.apply(17999.99, camera, car, forward), true);
  assert.ok(camera.position.distanceTo(before) < .01);
  assert.ok(camera.quaternion.angleTo(rotation) < .001);
  assert.ok(Math.abs(camera.fov - 61) < .01);
});

test('a portrait or narrow fold composition pulls back without changing its authored lens', () => {
  const landscape = new PerspectiveCamera(57, 16 / 9), portrait = new PerspectiveCamera(57, 390 / 844);
  const car = new Vector3(), forward = new Vector3(0, 0, -1);
  const director = createCinematicDirector();
  director.start(OPENING, 0, () => {});
  director.apply(1000, landscape, car, forward);
  director.apply(1000, portrait, car, forward);
  assert.ok(portrait.position.distanceTo(car) > landscape.position.distanceTo(car) * 1.25);
  assert.equal(portrait.fov, landscape.fov);
});

test('the render adapter restores the live camera even when drawing throws', () => {
  const director = createCinematicDirector();
  const camera = new PerspectiveCamera(62, .5);
  camera.position.set(2, 3, 8);
  camera.setViewOffset(.5, 1, 0, .18, .5, 1);
  const before = camera.position.clone(), rotation = camera.quaternion.clone();
  director.start(OPENING, 1000, () => {});
  assert.throws(() => director.draw(1500, camera, new Vector3(), new Vector3(0, 0, -1), () => {
    assert.equal(camera.view.enabled, false);
    throw new Error('GPU context');
  }), /GPU context/);
  assert.ok(camera.position.equals(before));
  assert.ok(camera.quaternion.equals(rotation));
  assert.equal(camera.fov, 62);
  assert.equal(camera.view.enabled, true);
});
