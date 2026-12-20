import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../src/audio.js';
import { createRace } from '../src/game.js';
import { FINISH_CROWD, finishCrowdCheers, victoryCrowdReady, warmVictoryCrowd } from '../src/finish-crowd-audio.ts';
import { VICTORY_CROWD, excitementAt, renderVictoryCrowd, renderVictoryCrowdNow } from '../src/victory-crowd-render.ts';
import { CROWD_SAMPLE_RATE as RATE, WORDS, createRandom, randomSpeaker, renderClap, renderShout } from '../src/crowd-voice-synth.ts';

const frozen = value => value === null || typeof value !== 'object' || (Object.isFrozen(value) && Object.values(value).every(frozen));
const rms = (pcm, from, to) => {
  let sum = 0; const a = Math.round(from * RATE), b = Math.round(to * RATE);
  for (let i = a; i < b; i++) sum += pcm.left[i] ** 2 + pcm.right[i] ** 2;
  return Math.sqrt(sum / (2 * (b - a)));
};
const db = (a, b) => 20 * Math.log10(a / b);

// Record the Web Audio boundary like tests/audio.test.js, plus automation history and disconnects.
function fakeAudio(t) {
  const nodes = [];
  const param = () => ({ value: 0, events: [],
    setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); },
    setTargetAtTime(value, time) { this.value = value; this.events.push(['target', value, time]); },
    linearRampToValueAtTime(value, time) { this.value = value; this.events.push(['linear', value, time]); },
    exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(['exp', value, time]); },
    cancelScheduledValues() {} });
  const node = kind => {
    const result = { kind, frequency: param(), gain: param(), Q: param(), threshold: param(), ratio: param(), disconnected: false,
      connect(destination) { this.destination = destination; return destination; }, disconnect() { this.disconnected = true; },
      start(time, offset) { this.started = time; this.offset = offset; }, stop(time) { this.stopped = time; } };
    nodes.push(result); return result;
  };
  globalThis.AudioContext = class {
    currentTime = 0; sampleRate = 48000; state = 'running'; destination = {};
    createOscillator() { return node('oscillator'); }
    createGain() { return node('gain'); }
    createBiquadFilter() { return node('filter'); }
    createDynamicsCompressor() { return node('compressor'); }
    createBufferSource() { return node('buffer'); }
    createBuffer(numberOfChannels, length, sampleRate) {
      const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      return { numberOfChannels, length, sampleRate, getChannelData: channel => channels[channel] };
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { return Promise.resolve(); }
  };
  t.after(() => { delete globalThis.AudioContext; });
  // The mock clock never advances, so pin wall time too or the stall detector drops every cue.
  if (!performance.now.mock) t.mock.method(performance, 'now', () => 0);
  return nodes;
}

const crowdVoices = nodes => nodes.filter(node => node.kind === 'buffer' && node.buffer?.numberOfChannels === 2 && node.onended);

function finishScene(t, result, { mode = 'classic', rivals } = {}) {
  const nodes = fakeAudio(t);
  const sound = createSound();
  t.after(() => sound.dispose());
  assert.equal(sound.setEnabled(true), true);
  const race = createRace();
  race.mode = mode;
  if (rivals) race.rivals = rivals;
  race.phase = 'racing';
  sound.update(race);
  const before = nodes.length;
  race.phase = 'finished';
  race.result = result;
  sound.update(race);
  const master = nodes.find(node => node.kind === 'gain' && node.destination?.kind === 'compressor');
  return { nodes, added: nodes.slice(before), master, race, sound };
}

test('the warm-up renders the cheer in bounded slices before any finish', async () => {
  const slices = [...function* () { const steps = renderVictoryCrowd(); while (!steps.next().done) yield; }()].length;
  assert.ok(slices > 300, `the render is split into many small steps (${slices})`);
  warmVictoryCrowd();
  for (let waited = 0; !victoryCrowdReady() && waited < 60_000; waited += 50) await new Promise(done => setTimeout(done, 50));
  assert.equal(victoryCrowdReady(), true);
});

