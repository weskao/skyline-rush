import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { createWorldCinematicFrames } from '../src/world-cinematic-frames.ts';
import { PRE_RACE } from '../src/cinematic-shots.ts';

// Home → race start: shot 16 opens on the camera Home last presented (relative to the car) and moves out of it.
// Home poses and lenses below were read from the real game (Coast, 2026-12-12): position and rotation in the
// car's frame, vertical FOV, film offset and the view window Home frames the car with.
const HOME = [
  { name: 'desktop', aspect: 1600 / 900, fov: 42, film: 7.64, view: [.182, .078, 1.4305], eye: [7.4, 2.4, -5.6], q: [-.025, .938, .07, .339] },
  { name: 'phone portrait', aspect: 390 / 844, fov: 50, film: 0, view: [.042, .245, .414], eye: [10.11, 2.05, -10.28], q: [-.013, .925, .032, .377] },
  { name: 'phone landscape', aspect: 844 / 390, fov: 50, film: 0, view: [.544, .327, 1.11], eye: [6.01, 2.92, 11.69], q: [-.068, .285, .038, .955] },
  { name: 'tablet', aspect: 820 / 1180, fov: 50, film: 0, view: [.173, .321, .339], eye: [5.6, 3.6, 13.7], q: [-.088, .194, .029, .977] },
  { name: 'book fold', aspect: 900 / 700, fov: 50, film: 0, view: [.073, .141, .906], eye: [6.01, 2.71, 11.67], q: [-.068, .285, .038, .955],
    pane: { x: 462 / 900, y: 0, width: 438 / 900, height: 1 } },
  { name: 'tabletop fold', aspect: 620 / 840, fov: 50, film: 0, view: [.198, .323, .45], eye: [5.6, 3.4, 13.68], q: [-.088, .194, .029, .977],
    pane: { x: 0, y: 0, width: 1, height: 408 / 840 } },
];
const DEPART_MS = PRE_RACE[0].departFromHomeMs;
const hull = [-1.1, 1.1].flatMap(x => [0, 1.4].flatMap(y => [-2.58, 2.47].map(z => new Vector3(x, y, z))));

function stage(layout) {
  const camera = new PerspectiveCamera(layout.fov, layout.aspect, .1, 2000), player = new Group();
  player.add(new Mesh(new BoxGeometry(2.2, 1.4, 5), new MeshBasicMaterial()));
  const draw = createWorldCinematicFrames({ canvas: {}, camera, player, allowRaceMotion: () => true, getScenePane: () => layout.pane });
  return { camera, player, draw };
}
/** Home's live rig: the measured pose about the car where Home shows it, with Home's off-axis lens. */
function homeRig({ camera, player }, layout) {
  player.position.set(0, 0, 0);
  player.quaternion.identity();
  player.updateMatrixWorld(true);
  camera.position.fromArray(layout.eye);
  camera.quaternion.fromArray(layout.q).normalize();
  camera.fov = layout.fov;
  camera.filmOffset = layout.film;
  const [x, y, width] = layout.view;
  camera.setViewOffset(layout.aspect, 1, x, y, width, width / layout.aspect);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
/** The race puts the same car on its grid slot (elsewhere, turned) and the driver's rig behind it. */
function raceRig({ camera, player }, layout) {
  player.position.set(30, 0, -100);
  player.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), .4);
  player.updateMatrixWorld(true);
  const portrait = layout.aspect < .8;
  camera.position.set(0, 2.5, portrait ? 12 : 7.6).applyQuaternion(player.quaternion).add(player.position);
  camera.lookAt(new Vector3(0, 1.5, -34).applyQuaternion(player.quaternion).add(player.position));
  camera.fov = portrait ? 61 : 57;
  camera.filmOffset = 0;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
/** What the lens was inside the submit: pose, projection and where the car's hull lands on screen. */
const lensOf = (camera, player) => () => {
  camera.updateMatrixWorld();
  const lens = camera.clone();
  lens.projectionMatrix.copy(camera.projectionMatrix);
  lens.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  return { eye: camera.position.clone(), q: camera.quaternion.clone(), projection: camera.projectionMatrix.clone(),
    screen: hull.map(p => p.clone().applyMatrix4(player.matrixWorld).project(lens)) };
};
const sameMatrix = (a, b, tolerance) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) <= tolerance);

/** Home frame(s), then START on the same race: the film's frames as the director drew them. */
function departure(layout, times) {
  const scene = stage(layout), race = { phase: 'ready', trackId: 'coast', grid: [{ id: 'YOU', x: -2.5 }] };
  homeRig(scene, layout);
  const home = scene.draw(race, lensOf(scene.camera, scene.player));
  race.phase = 'countdown';
  raceRig(scene, layout);
  const frames = times.map(ms => scene.draw(race, lensOf(scene.camera, scene.player), undefined, null, ms));
  return { scene, home, frames, race };
}
/** The same film without a Home frame before it: a restart or Race again. */
function filmWithoutHome(layout, times, race = { phase: 'countdown', trackId: 'coast', grid: [{ id: 'YOU', x: -2.5 }] }) {
  const scene = stage(layout);
  raceRig(scene, layout);
  return times.map(ms => scene.draw(race, lensOf(scene.camera, scene.player), undefined, null, ms));
}

