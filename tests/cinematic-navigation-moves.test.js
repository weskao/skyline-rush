import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, BoxGeometry, PerspectiveCamera, Vector3, Quaternion, MeshBasicMaterial } from 'three';
import { createNavigationMotion, NAVIGATION_MOVES } from '../src/cinematic-navigation.ts';

const home = { phase: 'ready', garage: false, trackId: 'coast' };
const studio = { phase: 'ready', garage: true, trackId: 'coast', vehicle: 'roadster', garagePage: 'studio', garageSection: 'cars' };

function car(length = 4.4) {
  const actor = new Group();
  actor.add(new Mesh(new BoxGeometry(1.9, 1.2, length), new MeshBasicMaterial()));
  actor.updateMatrixWorld(true);
  return actor;
}
function aim(camera, x, y, z, target = new Vector3(0, .3, 0)) {
  camera.position.set(x, y, z);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}
/** One menu frame: the live rig pose, then the presented pose captured during submit. */
function frame(motion, camera, surface, now, actor, live, hinged = false) {
  live(camera);
  const move = motion.sample(surface, now, true);
  let seen;
  motion.present(camera, actor, move, () => { seen = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov }; }, hinged);
  return { move, seen };
}

test('every directed menu move lasts 0.4-0.6 s', () => {
  for (const [name, move] of Object.entries(NAVIGATION_MOVES)) {
    assert.ok(move.duration >= 400 && move.duration <= 600, `${name} ${move.duration}`);
  }
});

test('Home to Garage starts on the last presented Home pose, wraps around the car and settles on the studio rig', () => {
  const motion = createNavigationMotion(), actor = car(), camera = new PerspectiveCamera(43, 16 / 9);
  const homeRig = c => { aim(c, -7, 2.2, -6); c.fov = 43; };
  const studioRig = c => { aim(c, 6, 3, 7.5); c.fov = 49; };
  const before = frame(motion, camera, home, 0, actor, homeRig).seen;
  let last = before, maxStep = 0;
  for (let now = 16; now <= 640; now += 16) {
    const { move, seen } = frame(motion, camera, studio, now, actor, studioRig);
    if (now === 16) assert.equal(move?.name, 'garage');
    maxStep = Math.max(maxStep, seen.p.distanceTo(last.p));
    // The car stays in front of the lens during the wrap.
    const toCar = new Vector3(0, .3, 0).sub(seen.p).normalize();
    assert.ok(new Vector3(0, 0, -1).applyQuaternion(seen.q).dot(toCar) > .8, `car leaves the lens at ${now}`);
    last = seen;
  }
  assert.ok(maxStep < 1.6, `no jump between frames (max ${maxStep.toFixed(2)} m)`);
  assert.ok(last.p.distanceTo(new Vector3(6, 3, 7.5)) < 1e-6, 'settles exactly on the live studio rig');
  assert.equal(last.fov, 49);
  assert.equal(camera.fov, 49, 'live camera restored after the draw');
});

test('a second navigation mid-move retargets from the current presented pose without a snap', () => {
  const motion = createNavigationMotion(), actor = car(), camera = new PerspectiveCamera(49, 16 / 9);
  const rigA = c => aim(c, 6, 3, 7.5), rigB = c => aim(c, 9, 2, 0), rigC = c => aim(c, 0, 2.5, 9);
  frame(motion, camera, { ...studio, garageSection: 'effects' }, 0, actor, rigA);
  let last;
  for (let now = 16; now <= 208; now += 16) last = frame(motion, camera, { ...studio, garageSection: 'effects', effect: 'drift-trail' }, now, actor, rigB).seen;
  const next = frame(motion, camera, { ...studio, garageSection: 'effects', effect: 'launch-flare' }, 224, actor, rigC);
  assert.equal(next.move?.name, 'effects');
  assert.ok(next.seen.p.distanceTo(last.p) < .35, `retarget step ${next.seen.p.distanceTo(last.p).toFixed(3)} m`);
});

