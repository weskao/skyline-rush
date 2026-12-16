import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../src/audio.js';
import { createRace } from '../src/game.js';
import { FINISH_CROWD, finishCrowdIntensity, planFinishCrowd, playFinishCrowd } from '../src/finish-crowd-audio.ts';

// Deterministic stand-in for Math.random (32-bit LCG).
function seeded(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
}

// Record the Web Audio boundary like tests/audio.test.js, plus automation history, loop flags and disconnects.
function fakeAudio(t) {
  const nodes = [];
  const param = () => ({ value: 0, events: [],
    setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); },
    setTargetAtTime(value) { this.value = value; },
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
    currentTime = 0; sampleRate = 100; state = 'running'; destination = {};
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

const tracked = nodes => nodes.filter(node => 'stopped' in node && node.onended); // voices under track()
const crowdSources = nodes => tracked(nodes).filter(node => node.kind === 'buffer' && node.loop === true);
const peak = gainNode => Math.max(0, ...gainNode.gain.events.map(([, value]) => value));

function finishScene(t, result, { mode = 'classic', busy = 0 } = {}) {
  const nodes = fakeAudio(t);
  const sound = createSound();
  t.after(() => sound.dispose());
  assert.equal(sound.setEnabled(true), true);
  const race = createRace();
  race.mode = mode;
  race.phase = 'racing';
  sound.update(race);
  for (let i = 0; i < busy; i++) sound.cue('tick');
  const before = nodes.length;
  race.phase = 'finished';
  race.result = result;
  sound.update(race);
  const master = nodes.find(node => node.kind === 'gain' && node.destination?.kind === 'compressor');
  return { nodes, added: nodes.slice(before), master, race };
}

test('FINISH_CROWD is frozen all the way down and stays a presence layer in the speech band', () => {
  const frozen = value => value === null || typeof value !== 'object' || (Object.isFrozen(value) && Object.values(value).every(frozen));
  assert.ok(frozen(FINISH_CROWD));
  const { roar, claps, whoos, intensity } = FINISH_CROWD;
  assert.ok(roar.bands.length >= 2);
  for (const band of roar.bands) {
    assert.ok(band.frequency >= 300 && band.frequency <= 3000, `roar band ${band.frequency} Hz`);
    assert.ok(band.gain > 0 && band.gain <= .16, 'a noise bed, not a blast');
  }
  assert.ok(roar.attack >= .15 && roar.attack <= .3);
  assert.ok(roar.decay[0] >= 2 && roar.decay[1] <= 4 && roar.decay[0] < roar.decay[1]);
  assert.ok(claps.count > 0 && claps.duration < .08 && claps.gain <= .1);
  assert.ok(whoos.count > 0 && whoos.rise > 1, 'whoos glide upwards');
  assert.ok(intensity.win === 1 && intensity.win > intensity.podium && intensity.podium > intensity.field &&
    intensity.field >= intensity.last && intensity.last > 0 && intensity.solo > 0);
});

test('only a completed crossing cheers, and a win cheers loudest', () => {
  const race = (result, extra = {}) => ({ phase: 'finished', mode: 'classic', rivals: new Array(7), result, ...extra });
  const { win, podium, field, last, solo } = FINISH_CROWD.intensity;
  assert.equal(finishCrowdIntensity(race({ position: 1, success: true })), win);
  assert.equal(finishCrowdIntensity(race({ position: 3, success: true })), podium);
  assert.equal(finishCrowdIntensity(race({ position: 4, success: true })), field);
  assert.equal(finishCrowdIntensity(race({ position: 8, success: true })), last);
  assert.ok(finishCrowdIntensity(race({ position: 6, success: true })) < field);
  assert.equal(finishCrowdIntensity(race({ time: 61, success: true }, { mode: 'time', rivals: [] })), solo);
  assert.equal(finishCrowdIntensity(race({ position: 1, success: false })), 0, 'a failed run gets no crowd');
  assert.equal(finishCrowdIntensity(race({ success: true, endReason: 'collisions' }, { mode: 'endless', rivals: [] })), 0);
  assert.equal(finishCrowdIntensity(race(null)), 0);
  assert.equal(finishCrowdIntensity({ ...race({ position: 1 }), phase: 'racing' }), 0);
  assert.equal(finishCrowdIntensity(null), 0);
});

test('the crowd schedule is deterministic for one RNG and varies between seeds', () => {
  assert.deepEqual(planFinishCrowd(1, 24, seeded(7)), planFinishCrowd(1, 24, seeded(7)));
  assert.notDeepEqual(planFinishCrowd(1, 24, seeded(7)).claps.hits, planFinishCrowd(1, 24, seeded(8)).claps.hits);
});

test('a win schedules a bigger, longer crowd than a mid-pack finish', () => {
  const win = planFinishCrowd(1, 24, seeded(3)), mid = planFinishCrowd(FINISH_CROWD.intensity.field, 24, seeded(3));
  assert.ok(win.claps.hits.length > mid.claps.hits.length);
  assert.ok(win.whoos.length > mid.whoos.length && mid.whoos.length >= 1);
  assert.ok(win.roar[0].peak > mid.roar[0].peak);
  assert.ok(win.roar[0].end > mid.roar[0].end);
  assert.equal(win.voices, win.roar.length + 1 + win.whoos.length);
});

test('the roar swells in fast and tails off naturally; claps are sparse transients; whoos rise', () => {
  const plan = planFinishCrowd(1, 24, seeded(11)), { roar, claps } = FINISH_CROWD;
  for (const layer of plan.roar) {
    assert.equal(layer.attack, roar.attack);
    assert.ok(layer.end - layer.attack - layer.hold >= roar.decay[0]);
  }
  const hits = plan.claps.hits.map(hit => hit.at);
  assert.deepEqual(hits, [...hits].sort((a, b) => a - b));
  hits.slice(1).forEach((at, i) => assert.ok(at - hits[i] > claps.duration, 'claps never overlap on the shared envelope'));
  assert.ok(hits[0] >= claps.start && hits.at(-1) <= claps.start + claps.spread + 1e-9);
  for (const whoo of plan.whoos) assert.ok(whoo.to > whoo.from);
});

test('no intensity or no free voice schedules nothing; a tight budget keeps the roar first', () => {
  assert.equal(planFinishCrowd(0, 24, seeded(1)).voices, 0);
  assert.equal(planFinishCrowd(1, 0, seeded(1)).voices, 0);
  const one = planFinishCrowd(1, 1, seeded(1));
  assert.equal(one.voices, 1);
  assert.equal(one.roar.length, 1);
  assert.equal(one.claps, null);
  assert.equal(one.whoos.length, 0);
  const three = planFinishCrowd(1, 3, seeded(1));
  assert.deepEqual([three.roar.length, !!three.claps, three.whoos.length], [2, true, 0]);
});

test('playFinishCrowd builds every layer from the shared noise through the given bus and hands it to track()', t => {
  const nodes = fakeAudio(t);
  const context = new AudioContext();
  context.currentTime = 10;
  const destination = { kind: 'master' }, noise = { kind: 'noise' }, handed = [];
  const used = playFinishCrowd({ context, destination, noise, track: (source, owned, end) => handed.push({ source, owned, end }) },
    1, 24, seeded(5));
  const plan = planFinishCrowd(1, 24, seeded(5));
  assert.equal(used, plan.voices);
  assert.equal(handed.length, plan.voices);
  for (const { source, owned, end } of handed) {
    assert.equal(source.buffer, noise);
    assert.equal(source.loop, true, 'layers longer than the 1 s buffer loop it');
    assert.ok(source.started >= 10 && end > source.started);
    assert.deepEqual(owned, [source.destination, source.destination.destination], 'filter and envelope are cleaned with the voice');
    assert.equal(source.destination.destination.destination, destination);
  }
  assert.equal(nodes.filter(node => node.kind === 'buffer').length, plan.voices, 'nothing else is created');
});

test('a race win plays the crowd under the finish arpeggio through the SFX bus, and every node is released', t => {
  const { added, master } = finishScene(t, { position: 1, success: true });
  assert.equal(added.filter(node => node.kind === 'oscillator').length, 4, 'the finish arpeggio still plays');
  const crowd = crowdSources(added);
  assert.equal(crowd.length, planFinishCrowd(1, 20, seeded(1)).voices);
  for (const source of crowd) assert.equal(source.destination.destination.destination, master);
  for (const source of tracked(added)) source.onended();
  for (const source of crowd) {
    assert.ok(source.disconnected && source.destination.disconnected && source.destination.destination.disconnected);
  }
});

test('a race win is louder and fuller than a mid-pack finish', t => {
  const win = finishScene(t, { position: 1, success: true }).added;
  const mid = finishScene(t, { position: 5, success: true }).added;
  assert.ok(crowdSources(win).length > crowdSources(mid).length);
  const loudest = added => Math.max(...crowdSources(added).map(source => peak(source.destination.destination)));
  assert.ok(loudest(win) > loudest(mid));
});

test('an endless collision end or a failed run gets no cheer', t => {
  assert.equal(crowdSources(finishScene(t, { success: true, endReason: 'collisions' }, { mode: 'endless' }).added).length, 0);
  assert.equal(crowdSources(finishScene(t, { position: 1, success: false }).added).length, 0);
});

test('the crowd only takes voices left under the 24-voice cap', t => {
  const roomy = finishScene(t, { position: 1, success: true }, { busy: 16 });
  assert.equal(crowdSources(roomy.added).length, 4, 'trimmed to the four voices left after the arpeggio');
  assert.ok(tracked(roomy.nodes).length <= 24);
  const full = finishScene(t, { position: 1, success: true }, { busy: 21 });
  assert.equal(crowdSources(full.added).length, 0);
  assert.ok(tracked(full.nodes).length <= 24);
});