test('the departure is authored on shot 16 and ends before its light dip', () => {
  assert.equal(PRE_RACE[0].id, '16-race-preparation');
  assert.ok(DEPART_MS >= 600 && DEPART_MS <= PRE_RACE[0].ms - 120, `departure ${DEPART_MS} ms must land inside shot 16, clear of the dip into 17`);
  assert.equal(PRE_RACE.reduce((ms, shot) => ms + shot.ms, 0), 3000, 'the departure adds no time to the race start');
});

test('a Home start opens the film on the camera Home presented, relative to the car', () => {
  for (const layout of HOME) {
    const { home, frames: [first], scene } = departure(layout, [0]);
    const carQ = scene.player.quaternion, carP = scene.player.position;
    const expectedEye = new Vector3().fromArray(layout.eye).applyQuaternion(carQ).add(carP);
    const expectedQ = carQ.clone().multiply(new Quaternion().fromArray(layout.q).normalize());
    assert.ok(first.eye.distanceTo(expectedEye) < .02, `${layout.name}: first film eye ${first.eye.toArray()} vs Home ${expectedEye.toArray()}`);
    assert.ok(first.q.angleTo(expectedQ) < .004, `${layout.name}: first film rotation is Home's`);
    assert.ok(sameMatrix(first.projection, home.projection, 1e-4), `${layout.name}: first film lens is Home's lens (FOV, off-axis shift, view window)`);
    for (const [index, point] of first.screen.entries()) {
      assert.ok(Math.abs(point.x - home.screen[index].x) < .01 && Math.abs(point.y - home.screen[index].y) < .01, `${layout.name}: the car holds its Home place on screen`);
    }
  }
});

test('the departure lands on shot 16 exactly, and every later frame is the authored film', () => {
  for (const layout of HOME) {
    const times = [DEPART_MS, DEPART_MS + 50, 1100, 2000, 2999];
    const { frames } = departure(layout, times), plain = filmWithoutHome(layout, times);
    for (const [i, ms] of times.entries()) {
      assert.ok(frames[i].eye.distanceTo(plain[i].eye) < 1e-6 && frames[i].q.angleTo(plain[i].q) < 1e-6, `${layout.name}: ${ms} ms is the film's own pose`);
      assert.ok(sameMatrix(frames[i].projection, plain[i].projection, 1e-9), `${layout.name}: ${ms} ms is the film's own lens`);
    }
  }
});

test('the departure is one continuous move that keeps the car on screen', () => {
  const times = Array.from({ length: Math.ceil(DEPART_MS / 10) + 1 }, (_, i) => i * 10);
  for (const layout of HOME) {
    const { frames } = departure(layout, times);
    const car = new Vector3(30, .6, -100), centreOf = frame => frame.screen.reduce((sum, p) => sum.add(p), new Vector3()).multiplyScalar(1 / frame.screen.length);
    let previous = frames[0];
    for (const [i, frame] of frames.entries()) {
      const ms = times[i], centre = centreOf(frame);
      // Parallax, not metres: the compact aerial sits 30-48 m out, where a metre is a third of what it is up close.
      const parallax = frame.eye.distanceTo(previous.eye) / frame.eye.distanceTo(car);
      assert.ok(parallax < .06, `${layout.name}: camera jumped ${parallax.toFixed(3)} rad of parallax at ${ms} ms`);
      assert.ok(frame.q.angleTo(previous.q) < .12, `${layout.name}: camera swung ${frame.q.angleTo(previous.q).toFixed(3)} rad at ${ms} ms`);
      assert.ok(sameMatrix(frame.projection, previous.projection, .12), `${layout.name}: lens jumped at ${ms} ms`);
      assert.ok(centre.distanceTo(centreOf(previous)) < .04, `${layout.name}: the car jumped on screen at ${ms} ms`);
      assert.ok(Math.abs(centre.x) < .92 && Math.abs(centre.y) < .92 && centre.z < 1, `${layout.name}: the car left the frame at ${ms} ms (${centre.x.toFixed(2)}, ${centre.y.toFixed(2)})`);
      previous = frame;
    }
    // A move, not a hold: it travels from Home's framing to the aerial.
    assert.ok(frames.at(-1).eye.distanceTo(frames[0].eye) > 8, `${layout.name}: the camera leaves Home`);
  }
});

