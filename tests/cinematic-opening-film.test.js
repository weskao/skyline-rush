import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, sampleCinematic } from '../src/cinematic-shots.ts';
import { OPENING_CUES } from '../src/cinematic-audio.ts';

const ids = OPENING.map(shot => shot.id);
const fit = shot => [shot.compactClearance ?? 0, shot.keepRoadSide ?? false];

test('the film runs ignition, speed, flight and arrival in order, in about eighteen seconds', () => {
  assert.deepEqual(ids, ['01-awakening', '02-wheel-detail', '03-vehicle-reveal', '04-orbital-camera',
    '05-launch', '06-tokyo-night', '07-drift', '08-nitro', '08b-boost',
    '09-rocket-flight', '10-skyline-reveal', '11-logo-reveal', '12-main-menu']);
  const total = OPENING.reduce((sum, shot) => sum + shot.ms, 0);
  assert.ok(total >= 17_500 && total <= 19_000, `${total} ms`);
  assert.equal(sampleCinematic(OPENING, total), null);
  assert.equal(sampleCinematic(OPENING, total - 1).shot.id, '12-main-menu');
});

test('no edit is a hard cut: each one continues the move, or dips at a change of act', () => {
  for (let i = 1; i < OPENING.length; i++) {
    const before = OPENING[i - 1], after = OPENING[i];
    if (after.dipOnEntry) continue;
    assert.deepEqual(after.from, before.to, `${before.id} → ${after.id} shares its camera pose`);
    assert.deepEqual(fit(after), fit(before), `${before.id} → ${after.id} keeps the same compact framing`);
    assert.notEqual(after.liveOnly, true, 'the live Home camera is only entered through a dip');
  }
  assert.deepEqual(OPENING.filter(shot => shot.dipOnEntry).map(shot => shot.id),
    ['05-launch', '07-drift', '09-rocket-flight', '12-main-menu'], 'one light dip per change of place');
});

test('the studio hands the road its framing: a match cut on the lit rear quarter', () => {
  const orbit = OPENING[ids.indexOf('04-orbital-camera')], launch = OPENING[ids.indexOf('05-launch')];
  assert.deepEqual(launch.from, orbit.to);
  // Behind the rear axle and nearer the tail than the flank, at lamp height: the lit tail and outlets face the lens.
  const [side, height, back] = orbit.to.eye;
  assert.ok(back < -3 && Math.abs(side) < -back && height < 1.6, 'low behind the car, on its rear quarter');
});

test('the car keeps its screen direction: the film never crosses to its left side', () => {
  for (const shot of OPENING.slice(0, -1)) {
    for (const key of ['from', 'via', 'to']) {
      if (shot[key]) assert.ok(shot[key].eye[0] > -.5, `${shot.id} ${key} stays right of the centreline`);
    }
  }
});

test('shot sizes alternate so no two neighbours repeat one framing', () => {
  // Half the frame height at the subject, in metres, where each shot comes to rest: a macro aims at a part, a wide at the car.
  const reach = (pose, point) => Math.hypot(...pose.eye.map((v, i) => v - point[i]));
  const size = shot => Math.min(reach(shot.to, shot.to.target), reach(shot.to, [0, .7, 0])) * Math.tan(shot.to.fov * Math.PI / 360);
  const sizes = OPENING.slice(0, -1).map(size);
  assert.ok(Math.min(...sizes) < .8, 'a macro');
  assert.ok(Math.max(...sizes) > 5, 'a wide or aerial');
  for (let i = 1; i < sizes.length; i++) {
    const ratio = sizes[i] / sizes[i - 1];
    assert.ok(ratio > 1.12 || ratio < .9, `${ids[i - 1]} → ${ids[i]} changes shot size (${ratio.toFixed(2)})`);
  }
});

test('editorial accents belong to real shots; driving, drift and flight use the displayed car instead', () => {
  for (const id of ['01-awakening', '03-vehicle-reveal', '11-logo-reveal']) assert.ok(OPENING_CUES[id], id);
  for (const id of ['05-launch', '07-drift', '08-nitro', '08b-boost', '09-rocket-flight', '12-main-menu'])
    assert.equal(OPENING_CUES[id], undefined, `${id} does not play an unrelated shot-start sound`);
  for (const id of Object.keys(OPENING_CUES)) assert.ok(ids.includes(id), `${id} is a shot`);
});

test('every film shot is centred in the whole frame when no fold pane is reported, whatever view Home left on the camera', async () => {
  const { PerspectiveCamera, Object3D } = await import('three');
  const { beginWorldOpening, createWorldCinematicFrames } = await import('../src/world-cinematic-frames.ts');
  const canvas = {}, camera = new PerspectiveCamera(50, 1.6), actor = new Object3D();
  camera.setViewOffset(1.6, 1, .3, -.2, 1.6, 1); // the offset the live Home framing leaves behind
  camera.filmOffset = 6; // and the optical shift of the desktop Home lens
  camera.updateProjectionMatrix();
  const homeLens = camera.projectionMatrix.clone();
  const draw = createWorldCinematicFrames({ canvas, camera, player: new Object3D(), allowRaceMotion: () => true });
  beginWorldOpening(canvas, 0, () => {});
  const race = { phase: 'ready', trackId: 'coast' };
  for (const [index, shot] of OPENING.entries()) {
    const now = OPENING.slice(0, index).reduce((sum, item) => sum + item.ms, 0) + shot.ms / 2;
    const view = draw(race, () => ({ on: Boolean(camera.view?.enabled), film: camera.filmOffset, lens: camera.projectionMatrix.clone(), fov: camera.fov }),
      { now, venue: shot.liveOnly ? 'home' : shot.id === '09-rocket-flight' ? 'coast' : 'garage', actor });
    if (shot.liveOnly) {
      assert.equal(view.on, true, 'the Home shot keeps its live framing');
      assert.equal(view.film, 6);
      assert.ok(view.lens.equals(homeLens));
    } else {
      // clearViewOffset deliberately leaves old numbers in the disabled Three.js view object.
      assert.equal(view.on, false, `${shot.id} uses the full frame`);
      assert.equal(view.film, 0, `${shot.id} is optically centred`);
      const centred = new PerspectiveCamera(view.fov, 1.6, camera.near, camera.far);
      assert.ok(view.lens.equals(centred.projectionMatrix), `${shot.id} uses the exact centred lens`);
    }
    assert.equal(camera.filmOffset, 6, `${shot.id} restores the Home lens shift`);
    assert.ok(camera.projectionMatrix.equals(homeLens), `${shot.id} restores the Home projection`);
    assert.deepEqual([camera.view.offsetX, camera.view.offsetY, camera.view.enabled], [.3, -.2, true], `${shot.id} restores the live view`);
  }
});
