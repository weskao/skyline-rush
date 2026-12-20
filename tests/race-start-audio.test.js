import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RACE_START_CALLS, RACE_START_CEILING, RACE_START_CUES, isRaceStartCue, prewarmRaceStart, raceStartPcm, raceStartReady,
  resetRaceStartRender,
} from '../src/race-start-audio.ts';
import { START_SAMPLE_RATE as SR } from '../src/race-start-dsp.ts';

// Power of one frequency over [from, to) seconds (Goertzel), normalised by window length.
function power(samples, hz, from, to) {
  const start = Math.round(from * SR), end = Math.round(to * SR), coefficient = 2 * Math.cos(2 * Math.PI * hz / SR);
  let previous = 0, before = 0;
  for (let i = start; i < end; i++) { const next = samples[i] + coefficient * previous - before; before = previous; previous = next; }
  return (previous * previous + before * before - coefficient * previous * before) / (end - start) ** 2;
}
const rms = (samples, from, to) => {
  let sum = 0;
  for (let i = Math.round(from * SR); i < Math.round(to * SR); i++) sum += samples[i] ** 2;
  return Math.sqrt(sum / (Math.round(to * SR) - Math.round(from * SR)));
};

test('only the four grid calls are race-start cues', () => {
  assert.deepEqual(RACE_START_CUES, ['grid-3', 'grid-2', 'grid-1', 'go']);
  assert.ok(RACE_START_CUES.every(isRaceStartCue));
  assert.equal(isRaceStartCue('finish'), false);
  assert.equal(isRaceStartCue('hasOwnProperty'), false);
});

test('each count sounds the start-light pitch and GO the octave above it, in the rendered audio itself', () => {
  for (const name of RACE_START_CUES) {
    const [left] = raceStartPcm(name), count = RACE_START_CALLS['grid-3'].signal.hz;
    const ownPitch = RACE_START_CALLS[name].signal.hz, other = name === 'go' ? count : count * 2;
    // The first 120 ms belong to the call; the other tone is at least 10 dB weaker there.
    assert.ok(power(left, ownPitch, .02, .14) > 10 * power(left, other, .02, .14), name);
  }
});

test('the call stands clear of its own crowd and engines, and GO is the loudest moment of the start', () => {
  const onset = name => rms(raceStartPcm(name)[0], .01, .15);
  const after = name => rms(raceStartPcm(name)[0], .4, .9);
  for (const name of ['grid-3', 'grid-2', 'grid-1']) assert.ok(onset(name) > 2.5 * after(name), `${name} reads as a beat over the bed`);
  assert.ok(onset('go') > onset('grid-3'), 'GO hits harder than a count');
  assert.ok(rms(raceStartPcm('go')[0], .4, .7) > after('grid-3'), 'the launch and the crowd burst follow the GO hit');
  assert.ok(after('grid-1') > after('grid-3'), 'the grid is louder on 1 than on 3');
});

test('every call is bounded stereo PCM that ends on silence', () => {
  for (const name of RACE_START_CUES) {
    const [left, right] = raceStartPcm(name);
    assert.equal(left.length, Math.ceil(RACE_START_CALLS[name].seconds * SR));
    assert.equal(right.length, left.length);
    let peak = 0, difference = 0;
    for (let i = 0; i < left.length; i++) {
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
      difference = Math.max(difference, Math.abs(left[i] - right[i]));
      assert.ok(Number.isFinite(left[i]) && Number.isFinite(right[i]));
    }
    assert.ok(peak <= RACE_START_CEILING && peak > .05, `${name} peak ${peak}`);
    assert.ok(difference > .005, `${name} has width`);
    assert.ok(Math.abs(left.at(-1)) < 1e-6 && Math.abs(right.at(-1)) < 1e-6);
  }
});

test('the render spreads over many short idle-frame steps and is deterministic', () => {
  const before = RACE_START_CUES.map(name => Float32Array.from(raceStartPcm(name)[0]));
  resetRaceStartRender();
  let steps = 0;
  while (!raceStartReady()) { prewarmRaceStart(); steps++; assert.ok(steps < 100); }
  assert.ok(steps >= RACE_START_CUES.length * 6, `at least six steps per call, got ${steps}`);
  prewarmRaceStart(); // nothing left to do
  RACE_START_CUES.forEach((name, index) => assert.deepEqual(raceStartPcm(name)[0], before[index], `${name} renders the same samples`));
});

test('a call needed before prewarming finished renders on demand without losing the order of the rest', () => {
  resetRaceStartRender();
  prewarmRaceStart(); prewarmRaceStart(); // grid-3 half done
  const go = raceStartPcm('go');
  assert.equal(go[0].length, Math.ceil(RACE_START_CALLS.go.seconds * SR));
  assert.equal(raceStartReady(), false);
  while (!raceStartReady()) prewarmRaceStart();
  assert.equal(raceStartPcm('go'), go, 'a finished call is kept, not rendered again');
});

test('GO leaves no sustained tail: no engine drone or crowd swell rings on after the call', () => {
  const [left, right] = raceStartPcm('go'), seconds = left.length / SR;
  assert.ok(seconds <= 1, `GO lasts ${seconds}s`);
  const hit = rms(left, .01, .15), end = Math.max(rms(left, seconds - .15, seconds), rms(right, seconds - .15, seconds));
  assert.ok(end < hit / 20, `last 150 ms at ${(20 * Math.log10(end / hit)).toFixed(1)} dB under the hit`);
});