test('tuning tables are frozen and the cheer keeps phone-audible, safe levels', () => {
  assert.ok(frozen(VICTORY_CROWD) && frozen(FINISH_CROWD));
  assert.ok(VICTORY_CROWD.highpass >= 100 && VICTORY_CROWD.highpass <= 200);
  assert.ok(FINISH_CROWD.level > 0 && FINISH_CROWD.level <= .4);
  assert.ok(FINISH_CROWD.stinger.ratio < 1 && FINISH_CROWD.music.ratio < 1);
  const shares = VICTORY_CROWD.words.reduce((sum, [, share]) => sum + share, 0);
  assert.ok(Math.abs(shares - 1) < 1e-9, 'word shares add up to the whole crowd');
});

test('only a real 1st place at the line cheers', () => {
  const race = (result, extra = {}) => ({ phase: 'finished', mode: 'classic', rivals: new Array(7), result, ...extra });
  assert.equal(finishCrowdCheers(race({ position: 1, success: true })), true);
  assert.equal(finishCrowdCheers(race({ position: 1, success: true }, { mode: 'elimination' })), true);
  for (const position of [2, 3, 5, 8]) assert.equal(finishCrowdCheers(race({ position, success: true })), false, `P${position}`);
  assert.equal(finishCrowdCheers(race({ position: 1, success: false })), false, 'a failed run gets no crowd');
  assert.equal(finishCrowdCheers(race({ position: 1, time: 61, success: true }, { mode: 'time', rivals: [] })), false, 'a solo run has nobody to beat');
  assert.equal(finishCrowdCheers(race({ success: true, endReason: 'collisions', position: 1 }, { mode: 'endless' })), false);
  assert.equal(finishCrowdCheers({ ...race({ position: 1 }), phase: 'racing' }), false);
  assert.equal(finishCrowdCheers(race(null)), false);
  assert.equal(finishCrowdCheers(null), false);
});

test('the excitement curve erupts at the line, swells again, then settles to silence', () => {
  assert.ok(excitementAt(0) > 0 && excitementAt(0) < .5, 'the stands are already loud on the approach');
  assert.equal(Math.max(...[.4, .5, .6, .7].map(excitementAt)), 1);
  assert.ok(excitementAt(2.25) > excitementAt(1.5), 'a second swell');
  assert.ok(excitementAt(4.4) < .5 && excitementAt(7) === 0);
});

test('the rendered cheer is deterministic, wide, erupts at the line and dies away cleanly', () => {
  const pcm = renderVictoryCrowdNow(), again = renderVictoryCrowdNow();
  assert.equal(pcm.left.length, Math.round(VICTORY_CROWD.seconds * RATE));
  assert.deepEqual(pcm.left.subarray(40000, 40100), again.left.subarray(40000, 40100));
  let peak = 0, difference = 0;
  for (let i = 0; i < pcm.left.length; i++) {
    peak = Math.max(peak, Math.abs(pcm.left[i]), Math.abs(pcm.right[i]));
    difference += Math.abs(pcm.left[i] - pcm.right[i]);
  }
  assert.ok(peak < 1, `soft-limited peak ${peak}`);
  assert.ok(difference / pcm.left.length > .01, 'a stereo stadium, not a mono point');
  const approach = rms(pcm, .01, .08), eruption = rms(pcm, .5, 1.2), settling = rms(pcm, 4.6, 5.4), tail = rms(pcm, 7.6, 8.2);
  assert.ok(db(eruption, approach) >= 4, `the stands erupt at the line (${db(eruption, approach).toFixed(1)} dB)`);
  assert.ok(db(eruption, settling) >= 6, `then settle (${db(eruption, settling).toFixed(1)} dB)`);
  assert.ok(db(eruption, tail) >= 30, 'the reverb tail fades out');
  assert.equal(Math.abs(pcm.left.at(-1)) + Math.abs(pcm.right.at(-1)), 0, 'the last sample is silent');
});

test('the cheer carries its energy where phone speakers play it, with a live presence on top', () => {
  const pcm = renderVictoryCrowdNow();
  const share = (cutoff, high) => {
    const k = 1 - Math.exp(-2 * Math.PI * cutoff / RATE);
    let low = 0, all = 0, total = 0;
    for (let i = Math.round(.3 * RATE); i < 3 * RATE; i++) { low += (pcm.left[i] - low) * k; all += low * low; total += pcm.left[i] ** 2; }
    return high ? 1 - all / total : all / total;
  };
  assert.ok(share(200, false) < .12, 'most energy is above 200 Hz');
  assert.ok(share(2000, true) > .08, 'shouts, claps and whistles keep 2 kHz and up alive');
});

