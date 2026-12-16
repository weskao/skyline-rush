import assert from 'node:assert/strict';
import test from 'node:test';
import { OPENING } from '../src/cinematic-shots.ts';
import { createOpeningAudioState, OPENING_CUES } from '../src/cinematic-audio.ts';
import { FEEDBACK_SOUNDS, FEEDBACK_TEXTURES } from '../src/feedback-sounds.ts';

test('cinematic accents have authored sound and short bounded tails instead of reusing race signals', () => {
  const shots = new Set(OPENING.map(shot => shot.id));
  assert.deepEqual(Object.keys(OPENING_CUES), ['01-awakening', '03-vehicle-reveal', '11-logo-reveal']);
  for (const [shot, cue] of Object.entries(OPENING_CUES)) {
    assert.ok(shots.has(shot));
    assert.match(cue, /^cinematic-/);
    assert.ok(FEEDBACK_SOUNDS[cue]?.length);
    for (const [, , duration, delay, volume] of FEEDBACK_SOUNDS[cue]) {
      assert.ok(duration + delay <= .42 && volume <= .05, cue);
    }
    assert.ok((FEEDBACK_TEXTURES[cue]?.[2] ?? 0) <= .42, cue);
  }
});

test('a displayed car drives the engine, and scene cuts do not replay the same vehicle event', () => {
  const audio = createOpeningAudioState(), car = { speed: 58, altitude: 0, nitroTime: 0, boosting: false, thrusting: false };
  const frame = { shot: '05-launch', car };
  assert.deepEqual(audio.present(frame), []);
  assert.equal(audio.mix.active, true);
  assert.equal(audio.mix.car.speed, 58);
  car.speed = 70; car.nitroTime = 1;
  assert.equal(audio.mix.car.speed, 58, 'planning another frame cannot change the last presented engine target');
  frame.shot = '08-nitro';
  assert.deepEqual(audio.present(frame), ['boost']);
  assert.deepEqual(audio.present(frame), []);
  car.nitroTime = 0;
  frame.shot = '08b-boost';
  car.boosting = true;
  assert.deepEqual(audio.present(frame), ['boost'], 'a slow frame may not show the off bit between NITRO and BOOST');
  car.boosting = false; car.altitude = 6; car.thrusting = true;
  frame.shot = '09-rocket-flight';
  assert.deepEqual(audio.present(frame), ['lift']);
  assert.equal(audio.mix.car.thrusting, true);
  assert.equal(audio.mix.car.altitude, 6);
  car.thrusting = false;
  assert.deepEqual(audio.present(frame), []);
  assert.equal(audio.mix.active, true, 'descent retains engine and passing air without the active thruster');
  car.altitude = 0;
  car.landing = { speed: 7 };
  frame.shot = '10-skyline-reveal';
  assert.deepEqual(audio.present(frame), [{ intensity: .5, landing: true, barrier: false }]);
  assert.deepEqual(audio.present(frame), []);
  audio.reset();
  assert.equal(audio.mix.active, false);
  assert.equal(audio.mix.car.speed, 0);
  assert.deepEqual(audio.present(frame), [{ intensity: .5, landing: true, barrier: false }], 'replay starts a fresh set of cue edges');
});
