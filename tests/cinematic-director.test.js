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
  director.apply(5500, landscape, car, forward);
  director.apply(5500, portrait, car, forward);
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

test('Awakening frames the front blade as a macro, not the whole showroom car', () => {
  const d = createCinematicDirector();
  const origin = new Vector3(0, 0.06, 0), facing = new Vector3(0, 0, -1);
  const carBlade = new Vector3(.49, .06 + .622, -2.514);
  const rear = new Vector3(.78, .56, 2.39);
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspect);
    d.start(OPENING, 0, () => {});
    assert.equal(d.apply(900, camera, origin, facing), true);
    camera.updateMatrixWorld();
    const lampOnScreen = carBlade.clone().project(camera);
    assert.ok(Math.abs(lampOnScreen.x) < .3 && Math.abs(lampOnScreen.y) < .25, 'blade is the focal point');
    const rearOnScreen = rear.clone().project(camera);
    assert.ok(Math.abs(rearOnScreen.x) > 1 || Math.abs(rearOnScreen.y) > 1, 'rear is outside this macro');
    assert.ok(camera.position.y < .86, 'the light blade is seen from bumper height');
  }
});

test('Tokyo tracking and drift keep the car inside phone and desktop crops', () => {
  const origin = new Vector3(), forward = new Vector3(0, 0, -1);
  const corners = [-.98, .98].flatMap(x => [.33, 1.1].flatMap(y =>
    [-2.50, 2.40].map(z => new Vector3(x, y, z))));
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspect);
    for (const ms of [7300, 7800, 8280, 8460, 8990, 9600]) {
      const director = createCinematicDirector();
      director.start(OPENING, 0, () => {});
      assert.ok(director.apply(ms, camera, origin, forward));
      camera.updateMatrixWorld();
      for (const corner of corners) {
        const point = corner.clone().project(camera);
        assert.ok(Math.abs(point.x) < .96 && Math.abs(point.y) < .92, `car cropped at ${ms}ms aspect ${aspect}: ${point.toArray()}`);
      }
    }
  }
});

test('the title shot shows the car receding before the separate Home handoff', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(54, 16 / 9);
  director.start(OPENING, 0, () => {});
  director.apply(15_700, camera, new Vector3(), new Vector3(0, 0, -1));
  assert.equal(director.shot, '11-logo-reveal');
  assert.ok(camera.position.z > 5, 'camera is behind the vehicle');
});

test('the skyline pullback shows the location without reducing the car to a distant speck', () => {
  const director = createCinematicDirector(), camera = new PerspectiveCamera(54, 16 / 9);
  director.start(OPENING, 0, () => {});
  director.apply(13_950, camera, new Vector3(), new Vector3(0, 0, -1));
  assert.equal(director.shot, '10-skyline-reveal');
  camera.updateMatrixWorld();
  const extremes = [-1, 1].flatMap(x => [-2.5, 2.5].map(z => new Vector3(x, .6, z).project(camera).x));
  assert.ok(Math.max(...extremes) - Math.min(...extremes) > .18, 'the moving car remains clearly identifiable');
  assert.ok(camera.position.y > 4 && camera.position.y < 13, 'aerial view retains the skyline and coast rather than looking straight down');
});