test('voices and claps are normalised one-shots with distinct shapes', () => {
  const random = createRandom(7);
  for (const word of Object.keys(WORDS)) {
    const grain = renderShout(word, randomSpeaker(random, word), .6, random);
    assert.equal(grain.length, Math.round(.6 * RATE));
    assert.ok(Math.abs(Math.max(...grain.map(Math.abs)) - 1) < 1e-6, `${word} peaks at 1`);
    assert.ok(Math.abs(grain.at(-1)) < .05, `${word} releases`);
  }
  const clap = renderClap(1800, 4, random);
  assert.ok(clap.length < .05 * RATE);
  const head = Math.max(...clap.subarray(0, 200).map(Math.abs)), end = Math.max(...clap.subarray(-200).map(Math.abs));
  assert.ok(head > .5 && end < .05, 'a sharp transient that dies at once');
  assert.notDeepEqual(createRandom(1)(), createRandom(2)());
});

test('a race win plays one stereo cheer voice under the finish arpeggio and steps the music back', t => {
  const { added, master } = finishScene(t, { position: 1, success: true });
  assert.equal(added.filter(node => node.kind === 'oscillator').length, 4, 'the finish arpeggio still plays');
  const [cheer, ...extra] = crowdVoices(added);
  assert.ok(cheer && extra.length === 0, 'exactly one cheer voice');
  assert.equal(cheer.buffer.sampleRate, RATE);
  assert.equal(cheer.buffer.length, Math.round(VICTORY_CROWD.seconds * RATE));
  assert.equal(cheer.destination.destination, master, 'through the SFX bus, so mute and volume apply');
  assert.deepEqual(cheer.destination.gain.events[0], ['set', FINISH_CROWD.level, FINISH_CROWD.delay]);
  assert.ok(cheer.stopped >= VICTORY_CROWD.seconds);
  cheer.onended();
  assert.ok(cheer.disconnected && cheer.destination.disconnected, 'the voice and its gain are released');
});

test('no crowd for a lost, failed, solo or crashed finish', t => {
  for (const [result, options] of [
    [{ position: 2, success: true }], [{ position: 6, success: true }], [{ position: 1, success: false }],
    [{ position: 1, time: 50, success: true }, { mode: 'time', rivals: [] }],
    [{ position: 1, success: true, endReason: 'collisions' }, { mode: 'endless' }],
  ]) {
    assert.equal(crowdVoices(finishScene(t, result, options).added).length, 0, JSON.stringify(result));
  }
});

test('a winning Cup stage cheers on its finish update and never repeats', t => {
  const { nodes, added, race, sound } = finishScene(t, { position: 1, success: true }, { mode: 'cup' });
  assert.equal(crowdVoices(added).length, 1);
  sound.update(race);
  assert.equal(crowdVoices(nodes).length, 1);
  assert.equal(crowdVoices(finishScene(t, { position: 2, success: true }, { mode: 'cup' }).added).length, 0);
});

test('the victory fanfare lowers a playing cheer and lets it come back', t => {
  const { added, sound } = finishScene(t, { position: 1, success: true });
  const [cheer] = crowdVoices(added);
  sound.cue('victory', .5);
  const targets = cheer.destination.gain.events.filter(([kind]) => kind === 'target');
  assert.equal(targets.length, 2);
  assert.ok(targets[0][1] < FINISH_CROWD.level && targets[0][2] >= .4, 'down as the fanfare starts');
  assert.equal(targets[1][1], FINISH_CROWD.level);
  assert.ok(targets[1][2] > targets[0][2], 'back up after it');
});

test('a muted or paused finish starts no cheer', t => {
  const nodes = fakeAudio(t);
  const sound = createSound();
  t.after(() => sound.dispose());
  sound.setEnabled(true);
  sound.setEnabled(false);
  const race = createRace();
  race.phase = 'racing';
  sound.update(race);
  race.phase = 'finished';
  race.result = { position: 1, success: true };
  sound.update(race);
  assert.equal(crowdVoices(nodes).length, 0);
});
