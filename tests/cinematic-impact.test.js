import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCinematicDirector } from '../src/cinematic-director.ts';
import { IMPACT_LIMIT, sampleCinematicImpact } from '../src/cinematic-impact.ts';
import { OPENING } from '../src/cinematic-shots.ts';

const hit = { at: 200, ms: 400, shake: .06, kick: .3, punch: 4 };
const pose = { eye: [0, 1.6, -7], target: [0, 1, 6], fov: 50 };
const shots = [{ id: 'hit', ms: 1000, from: pose, to: pose, impact: [hit] }];
const origin = new Vector3(3, 0, -40), forward = new Vector3(0, 0, -1);
const view = camera => ({ position: camera.position.toArray(), rotation: camera.quaternion.toArray(), fov: camera.fov });
const drawn = (list, at, motion) => {
  const camera = new PerspectiveCamera(57, 16 / 9, .1, 600), director = createCinematicDirector();
  director.start(list, 0, () => {});
  const live = view(camera);
  const seen = director.draw(at, camera, origin, forward, () => view(camera), undefined, 0, motion);
  return { camera, live, seen };
};

test('an impulse is silent outside its window and peaks just after the hit', () => {
  const quiet = { ...sampleCinematicImpact([hit], 199) };
  assert.deepEqual(quiet, { x: 0, y: 0, z: 0, fov: 0 });
  assert.deepEqual({ ...sampleCinematicImpact([hit], 600) }, quiet);
  assert.deepEqual({ ...sampleCinematicImpact(undefined, 300) }, quiet);
  const peak = { ...sampleCinematicImpact([hit], 245) }, tail = { ...sampleCinematicImpact([hit], 520) };
  assert.ok(peak.z > .2 && peak.fov > 2.8, 'kick and lens punch arrive within three frames');
  assert.ok(tail.z < peak.z * .2 && tail.fov < peak.fov * .2 && Math.abs(tail.x) < .01, 'and settle before the window ends');
  // The attack is a ramp, never a one-frame pop.
  assert.ok(sampleCinematicImpact([hit], 208).z < peak.z * .5);
});

test('the impulse is a pure function of shot time: no randomness and no per-frame allocation', t => {
  t.mock.method(Math, 'random', () => { throw new Error('impact must be deterministic'); });
  const a = sampleCinematicImpact([hit], 260), first = { ...a };
  const b = sampleCinematicImpact([hit], 260);
  assert.equal(a, b, 'one reused sample object');
  assert.deepEqual({ ...b }, first);
  assert.notDeepEqual({ ...sampleCinematicImpact([hit], 276) }, first);
});

test('stacked or oversized impulses stay inside the authored limit', () => {
  const wild = Array.from({ length: 6 }, () => ({ at: 0, ms: 300, shake: 4, kick: 9, punch: 60 }));
  for (let ms = 0; ms < 300; ms += 7) {
    const s = sampleCinematicImpact(wild, ms);
    assert.ok(Math.abs(s.x) <= IMPACT_LIMIT.shake && Math.abs(s.y) <= IMPACT_LIMIT.shake, `shake at ${ms}`);
    assert.ok(s.z >= 0 && s.z <= IMPACT_LIMIT.kick && s.fov >= 0 && s.fov <= IMPACT_LIMIT.punch, `kick and punch at ${ms}`);
  }
});

test('the director applies the impulse only when motion is allowed and hands the live camera back', () => {
  const calm = drawn(shots, 245, false), plain = drawn([{ ...shots[0], impact: undefined }], 245, true), moved = drawn(shots, 245, true);
  assert.deepEqual(calm.seen, plain.seen, 'Reduced Motion, Comfort and VFX Off see the authored pose');
  assert.ok(moved.seen.fov > plain.seen.fov + 2.8, 'lens punch');
  assert.ok(new Vector3(...moved.seen.position).distanceTo(new Vector3(...plain.seen.position)) > .2, 'kick');
  assert.deepEqual(moved.seen.rotation, plain.seen.rotation, 'a parallel shift: the aim never turns away from the car');
  for (const run of [calm, moved]) assert.deepEqual(view(run.camera), run.live);
  assert.deepEqual(drawn(shots, 100, true).seen, drawn(shots, 100, false).seen, 'nothing before the hit');
});

test('a throwing renderer still restores the camera after an impulse', () => {
  const camera = new PerspectiveCamera(57, 16 / 9, .1, 600), director = createCinematicDirector();
  director.start(shots, 0, () => {});
  const live = view(camera);
  assert.throws(() => director.draw(245, camera, origin, forward, () => { throw new Error('lost context'); }, undefined, 0, true));
  assert.deepEqual(view(camera), live);
});

test('a live-only shot never receives an impulse', () => {
  const live = [{ ...shots[0], liveOnly: true }];
  const run = drawn(live, 245, true);
  assert.deepEqual(run.seen, run.live);
});

test('the opening marks nitro, boost, take-off and landing, and the car stays inside every frame', () => {
  const marked = OPENING.filter(shot => shot.impact?.length).map(shot => shot.id);
  assert.deepEqual(marked, ['08-nitro', '08b-boost', '09-rocket-flight', '10-skyline-reveal']);
  const point = new Vector3();
  let start = 0;
  for (const shot of OPENING) {
    for (const impulse of shot.impact ?? []) {
      assert.ok(impulse.at >= 0 && impulse.at + impulse.ms <= shot.ms, `${shot.id} settles before its edit`);
      for (const aspect of [16 / 9, 390 / 844, 844 / 390]) {
        for (let ms = impulse.at; ms < impulse.at + impulse.ms; ms += 16) {
          const camera = new PerspectiveCamera(57, aspect, .1, 600), director = createCinematicDirector();
          director.start(OPENING, 0, () => {});
          director.draw(start + ms, camera, origin, forward, () => {
            camera.updateMatrixWorld();
            point.copy(origin).setY(.7).project(camera);
          }, undefined, 0, true);
          assert.ok(Math.abs(point.x) < .9 && Math.abs(point.y) < .9 && point.z < 1, `${shot.id} at ${ms} ms, aspect ${aspect.toFixed(2)}`);
        }
      }
    }
    start += shot.ms;
  }
});