test('arc lift and dolly are sized from the displayed car, not tuned to one model', () => {
  // The orbit is an angle about the car; its metres come from the rig, which the Garage fits to the bounds.
  const offsets = [3, 6].map(length => {
    const motion = createNavigationMotion(), actor = car(length), camera = new PerspectiveCamera(49, 16 / 9);
    const rig = c => aim(c, 6, 3, 7.5);
    frame(motion, camera, home, 0, actor, rig);
    frame(motion, camera, { ...home, trackId: 'tokyo' }, 16, actor, rig);
    const mid = frame(motion, camera, { ...home, trackId: 'tokyo' }, 200, actor, rig).seen;
    return mid.p.y - 3;
  });
  assert.ok(offsets[0] > 0 && offsets[1] > offsets[0] * 1.5, offsets.join(' vs '));
});

test('compact panes keep the lateral orbit short', () => {
  const sway = (aspect, hinged = false) => {
    const motion = createNavigationMotion(), actor = car(), camera = new PerspectiveCamera(49, aspect);
    const rig = c => aim(c, 0, 3, 9);
    const effects = { ...studio, garageSection: 'effects' };
    frame(motion, camera, effects, 0, actor, rig, hinged);
    const focused = { ...effects, effect: 'drift-trail' };
    frame(motion, camera, focused, 16, actor, rig, hinged);
    return Math.abs(frame(motion, camera, focused, 240, actor, rig, hinged).seen.p.x);
  };
  assert.ok(sway(.5) < sway(16 / 9) * .6);
  // A book-posture fold pane is near square (410x390) but is still one half of a hinged screen.
  assert.ok(sway(410 / 390, true) < sway(410 / 390) * .6, 'a hinged pane takes the short move at any aspect');
});

test('Effects follows the selected vehicle-mounted VFX, and repeated cards in the same group do not move', () => {
  const motion = createNavigationMotion();
  const effects = { ...studio, garageSection: 'effects', effect: '' };
  motion.sample(effects, 0, true);
  assert.equal(motion.sample({ ...effects, effect: 'drift-trail' }, 16, true)?.name, 'effects');
  assert.equal(motion.sample({ ...effects, effect: 'drift-trail' }, 900, true), null);
  assert.equal(motion.sample({ ...effects, effect: 'nitro-trail' }, 916, true)?.name, 'effects');
  assert.equal(motion.sample({ ...effects, effect: 'thruster' }, 1600, true), null, 'same rear group');
});

test('the presentation never leaks into the live camera, even when the draw throws', () => {
  const motion = createNavigationMotion(), actor = car(), camera = new PerspectiveCamera(49, 1);
  aim(camera, 6, 3, 7.5);
  motion.present(camera, actor, motion.sample(studio, 0, true), () => {});
  const move = motion.sample({ ...studio, garagePage: 'home' }, 100, true);
  assert.equal(move?.name, 'garage-catalog');
  const p = camera.position.clone(), q = camera.quaternion.clone();
  assert.throws(() => motion.present(camera, actor, move, () => { throw new Error('lost'); }), /lost/);
  assert.deepEqual(camera.position.toArray(), p.toArray());
  assert.ok(camera.quaternion.equals(q));
  assert.ok(new Quaternion().copy(camera.quaternion).lengthSq() > .99);
});

test('after Results the return move starts from whatever finish camera was presented', () => {
  for (const [x, y, z] of [[-3, .6, 5], [11, 7, -2], [0, 1.1, -6.5]]) {
    const motion = createNavigationMotion(), actor = car(), camera = new PerspectiveCamera(38, 16 / 9);
    motion.sample({ phase: 'finished', garage: false, trackId: 'coast' }, 0, false);
    aim(camera, x, y, z);
    motion.record(camera, actor); // the finish film's last presented pose
    const held = camera.position.clone();
    const { move, seen } = frame(motion, camera, home, 16, actor, c => aim(c, -7, 2.2, -6));
    assert.equal(move?.name, 'home');
    // The first frame is one 16 ms step into an eased move: a sliver of the travel, never a cut.
    assert.ok(seen.p.distanceTo(held) < .03 * held.distanceTo(new Vector3(-7, 2.2, -6)), `start ${seen.p.toArray()} vs held ${held.toArray()}`);
  }
});