test('restart, Race again and a skipped prelude never reuse an old Home pose', () => {
  for (const layout of HOME) {
    // Home, then a different race object (restart / Race again): the film's own first frame.
    const scene = stage(layout), home = { phase: 'ready', trackId: 'coast' };
    homeRig(scene, layout);
    scene.draw(home, () => {});
    raceRig(scene, layout);
    const restarted = { phase: 'countdown', trackId: 'coast', grid: [{ id: 'YOU', x: -2.5 }] };
    const first = scene.draw(restarted, lensOf(scene.camera, scene.player), undefined, null, 0);
    const [plain] = filmWithoutHome(layout, [0]);
    assert.ok(first.eye.distanceTo(plain.eye) < 1e-6, `${layout.name}: a restart opens on the aerial`);
    // A prelude that does not play (Comfort, Reduced Motion, VFX Off, skip setting) leaves the live rig alone.
    const calm = departure(layout, []);
    const live = calm.scene.camera.position.clone();
    const drawn = calm.scene.draw({ phase: 'countdown', trackId: 'coast' }, lensOf(calm.scene.camera, calm.scene.player), undefined, null, null);
    assert.ok(drawn.eye.equals(live), `${layout.name}: no film, no departure`);
  }
});

test('the departure restores the live camera after every frame', () => {
  for (const layout of HOME) {
    const { scene, race } = departure(layout, []);
    const camera = scene.camera;
    const before = { eye: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov,
      projection: camera.projectionMatrix.clone(), inverse: camera.projectionMatrixInverse.clone() };
    for (const ms of [0, 200, DEPART_MS / 2]) scene.draw(race, () => {}, undefined, null, ms);
    assert.ok(camera.position.equals(before.eye) && camera.quaternion.equals(before.q) && camera.fov === before.fov, `${layout.name}: pose restored`);
    assert.ok(sameMatrix(camera.projectionMatrix, before.projection, 0) && sameMatrix(camera.projectionMatrixInverse, before.inverse, 0), `${layout.name}: lens restored`);
  }
});

test('the departure cranes up into the aerial shot 16 opens on before it settles into the film', () => {
  const times = Array.from({ length: Math.ceil(DEPART_MS / 10) + 1 }, (_, i) => i * 10);
  for (const layout of HOME) {
    const { frames, scene } = departure(layout, times), [aerial] = filmWithoutHome(layout, [0]);
    const ground = scene.player.position.y, apex = aerial.eye.y - ground;
    const peak = Math.max(...frames.map(frame => frame.eye.y - ground));
    // Home sits 2-4 m up; craning only toward the descending film peaked near half the aerial (7.4 of 14 m on desktop).
    assert.ok(peak >= .8 * apex, `${layout.name}: the departure peaks at ${peak.toFixed(2)} m, under the ${apex.toFixed(2)} m aerial`);
  }
});

test('a grid on a grade opens on Home\'s camera with Home\'s horizon, not tipped with the car', () => {
  for (const layout of HOME) {
    const scene = stage(layout), race = { phase: 'ready', trackId: 'coast', grid: [{ id: 'YOU', x: -2.5 }] };
    homeRig(scene, layout);
    scene.draw(race, () => {});
    race.phase = 'countdown';
    raceRig(scene, layout);
    // Coast's grid sits on a 3.4° grade: the car pitches, Home's level camera must not.
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), .4);
    scene.player.quaternion.copy(yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), .06));
    scene.player.updateMatrixWorld(true);
    const first = scene.draw(race, lensOf(scene.camera, scene.player), undefined, null, 0);
    const rise = first.eye.y - scene.player.position.y;
    assert.ok(Math.abs(rise - layout.eye[1]) < .05, `${layout.name}: the first frame rises ${rise.toFixed(2)} m, Home rose ${layout.eye[1]} m`);
    const level = yaw.clone().multiply(new Quaternion().fromArray(layout.q).normalize());
    assert.ok(first.q.angleTo(level) < .004, `${layout.name}: the first frame keeps Home's horizon`);
  }
});

test('a Home car parked on a grade still hands its level camera to a level grid', () => {
  for (const layout of HOME) {
    const scene = stage(layout), race = { phase: 'ready', trackId: 'coast', grid: [{ id: 'YOU', x: -2.5 }] };
    homeRig(scene, layout);
    // Home's showcase spot tips the car 3.4°; the camera Home shows stays where it is in the world.
    scene.player.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), .06);
    scene.player.updateMatrixWorld(true);
    scene.draw(race, () => {});
    race.phase = 'countdown';
    raceRig(scene, layout);
    const first = scene.draw(race, lensOf(scene.camera, scene.player), undefined, null, 0);
    const rise = first.eye.y - scene.player.position.y;
    assert.ok(Math.abs(rise - layout.eye[1]) < .05, `${layout.name}: the first frame rises ${rise.toFixed(2)} m, Home rose ${layout.eye[1]} m`);
    const level = scene.player.quaternion.clone().multiply(new Quaternion().fromArray(layout.q).normalize());
    assert.ok(first.q.angleTo(level) < .004, `${layout.name}: the first frame keeps Home's horizon`);
  }
});
