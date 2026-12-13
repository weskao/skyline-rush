import assert from 'node:assert/strict';
import test from 'node:test';
import { preRaceCinematicTime } from '../src/cinematic-race-clock.ts';
import { PRE_RACE, sampleCinematic } from '../src/cinematic-shots.ts';

test('cinematic preparation maps the existing countdown to four shots and releases on GO', () => {
  const race = Object.freeze({ phase: 'countdown', countdown: 3, mode: 'classic', standingStart: false });
  const frame = (countdown, phase = race.phase) => preRaceCinematicTime({ ...race, countdown, phase }, true);
  assert.equal(sampleCinematic(PRE_RACE, frame(3)).shot.id, '16-race-preparation');
  assert.equal(sampleCinematic(PRE_RACE, frame(1.8)).shot.id, '17-starting-grid');
  assert.equal(sampleCinematic(PRE_RACE, frame(.8)).shot.id, '18-race-countdown');
  assert.equal(sampleCinematic(PRE_RACE, frame(.1)).shot.id, '19-gameplay-handoff');
  assert.equal(frame(0), null);
  assert.equal(frame(0, 'racing'), null);
  assert.equal(frame(1.2, 'paused'), null);
  assert.equal(race.countdown, 3);
});

test('free drive, disabled presentation and invalid clocks do not take camera ownership', () => {
  const free = Object.freeze({ phase: 'countdown', countdown: 3, mode: 'free', standingStart: false });
  assert.equal(preRaceCinematicTime(free, true), null);
  assert.equal(preRaceCinematicTime({ ...free, standingStart: true }, false), null);
  assert.equal(preRaceCinematicTime({ ...free, standingStart: true, countdown: NaN }, true), null);
  assert.equal(preRaceCinematicTime({ ...free, standingStart: true }, true), 0);
});

test('the live draw owns the normal rig again before the first racing frame', async () => {
  const { PerspectiveCamera, Object3D } = await import('three');
  const { createWorldCinematicFrames } = await import('../src/world-cinematic-frames.ts');
  const camera = new PerspectiveCamera(57, 1.6);
  const player = new Object3D();
  camera.position.set(1, 3, 8);
  camera.lookAt(0, 0, -23);
  const before = camera.position.clone(), quaternion = camera.quaternion.clone();
  let motion = true;
  const draw = createWorldCinematicFrames({ canvas: {}, camera, player, allowRaceMotion: () => motion });
  const frame = Object.freeze({ phase: 'countdown', countdown: 1.7, mode: 'classic' });
  const eye = () => camera.position.clone();
  assert.ok(draw(frame, eye, undefined, null, 1300).distanceTo(before) > .2);
  assert.ok(camera.position.equals(before));
  assert.ok(camera.quaternion.equals(quaternion));
  assert.ok(draw(frame, eye).equals(before), 'after the prelude the countdown uses the normal rig');
  assert.ok(draw({ ...frame, phase: 'racing', countdown: 0 }, eye).equals(before));
  motion = false;
  assert.ok(draw(frame, eye).equals(before));
});

test('ordinary green-flag frames skip the cinematic wrapper without skipping phase handoffs', async () => {
  const { PerspectiveCamera, Object3D } = await import('three');
  const { createWorldCinematicFrames } = await import('../src/world-cinematic-frames.ts');
  const moving = { phase: 'racing', trackId: 'coast' };
  const done = { phase: 'finished', trackId: 'coast' };
  const runtime = createWorldCinematicFrames({ canvas: {}, camera: new PerspectiveCamera(), player: new Object3D(), allowRaceMotion: () => true });
  assert.equal(runtime.needsFrame(moving), true); // record the phase change
  runtime(moving, () => {});
  assert.equal(runtime.needsFrame(moving), false); // no draw closure in the settled path
  assert.equal(runtime.needsFrame(done, 0), true);
  runtime(done, () => {}, undefined, 0);
  assert.equal(runtime.needsFrame(done, null), true); // release the temporary finish camera
  runtime(done, () => {});
  assert.equal(runtime.needsFrame(done, null), false);
  assert.equal(runtime.needsFrame({ phase: 'ready', trackId: 'coast' }), true);
});

test('world camera uses semantic Garage state and cuts directly on tab and car selection', async () => {
  const { PerspectiveCamera, Object3D } = await import('three');
  const { createWorldCinematicFrames } = await import('../src/world-cinematic-frames.ts');
  const canvas = { closest() { throw Error('renderer inspected UI markup'); } };
  const camera = new PerspectiveCamera(57, 1.6);
  const baseline = camera.position.clone(), moves = [];
  let view = null, enabled = true;
  const draw = createWorldCinematicFrames({
    canvas, camera, player: new Object3D(), allowRaceMotion: () => enabled,
    getGarageView: () => view, reportNavigation: move => moves.push(move),
  });
  const race = Object.freeze({ phase: 'ready', trackId: 'coast' });
  const submit = () => camera.position.clone();
  assert.ok(draw(race, submit).equals(baseline));
  view = { page: 'home', section: 'cars', vehicle: 'roadster' };
  assert.ok(!draw(race, submit).equals(baseline));
  view = { ...view, page: 'studio' };
  draw(race, submit);
  view = { ...view, section: 'paints' };
  assert.ok(draw(race, submit).equals(baseline));
  view = { ...view, section: 'effects' };
  assert.ok(draw(race, submit).equals(baseline));
  view = { ...view, effect: 'drift-trail' };
  draw(race, submit);
  view = { ...view, vehicle: 'crimson-gt' };
  assert.ok(draw(race, submit).equals(baseline));
  view = null;
  draw(race, submit);
  enabled = false;
  assert.ok(draw(race, submit).equals(baseline));
  assert.ok(camera.position.equals(baseline));
  assert.deepEqual(moves, ['garage', 'inspect', null, 'effects', null, 'home', null]);
});
