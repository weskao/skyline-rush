import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../src/audio.js';
import { startRoadRecovery } from '../src/road-falls.ts';
import { createRace, requestRaceReset, stepRace } from '../src/game.js';
import { raceStartReady, resetRaceStartRender } from '../src/race-start-audio.ts';

const midiHz = note => 440 * 2 ** ((note - 69) / 12);

// Record the Web Audio boundary; synthesizers, cue selection and event tracking stay real.
function installAudio(t) {
  const nodes = [];
  const param = () => ({ value: 0, setValueAtTime(value, time) { this.value = value; this.lastSet = time; },
    setTargetAtTime(value) { this.value = value; }, linearRampToValueAtTime(value) { this.value = value; this.attackPeak = value; },
    exponentialRampToValueAtTime(value) { this.value = value; }, cancelScheduledValues() {} });
  const node = kind => {
    const result = { kind, frequency: param(), gain: param(), Q: param(), threshold: param(), ratio: param(),
      connect(destination) { this.destination = destination; return destination; }, disconnect() {}, start(time) { this.started = time; }, stop(time) { this.stopped = time; } };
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
  // currentTime never moves here, so >500 ms of real wall time (a loaded runner) reads as a stalled clock and drops cues.
  if (!performance.now.mock) t.mock.method(performance, 'now', () => 0);
  const sound = createSound();
  t.after(() => sound.dispose());
  return { nodes, sound };
}

test('the mock audio clock never reads as stalled on a slow runner: wall time is frozen with it unless the test drives it', t => {
  installAudio(t);
  assert.ok(performance.now.mock, 'installAudio pins performance.now while the mock currentTime stays put');
  assert.equal(performance.now(), performance.now());
});

test('opening audio asks iOS for media playback so the silent switch does not mute it', t => {
  const session = { type: 'auto' };
  Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
  t.after(() => { delete navigator.audioSession; });
  const { sound } = installAudio(t);
  assert.equal(session.type, 'auto', 'nothing changes before audio is enabled');
  assert.equal(sound.setMusic(true), true);
  assert.equal(session.type, 'playback');
});

test('a tap rebuilds a context iOS left suspended so saved music starts on the first touch', t => {
  const activation = { isActive: false };
  Object.defineProperty(navigator, 'userActivation', { value: activation, configurable: true });
  t.after(() => { delete navigator.userActivation; });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { nodes, sound } = installAudio(t);
  const made = [];
  globalThis.AudioContext = class extends globalThis.AudioContext {
    state = 'suspended'; closed = false;
    constructor() { super(); made.push(this); }
    close() { this.closed = true; return super.close(); }
    resume() { return new Promise(() => {}); } // iOS leaves a resume outside a gesture pending, so the context stays suspended
  };
  sound.setMusic(true);
  sound.setEnabled(true);
  assert.equal(made.length, 1, 'page load opens one context without rebuilding it');
  activation.isActive = true;
  sound.setMusic(true);
  assert.equal(made.length, 2, 'the first tap replaces the context made outside a gesture');
  assert.ok(made[0].closed);
  assert.equal(nodes.filter(item => item.kind === 'compressor').at(-1).destination, made[1].destination);
  sound.setEnabled(true);
  assert.equal(made.length, 2, 'later events of the same tap leave the fresh context to start');
  now = 5000;
  sound.setMusic(true);
  assert.equal(made.length, 3, 'a tapped context still stuck later (iOS interruption) is rebuilt');
  const limiter = nodes.filter(item => item.kind === 'compressor').at(-1);
  assert.ok(nodes.some(item => item.kind === 'gain' && item.destination === limiter && item.gain.value > 0),
    'the rebuilt context keeps effects audible without another settings change');
});

test('a hidden page suspends audio so the playback session cannot keep music going in the background', t => {
  const { sound } = installAudio(t);
  sound.setHidden(true);
  assert.equal(sound.setMusic(true), true);
  assert.equal(sound.running(), false, 'enabling audio while hidden does not start it');
  sound.setHidden(false);
  assert.equal(sound.running(), true);
  sound.setHidden(true);
  assert.equal(sound.running(), false);
  sound.setEnabled(true);
  assert.equal(sound.running(), false, 'a settings change while hidden does not resume it');
  sound.setHidden(false);
  assert.equal(sound.running(), true);
});

// Sky Spiral's first pad (MIDI 56) is not the shared intro pad (57) or race pad (55).
function heardFrequencies(t, trackId, phase) {
  const { nodes, sound } = installAudio(t);
  const race = createRace(trackId);
  race.phase = phase;
  race.player.speed = 40;
  assert.equal(sound.setMusic(true), true);
  sound.update(race);
  // The opening bar identifies the song: notes starting in the first 0.25 s and not cancelled by a song change
  // (stop() with no time). The intro's later lead notes legitimately reach course pitches.
  return nodes.filter(item => item.kind === 'oscillator' && 'stopped' in item && item.stopped !== undefined && item.started < 0.25)
    .map(item => item.frequency.value);
}

test('selecting Sky Spiral on the menu keeps the shared intro', t => {
  const heard = heardFrequencies(t, 'spiral', 'ready');
  assert.ok(heard.some(hz => Math.abs(hz - midiHz(57)) < 0.05), 'shared intro plays on the menu');
  assert.equal(heard.some(hz => Math.abs(hz - midiHz(56)) < 0.05), false, 'Sky Spiral music stays silent until the race starts');
});

test('racing Sky Spiral keeps its background music instead of the shared race song', t => {
  const heard = heardFrequencies(t, 'spiral', 'racing');
  assert.ok(heard.some(hz => Math.abs(hz - midiHz(56)) < 0.05), 'Sky Spiral pad plays during the race');
  assert.equal(heard.some(hz => Math.abs(hz - midiHz(55)) < 0.05), false, 'shared race song stays silent');
});

// Opening pads sit outside the shared intro (57) and race (55) pads.
const COURSE_PADS = { spiral:56, neon:61, canyon:68, aurora:74, taipei:62, tokyo:63, alpine:58, coastal:65, cosmic:66 };

for (const [trackId, pad] of Object.entries(COURSE_PADS)) {
  test(`selecting ${trackId} on the menu keeps the shared intro`, t => {
    const heard = heardFrequencies(t, trackId, 'ready');
    assert.ok(heard.some(hz => Math.abs(hz - midiHz(57)) < 0.05), `${trackId} menu keeps the intro`);
    assert.equal(heard.some(hz => Math.abs(hz - midiHz(pad)) < 0.05), false, `${trackId} music stays silent on the menu`);
  });

  test(`racing ${trackId} plays its own music instead of the shared race song`, t => {
    const heard = heardFrequencies(t, trackId, 'racing');
    assert.ok(heard.some(hz => Math.abs(hz - midiHz(pad)) < 0.05), `${trackId} pad plays during the race`);
    assert.equal(heard.some(hz => Math.abs(hz - midiHz(55)) < 0.05), false, `${trackId} leaves the shared race song silent`);
  });
}

function audioScene(t) {
  const { nodes, sound } = installAudio(t);
  const race = createRace();
  race.phase = 'racing'; race.player.speed = 60;
  assert.equal(sound.setEnabled(true), true);
  sound.update(race);
  return { sound, race, nodes, tones: () => nodes.filter(node => node.kind === 'oscillator').length };
}

test('collected pickups produce one cue and never replay while muted, paused or after restart', t => {
  const { sound, race, tones } = audioScene(t);
  const pickup = race.pickups[0];
  const before = tones();
  pickup.taken = true; sound.update(race);
  assert.ok(tones() > before, 'collection emits a synthesized pickup tone');
  const collected = tones(); sound.update(race);
  assert.equal(tones(), collected);
  race.phase = 'paused'; race.pickups[1].taken = true; sound.update(race);
  race.phase = 'racing'; sound.update(race);
  assert.equal(tones(), collected);
  sound.setEnabled(false); race.pickups[2].taken = true; sound.update(race);
  sound.setEnabled(true); sound.update(race);
  assert.equal(tones(), collected);
  const next = createRace(); next.phase = 'racing'; next.pickups[0].taken = true;
  sound.update(next);
  assert.equal(tones(), collected, 'new race does not replay preexisting collection state');
});

test('vehicle reset creates a confirmation, return air sweep and tyre touchdown on Web Audio', t => {
  const { sound, race, nodes } = audioScene(t);
  let index = nodes.length;
  const read = () => {
    sound.update(race);
    const added = nodes.slice(index);
    index = nodes.length;
    return {
      tones: added.filter(node => node.kind === 'oscillator').map(node => node.frequency.value),
      bursts: added.filter(node => node.kind === 'buffer' && !node.loop).length,
    };
  };
  assert.equal(requestRaceReset(race), true);
  assert.deepEqual(read(), { tones: [410, 760], bursts: 1 });
  assert.deepEqual(read(), { tones: [], bursts: 0 });
  const stages = [];
  while (race.player.recovery) {
    stepRace(race, {}, 1 / 60);
    const added = read();
    if (added.tones.length || added.bursts) stages.push(added);
  }
  assert.deepEqual(stages, [
    { tones: [330, 840], bursts: 1 },
    { tones: [52, 150], bursts: 1 },
  ]);
  assert.deepEqual(read(), { tones: [], bursts: 0 });
});

test('NITRO reuses boost ignition once per activation and sustains the thrust sound', t => {
  const { sound, race, nodes, tones } = audioScene(t);
  const before = tones();
  race.player.nitroTime = 2.5; sound.update(race);
  assert.ok(tones() > before);
  const after = tones(); sound.update(race);
  assert.equal(tones(), after);
  const thrust = nodes.find(node => node.kind === 'filter' && node.frequency.value === 950).destination;
  assert.ok(thrust.gain.value > 0);
  race.player.nitroTime = 0; sound.update(race);
  assert.equal(thrust.gain.value, 0);
});

test('drift screech builds with charge thresholds and silences on release/pause', t => {
  const { sound, race, nodes } = audioScene(t);
  const skid = nodes.find(node => node.kind === 'filter' && node.frequency.value === 2300).destination;
  const levels = [];
  for (const time of [0.3, 0.61, 1.21, 2.01]) { // below, then just past each DRIFT_REWARDS threshold
    race.player.drift = { time, dir: 1 }; sound.update(race); levels.push(skid.gain.value);
  }
  assert.ok(levels[0] > 0, 'drift state alone drives screech');
  assert.ok(levels.every((level, i) => i === 0 || level > levels[i - 1]));
  race.phase = 'paused'; sound.update(race); assert.equal(skid.gain.value, 0);
  race.phase = 'racing'; race.player.drift = null; sound.update(race); assert.equal(skid.gain.value, 0);
});

test('each roll starts one noise whoosh; mute and pause consume it without replaying', t => {
  const { sound, race, nodes } = audioScene(t);
  const bursts = () => nodes.filter(node => node.kind === 'buffer' && !node.loop).length;
  const before = bursts();
  race.player.trick = { dir: 1, time: 0, done: false };
  sound.update(race);
  assert.equal(bursts(), before + 1);
  race.player.trick.time = .3; sound.update(race);
  assert.equal(bursts(), before + 1);
  race.phase = 'paused';
  race.player.trick = { dir: -1, time: 0, done: false }; sound.update(race);
  race.phase = 'racing'; sound.update(race);
  assert.equal(bursts(), before + 1);
  sound.setEnabled(false);
  race.player.trick = { dir: 1, time: 0, done: false }; sound.update(race);
  sound.setEnabled(true); sound.update(race);
  assert.equal(bursts(), before + 1);
  race.player.trick = { dir: -1, time: 0, done: false }; sound.update(race);
  assert.equal(bursts(), before + 2);
});

test('louder channel gains preserve slider curves, phase balance and mute', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace();
  race.phase = 'racing';
  sound.setEnabled(true, 0.5);
  sound.setMusic(true, 0.5);
  sound.update(race);
  const [effects, music] = nodes.filter(node => node.kind === 'gain' && node.destination?.kind === 'compressor');
  assert.equal(effects.gain.value, 1.6 * 0.25);
  assert.equal(music.gain.value, 1.25 * 0.25);
  sound.setEnabled(true);
  sound.setMusic(true);
  sound.update(race);
  assert.equal(effects.gain.value, 1.6);
  assert.equal(music.gain.value, 1.25);
  race.phase = 'ready'; sound.update(race);
  assert.equal(music.gain.value, 1.625);
  race.phase = 'paused'; sound.update(race);
  assert.equal(music.gain.value, 0.625);
  sound.setEnabled(false); sound.setMusic(false); sound.update(race);
  assert.equal(effects.gain.value, 0);
  assert.equal(music.gain.value, 0);
});

test('Checkpoint Rush plays its own soundtrack instead of the general racing pad', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace('coast', {mode:'checkpoint'});
  race.phase='racing';
  sound.setMusic(true);
  sound.update(race);
  // Intro notes queued before the first update and cancelled by it (stop() with no time) are never heard.
  const frequencies = nodes.filter(n=>n.kind==='oscillator' && n.stopped !== undefined).map(n=>n.frequency.value);
  assert.ok(frequencies.some(hz=>Math.abs(hz-midiHz(60))<0.05));
  assert.equal(frequencies.some(hz=>Math.abs(hz-midiHz(55))<0.05),false);
});

test('checkpoint pass triggers a new Web Audio tone once, and muted changes cannot replay', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace('coast',{mode:'checkpoint'});
  race.phase='racing';
  sound.setEnabled(true);
  const tones=()=>nodes.filter(n=>n.kind==='oscillator').length;
  sound.update(race);
  const count=tones();
  race.checkpoint.passed++;
  sound.update(race);
  assert.ok(tones()>count, 'passed checkpoint emits special synthetic chime');
  const after=tones();
  sound.update(race);
  assert.equal(tones(),after,'same gate cannot chime repeatedly');
  sound.setEnabled(false);
  race.checkpoint.passed++;
  sound.update(race);
  sound.setEnabled(true);
  sound.update(race);
  assert.equal(tones(),after,'events during mute are consumed');
});


test('racing Coast retains the shared race pad after new course songs are added', t => {
  const heard = heardFrequencies(t, 'coast', 'racing');
  assert.ok(heard.some(hz => Math.abs(hz - midiHz(55)) < 0.05));
  assert.equal(heard.some(hz => Math.abs(hz - midiHz(57)) < 0.05), false);
});

test('ITEM-12: item use, cooldown ready and a shield block each have their own sound, not the generic UI blip', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const pitches = name => {
    const start = nodes.length;
    sound.cue(name);
    return nodes.slice(start).filter(n => n.kind === 'oscillator').map(n => n.frequency.value).join();
  };
  const generic = pitches('ui'), pickup = pitches('pickup');
  const use = pitches('item-use'), ready = pitches('item-ready'), block = pitches('shield-block');
  assert.ok(use && ready && block);
  assert.equal(new Set([generic, pickup, use, ready, block]).size, 5);
});

test('risk ring envelopes stay below the pickup mix while retaining three audible notes', t => {
  const { sound } = installAudio(t);
  const original = globalThis.AudioContext.prototype.createGain;
  const peaks = [];
  globalThis.AudioContext.prototype.createGain = function() {
    const node = original.call(this), ramp = node.gain.linearRampToValueAtTime;
    node.gain.linearRampToValueAtTime = function(value, time) {
      peaks.push(value);
      return ramp.call(this, value, time);
    };
    return node;
  };
  sound.setEnabled(true);
  const levels = name => {
    peaks.length = 0;
    sound.cue(name);
    return [...peaks];
  };
  const pickup = levels('pickup'), risk = levels('ring-risk');
  assert.equal(risk.length, 3, 'keep the three-note risk warning');
  assert.ok(risk.every(value => value > 0), 'every note remains audible');
  assert.ok(risk.reduce((a, b) => a + b, 0) < pickup.reduce((a, b) => a + b, 0) * 0.85,
    'risk chime is quieter than the pickup before mixing with engine sound');
});

test('every ring type has its own bright chime, and a quick train steps up in pitch then resets after a pause', t => {
  const { nodes, sound } = installAudio(t);
  const made = [];
  globalThis.AudioContext = class extends globalThis.AudioContext { constructor() { super(); made.push(this); } };
  sound.setEnabled(true);
  const pitches = name => {
    const start = nodes.length;
    sound.cue(name);
    return nodes.slice(start).filter(n => n.kind === 'oscillator').map(n => Math.round(n.frequency.value)).join();
  };
  const types = ['charge', 'nitro', 'slipstream', 'risk', 'mystery', 'speed-pad'];
  const heard = types.map(type => { made[0].currentTime += 10; return pitches(`ring-${type}`); });
  assert.ok(heard.every(Boolean), 'each ring type makes sound');
  assert.equal(new Set([...heard, pitches('pickup'), pitches('ui')]).size, types.length + 2, 'distinct from each other, pickup and the UI blip');
  made[0].currentTime += 10;
  const train = Array.from({ length: 6 }, () => { made[0].currentTime += 0.3; return pitches('ring-charge'); });
  assert.equal(new Set(train).size, 6, 'six quick rings climb to six different pitches');
  made[0].currentTime += 10;
  assert.equal(pitches('ring-charge'), train[0], 'a pause resets the climb');
});


test('road supplies have distinct timbres and capacity-sized tails, with bounded voices and mute', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const signatures = [];
  for (const [tier, duration] of [['cell', .22], ['can', .36], ['tank', .54], ['overcharge', .76]]) {
    const start = nodes.length;
    sound.cue(`pickup-${tier}`);
    const voices = nodes.slice(start).filter(n => n.kind === 'oscillator' || n.kind === 'buffer');
    assert.ok(voices.length >= 2, `${tier} has a layered collection sound`);
    assert.ok(Math.abs(Math.max(...voices.map(n => n.stopped)) - duration) < .001, `${tier} tail ends on time`);
    assert.ok(voices.every(n => Number.isFinite(n.stopped)), 'every voice has a stop time');
    signatures.push(voices.map(n => `${n.kind}:${n.type}:${n.frequency.value}`).join());
  }
  assert.equal(new Set(signatures).size, 4, 'each supply is recognizable');
  sound.setEnabled(false);
  const muted = nodes.length;
  sound.cue('pickup-overcharge');
  assert.equal(nodes.length, muted, 'muted supplies allocate no voices');
  sound.setEnabled(true);
  for (let i = 0; i < 40; i++) sound.cue('pickup-overcharge');
  const capped = nodes.length;
  sound.cue('pickup-overcharge');
  assert.equal(nodes.length, capped, 'rapid collections respect the voice cap');
});

test('reward and victory play distinct notes on SFX and mute cancels their tails', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  sound.setMusic(false);
  const cueVoices = start => nodes.slice(start).filter(node => node.kind === 'oscillator' && node.started !== undefined);
  let start = nodes.length;
  sound.cue('reward-credited');
  const reward = cueVoices(start);
  assert.equal(reward.length, 2);
  assert.ok(reward[1].frequency.value > reward[0].frequency.value);
  start = nodes.length;
  sound.cue('victory');
  const victory = cueVoices(start);
  assert.ok(victory.length >= 5);
  assert.ok(Math.max(...victory.map(node => node.stopped)) >= 1.5);
  sound.setEnabled(false);
  assert.ok(victory.every(node => node.stopped === undefined));
  start = nodes.length;
  sound.cue('reward-credited');
  assert.deepEqual(cueVoices(start), []);
});

test('backgrounding cancels pending stingers and suppresses new sounds', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const start = nodes.length;
  sound.cue('victory');
  const scheduled = nodes.slice(start).filter(node => node.kind === 'oscillator');
  assert.ok(scheduled.length >= 5);
  sound.setHidden(true);
  assert.ok(scheduled.every(node => node.stopped === undefined));
  const hidden = nodes.length;
  sound.cue('reward-credited');
  assert.equal(nodes.length, hidden);
});

// --- Music from the first moment (prelude), stale hidden flag, resume retry, diagnostics ---
// A prelude note is any music oscillator: cues are sine tones and none play here; the engine hum starts without a time.
const musicNotes = nodes => nodes.filter(node => node.kind === 'oscillator' && typeof node.started === 'number' && node.type !== 'sine');
const musicBus = nodes => nodes.filter(node => node.kind === 'gain' && node.destination?.kind === 'compressor')[1];

test('equipment unlock keeps the enabled menu soundtrack playing', async t => {
  const { ACQUISITION_SOUNDS } = await import('../src/feedback-sounds.ts');
  const { nodes, sound } = installAudio(t);
  const race = createRace();
  sound.setEnabled(true);
  sound.setMusic(true);
  const bus = musicBus(nodes);
  const homeLevel = bus.gain.value;
  assert.ok(homeLevel > 0);

  sound.update(race);
  assert.equal(bus.gain.value, homeLevel);
  sound.setMusic(true);
  assert.equal(bus.gain.value, homeLevel);
  sound.cue(ACQUISITION_SOUNDS.equipment);
  sound.update(race);
  assert.equal(bus.gain.value, homeLevel);

  sound.setMusic(false);
  sound.update(race);
  assert.equal(bus.gain.value, 0);
});

function trackContexts() {
  const made = [];
  globalThis.AudioContext = class extends globalThis.AudioContext { constructor() { super(); made.push(this); } };
  return made;
}
// The mock Web Audio boundary plus the contexts the engine makes, so a test can drive their clocks.
function installTracked(t) {
  const { nodes } = installAudio(t);
  const made = trackContexts();
  const sound = createSound();
  t.after(() => sound.dispose());
  return { nodes, made, sound };
}

test('switching music on queues 8 s of the intro at once, before any frame or 3D world exists', t => {
  const { nodes, sound } = installAudio(t);
  assert.equal(sound.setMusic(true), true);
  const onsets = musicNotes(nodes).map(node => node.started);
  assert.ok(onsets.length > 0, 'notes are queued without waiting for update()');
  assert.ok(Math.min(...onsets) < 0.1, 'the intro starts right away');
  assert.ok(Math.max(...onsets) >= 7.5, `the intro covers a long loading stall (last onset ${Math.max(...onsets)} s)`);
  assert.ok(musicBus(nodes).gain.value > 0, 'the music bus is audible before the first frame');
  assert.ok(nodes.some(node => node.kind === 'oscillator' && node.frequency.value > 0 && Math.abs(node.frequency.value - midiHz(57)) < 0.05),
    'it is the shared intro (pad MIDI 57)');
});

test('re-primes music after world setup without restarting its queued beat grid or enabling muted audio', t => {
  const { nodes, made, sound } = installTracked(t);
  sound.primeStartupMusic();
  assert.equal(made.length, 0, 'priming cannot unlock audio on its own');
  sound.setMusic(true);
  const existing = musicNotes(nodes);
  const tail = Math.max(...existing.map(note => note.started));
  made[0].currentTime = 4;
  sound.primeStartupMusic();
  const added = musicNotes(nodes).slice(existing.length);
  assert.ok(added.every(note => note.started > tail), 'queued notes are not restarted or overlapped');
  assert.ok(Math.max(...added.map(note => note.started)) >= 19.5, 'startup keeps a bounded 16 s score through a cold software draw');
  assert.equal(made.length, 1);
  made[0].state = 'suspended';
  made[0].currentTime = 5;
  const count = musicNotes(nodes).length;
  sound.primeStartupMusic();
  assert.equal(musicNotes(nodes).length, count, 'priming does not resume a blocked context');
  assert.equal(made[0].state, 'suspended');
  sound.setMusic(false);
  sound.primeStartupMusic();
  assert.equal(musicNotes(nodes).length, count, 'muted music cannot be queued');
});

test('the frame loop continues the queued intro on the same beat grid without overlap or a skipped step', t => {
  const { nodes, made, sound } = installTracked(t);
  const race = createRace();
  const start = nodes.length;
  sound.setMusic(true);
  for (let time = 0; time <= 10; time += 1 / 60) { made[0].currentTime = time; sound.update(race); }
  const notes = musicNotes(nodes.slice(start));
  const sixteenth = 15 / 120;
  const seen = new Set();
  for (const note of notes) {
    const key = `${note.type}@${note.started.toFixed(4)}@${note.frequency.value.toFixed(2)}`;
    assert.equal(seen.has(key), false, `no note is scheduled twice (${key})`);
    seen.add(key);
    const steps = (note.started - notes[0].started) / sixteenth;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `every onset sits on the sixteenth grid (${note.started})`);
  }
  const onsets = [...new Set(notes.map(note => note.started))].sort((a, b) => a - b);
  assert.ok(onsets.at(-1) > 9.8, 'the frame loop keeps the intro going past the prelude');
  for (let i = 1; i < onsets.length; i++) assert.ok(onsets[i] - onsets[i - 1] <= 2 * sixteenth + 1e-6, `no gap at ${onsets[i - 1]} s`);
});

test('switching music off during the queued intro silences it at once and drops every note not yet started', t => {
  const { nodes, made: tracked, sound: fresh } = installTracked(t);
  const start = nodes.length;
  fresh.setMusic(true);
  const queued = musicNotes(nodes.slice(start));
  assert.ok(queued.some(note => note.started > 2), 'notes are queued beyond two seconds');
  tracked[0].currentTime = 2;
  fresh.setMusic(false);
  assert.equal(musicBus(nodes.slice(start)).gain.value, 0, 'the music bus is silent immediately, not on the next frame');
  for (const note of queued.filter(note => note.started > 2)) assert.equal(note.stopped, undefined, `queued note at ${note.started} s is cancelled`);
});

test('starting a race while the intro is queued switches to the course song at once', t => {
  const { nodes, made: tracked, sound: fresh } = installTracked(t);
  const start = nodes.length;
  fresh.setMusic(true);
  const intro = musicNotes(nodes.slice(start));
  assert.ok(intro.some(note => note.started > 3.5), 'the intro was queued past the start');
  tracked[0].currentTime = 3;
  const race = createRace('spiral');
  race.phase = 'racing';
  const before = nodes.length;
  fresh.update(race);
  for (const note of intro.filter(note => note.started > 3.05)) assert.equal(note.stopped, undefined, `stale intro note at ${note.started} s is dropped`);
  const course = nodes.slice(before).filter(node => node.kind === 'oscillator' && Math.abs(node.frequency.value - midiHz(56)) < 0.05);
  assert.ok(course.length && Math.min(...course.map(node => node.started)) < 3.1, 'the Sky Spiral pad starts now, not after the prelude');
});

test('the live score covers a slow frame while native looping is unavailable', t => {
  const { nodes, sound } = installAudio(t);
  sound.setMusic(true);
  const race = createRace('neon');
  race.phase = 'racing';
  const start = nodes.length;
  sound.update(race);
  const lastOnset = Math.max(...musicNotes(nodes.slice(start)).map(note => note.started));
  assert.ok(lastOnset >= 2.4, `the course score runs out at ${lastOnset} s with no new frame`);
});

test('switching music on mid-race does not queue the intro over the race song', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace('spiral');
  race.phase = 'racing';
  sound.setMusic(true);
  sound.update(race);
  sound.setMusic(false);
  sound.update(race);
  const start = nodes.length;
  sound.setMusic(true);
  assert.equal(musicNotes(nodes.slice(start)).length, 0, 'the race song resumes from the frame loop, not an intro prelude');
});

test('opening audio trusts the live page visibility over a stale hidden flag', t => {
  globalThis.document = { hidden: false };
  t.after(() => { delete globalThis.document; });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { sound } = installAudio(t);
  const made = trackContexts();
  sound.setMusic(true);
  assert.equal(sound.running(), true);
  document.hidden = true;
  sound.setHidden(true);
  assert.equal(sound.running(), false);
  document.hidden = false; // the page came back without a visibilitychange event
  for (let tap = 0; tap < 4; tap++) {
    now += 1300;
    const context = made.at(-1);
    if (context.state === 'running') context.currentTime += 1.3;
    sound.setMusic(true);
    sound.setEnabled(true);
  }
  assert.equal(sound.running(), true, 'a tap resumes audio instead of re-suspending it');
  assert.ok(made.length <= 2, `taps do not keep rebuilding contexts (${made.length} made)`);
});

for (const state of ['running', 'interrupted']) {
  test(`a tap restores both race audio channels when the context is stuck as ${state}`, t => {
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const { nodes, made, sound } = installTracked(t);
    const race = createRace('spiral');
    race.phase = 'racing';
    sound.setMusic(true, .5);
    sound.setEnabled(true, .5);
    sound.update(race);
    now += 5000;
    made[0].currentTime = 5;
    sound.update(race);
    assert.equal(sound.running(), true, 'a moving clock remains healthy after a long frame');

    made[0].state = state;
    now += 1000;
    assert.equal(sound.running(), false, 'a visible but stalled context needs recovery');
    const start = nodes.length;
    sound.setMusic(true, .5);
    sound.setEnabled(true, .5);
    sound.update(race);
    sound.cue('pickup');
    const fresh = nodes.slice(start);
    assert.equal(made.length, 2, 'the same tap replaces the interrupted context once');
    assert.ok(musicNotes(fresh).length > 0, 'the current race song schedules on the replacement');
    assert.equal(musicBus(fresh).gain.value, .3125);
    assert.ok(fresh.some(node => node.kind === 'oscillator' && node.frequency.value === 2093), 'new game effects play too');
    assert.equal(fresh.find(node => node.kind === 'gain' && node.destination?.kind === 'compressor').gain.value, .4);
    assert.equal(race.phase, 'racing');
  });
}

test('update retries a stuck resume at most once a second while sound should play and the page is visible', t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { sound } = installAudio(t);
  let resumes = 0;
  globalThis.AudioContext = class extends globalThis.AudioContext {
    state = 'suspended';
    resume() { resumes++; return new Promise(() => {}); }
  };
  const race = createRace();
  sound.setMusic(true);
  const opened = resumes;
  const frames = seconds => { for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; sound.update(race); } };
  frames(3);
  assert.ok(resumes - opened >= 2 && resumes - opened <= 3, `retried once per second (${resumes - opened} in 3 s)`);
  sound.setHidden(true);
  const hidden = resumes;
  frames(3);
  assert.equal(resumes, hidden, 'no retry while hidden');
  sound.setHidden(false);
  sound.setMusic(false);
  sound.setEnabled(false);
  const silent = resumes;
  frames(3);
  assert.equal(resumes, silent, 'no retry while both channels are off');
});

test('a frozen running clock can recover when an overlay goes away without any lifecycle event or new tap', async t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { sound, made } = installTracked(t);
  sound.setMusic(true);
  const ctx = made[0];
  const race = createRace('spiral');
  race.phase = 'racing';
  t.mock.method(ctx, 'resume', () => {
    if (ctx.state === 'suspended') {
      ctx.state = 'running';
      ctx.currentTime += .01;
    }
    return Promise.resolve();
  });
  now = 600;
  sound.update(race);
  await Promise.resolve();
  assert.equal(sound.running(), true, 'suspending and resuming restarts the stalled clock');
  assert.equal(made.length, 1);
});

test('an audio focus interruption waits for the OS to release the session before retrying', t => {
  const session = { type: 'auto', state: 'active' };
  Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
  t.after(() => { delete navigator.audioSession; });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { sound, made } = installTracked(t);
  sound.setMusic(true);
  const ctx = made[0];
  const race = createRace();
  const resume = t.mock.method(ctx, 'resume', () => {
    ctx.state = 'running';
    ctx.currentTime += .01;
    return Promise.resolve();
  });
  session.state = 'interrupted';
  ctx.state = 'interrupted';
  now = 2000;
  sound.setHidden(false); // Some systems send focus before the call or other app gives audio back.
  sound.update(race);
  assert.equal(resume.mock.callCount(), 0);
  session.state = 'inactive';
  sound.update(race);
  assert.equal(resume.mock.callCount(), 1, 'the first visible frame after release retries playback');
  assert.equal(sound.running(), true);
});

for (const cause of ['page hides', 'player mutes', 'context changes', 'context is disposed']) {
  test(`a pending audio recovery does not resume the old output when the ${cause}`, async t => {
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const { sound, made } = installTracked(t);
    sound.setMusic(true);
    const [ctx] = made;
    const race = createRace();
    const resume = t.mock.method(ctx, 'resume');
    const suspended = Promise.withResolvers();
    const suspend = t.mock.method(ctx, 'suspend', () => suspended.promise);
    now = 2000;
    sound.update(race);
    assert.equal(suspend.mock.callCount(), 1, 'the clock recovery has started');
    now = 3300;
    sound.update(race);
    assert.equal(suspend.mock.callCount(), 1, 'only one suspend/resume cycle can be pending');
    if (cause === 'page hides') sound.setHidden(true);
    else if (cause === 'player mutes') sound.setMusic(false);
    else if (cause === 'context is disposed') sound.dispose();
    else { sound.setMusic(true); assert.equal(made.length, 2); }
    suspended.resolve();
    await Promise.resolve();
    assert.equal(resume.mock.callCount(), 0);
  });
}

test('diagnostic builds can read the live audio state', t => {
  const { sound } = installAudio(t);
  sound.setMusic(true);
  assert.deepEqual(sound.diagnostics(), { state: 'running', hidden: false, documentHidden: false, musicOn: true, currentTime: 0 });
});

test('sprint readiness plays two distinct SFX phrases and respects mute', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const pitches = name => {
    const start = nodes.length;
    sound.cue(name);
    return nodes.slice(start).filter(node => node.kind === 'oscillator').map(node => node.frequency.value);
  };
  const nitro = pitches('nitro-ready'), boost = pitches('boost-ready');
  assert.equal(nitro.length, 3);
  assert.equal(boost.length, 3);
  assert.ok(Math.min(...nitro) > Math.max(...boost));
  sound.setEnabled(false);
  assert.deepEqual(pitches('boost-ready'), []);
});

test('store cues play short distinct SFX without joining the music stingers', async t => {
  const { ACQUISITION_SOUNDS, FEEDBACK_SOUNDS, STINGERS } = await import('../src/feedback-sounds.ts');
  const { nodes, sound } = installAudio(t);
  const cues = ['redeem-review', 'redeem-cancelled', ACQUISITION_SOUNDS.equipment, 'action-unavailable'];
  const pitches = name => {
    const start = nodes.length;
    sound.cue(name);
    return nodes.slice(start).filter(node => node.kind === 'oscillator').map(node => node.frequency.value);
  };
  sound.setEnabled(true);
  for (const cue of cues) {
    assert.ok(FEEDBACK_SOUNDS[cue]?.length, cue);
    assert.equal(STINGERS.has(cue), false, cue);
    assert.ok(Math.max(...FEEDBACK_SOUNDS[cue].map(([, , duration, delay]) => duration + delay)) <= .35, cue);
  }
  const phrases = cues.map(pitches);
  assert.ok(phrases.every(phrase => phrase.length > 0));
  assert.equal(new Set(phrases.map(phrase => phrase.join(','))).size, cues.length);
  sound.setEnabled(false);
  for (const cue of cues) assert.deepEqual(pitches(cue), []);
});

test('the equipment reveal plays the original bass sweep and two rising notes', async t => {
  const { ACQUISITION_SOUNDS } = await import('../src/feedback-sounds.ts');
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const start = nodes.length;
  sound.cue(ACQUISITION_SOUNDS.equipment);
  const voices = nodes.slice(start).filter(node => node.kind === 'oscillator');
  assert.deepEqual(voices.map(voice => [voice.type, voice.started, voice.frequency.value]), [
    ['sine', 0, 150],
    ['sine', .07, 699],
    ['sine', .13, 1319],
  ]);
});

test('Freeze and EMP play distinct attack and recovery cues through the race SFX bus', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace(); race.phase = 'racing';
  sound.setEnabled(true, .5);
  sound.update(race);
  const limiter = nodes.find(node => node.kind === 'compressor');
  const master = nodes.find(node => node.kind === 'gain' && node.destination === limiter && node.gain.value > 0);
  const record = change => {
    const start = nodes.length;
    change(); sound.update(race);
    const voices = nodes.slice(start).filter(node => node.kind === 'oscillator' || node.kind === 'buffer');
    for (const voice of voices) {
      let target = voice.destination;
      while (target && target !== master) target = target.destination;
      assert.equal(target, master, 'cues go through the user-controlled effects bus');
      assert.ok(voice.stopped < .6, 'one-shot cue');
      voice.onended();
    }
    return voices;
  };
  const freeze = record(() => { race.player.freezeUntil = 2; });
  assert.ok(freeze.some(node => node.kind === 'buffer') && freeze.some(node => node.type === 'sine'));
  assert.ok(record(() => { race.elapsed = 2; }).length > 0, 'thaw sounds');
  const emp = record(() => { race.player.empUntil = 3.5; });
  assert.ok(emp.some(node => node.type === 'square') && emp.some(node => node.kind === 'buffer'));
  assert.ok(record(() => { race.elapsed = 3.5; }).length > 0, 'EMP recovery sounds');
  sound.setEnabled(false);
  assert.deepEqual(record(() => { race.player.freezeUntil = 5.5; }), []);
  sound.setEnabled(true);
  assert.deepEqual(record(() => {}), [], 'unmuting does not replay the hit');
});

test('the halfway chime is a short rising stinger, so it ducks the mix only briefly', async () => {
  const { FEEDBACK_SOUNDS, STINGERS } = await import('../src/feedback-sounds.ts');
  const notes = FEEDBACK_SOUNDS.halfway;
  assert.ok(STINGERS.has('halfway'));
  assert.equal(notes[0][0], 698);
  assert.deepEqual(notes.map(([from]) => from), [...notes.map(([from]) => from)].sort((a, b) => a - b));
  assert.ok(Math.max(...notes.map(([, , duration, delay]) => duration + delay)) <= .4);
});

test('acquisition motifs are distinct, fit the reveal and use the existing SFX mute', async t => {
  const { ACQUISITION_KIND } = await import('../src/acquisition-reveal.ts');
  const { ACQUISITION_SOUNDS } = await import('../src/feedback-sounds.ts');
  const { nodes, sound } = installAudio(t);
  assert.deepEqual(Object.keys(ACQUISITION_SOUNDS).sort(), Object.values(ACQUISITION_KIND).sort());
  sound.setEnabled(true);
  const heard = cue => {
    const start = nodes.length;
    sound.cue(cue);
    return nodes.slice(start).filter(node => node.kind === 'oscillator' || node.kind === 'buffer');
  };
  const cues = [...Object.values(ACQUISITION_SOUNDS), 'acquisition-select'];
  assert.equal(new Set(cues).size, Object.values(ACQUISITION_KIND).length + 1);
  const signatures = cues.map(cue => {
    const voices = heard(cue);
    assert.ok(voices.length > 0, cue);
    assert.ok(Math.max(...voices.map(node => node.stopped)) <= 1.4, cue);
    // The mock never fires onended automatically. Each cue tests the same clean voice budget.
    voices.forEach(node => node.onended());
    return voices.map(node => node.kind === 'buffer' ? node.buffer.length : node.frequency.value).join(',');
  });
  assert.equal(new Set(signatures).size, cues.length);
  sound.setEnabled(false);
  for (const cue of cues) assert.deepEqual(heard(cue), []);
});

test('opening music stays queued before rendering and hands off once to the original lobby track', t => {
  const { nodes, made, sound } = installTracked(t);
  sound.setOpening(true);
  sound.setMusic(true, 0.7);
  const opening = musicNotes(nodes);
  assert.ok(opening.some(note => note.started < .25 && note.frequency.value === midiHz(62)));
  assert.ok(musicBus(nodes).gain.value < 0.7, 'the waiting mix has room for the lobby theme');

  made[0].currentTime = 6;
  sound.refreshOpeningMusic();
  assert.ok(musicNotes(nodes).at(-1).started > 10, 'the overlay does not need the rendering loop to keep playing');
  const openingNotes = musicNotes(nodes);
  sound.update(createRace());
  assert.equal(musicNotes(nodes).length, openingNotes.length, 'a lobby render under the overlay does not change songs');

  sound.setOpening(false);
  const lobby = musicNotes(nodes).slice(openingNotes.length);
  assert.ok(lobby.some(note => note.started < 6.25 && note.frequency.value === midiHz(57)));
  assert.ok(openingNotes.filter(note => note.started > 6).every(note => note.stopped === undefined));
  assert.equal(made.length, 1, 'opening and lobby share the same audio context');
});

test('a renderer stall after the initial opening queue has drained cannot leave the film score silent', t => {
  const { nodes, made, sound } = installTracked(t);
  const race = createRace();
  sound.setOpening(true);
  sound.setMusic(true, 0.7);
  const clock = made[0];
  const t0 = 10, resumed = 13;
  for (let frame = 0; frame <= t0 * 60; frame++) { clock.currentTime = frame / 60; sound.update(race); }
  clock.currentTime = resumed; // Audio advances while the main thread submits no game frame.
  const notes = musicNotes(nodes);
  const onsets = [...new Set(notes.map(note => note.started))].sort((a, b) => a - b);
  const carried = onsets.filter(at => at >= t0 && at < resumed);
  assert.ok(carried.length >= 8, `score continues throughout the stalled render, got ${carried.length} distinct note times`);
  const interval = 15 / 112;
  const marks = [t0, ...carried, resumed];
  for (let i = 1; i < marks.length; i++) {
    assert.ok(marks[i] - marks[i - 1] <= 4 * interval + 1e-6, `no abnormal gap from ${marks[i - 1]} to ${marks[i]}`);
  }
  const last = onsets.at(-1);
  assert.ok(last > resumed && last < t0 + 5, 'audio protects the transition without queueing the entire film');
  assert.ok(onsets.every(at => Math.abs((at - onsets[0]) / interval - Math.round((at - onsets[0]) / interval)) < 1e-6));
  sound.update(race);
  const continued = musicNotes(nodes);
  assert.ok(continued.length > notes.length);
  // Separate authored layers may intentionally share a pitch and onset. Refilling may never
  // add onsets inside the already queued portion of the score.
  assert.ok(continued.slice(notes.length).every(note => note.started > last));
  sound.update(race);
  assert.equal(musicNotes(nodes).length, continued.length, 'a second render at the same audio time queues nothing twice');

  // Playback completion and Skip both release the same opening score.
  sound.setOpening(false);
  const lobby = musicNotes(nodes).slice(continued.length);
  assert.ok(continued.filter(n => n.started > resumed).every(n => n.stopped === undefined));
  assert.ok(lobby.some(note => note.started < resumed + .25 && note.frequency.value === midiHz(57)));
  clock.currentTime = resumed + .1;
  sound.setMusic(false);
  assert.equal(musicBus(nodes).gain.value, 0);
  assert.ok(lobby.filter(n => n.started > clock.currentTime).every(n => n.stopped === undefined));
});

test('muted startup never creates an audio context or queues the opening track', t => {
  const { made, sound } = installTracked(t);
  sound.setOpening(true);
  sound.setMusic(false);
  sound.refreshOpeningMusic();
  sound.setOpening(false);
  assert.equal(made.length, 0);
});

test('premiere cues play stereo layers that follow the shots with bounded peaks', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const starts = nodes.length;
  const order = [['acquisition-car', 0], ['acquisition-car-signature', .2], ['acquisition-car-thrusters', 1.18],
    ['acquisition-car-profile', 2.35], ['acquisition-car-hero', 3.78]];
  order.forEach(([name, at]) => sound.cue(name, at));
  const layers = nodes.slice(starts).filter(node => node.kind === 'buffer');
  assert.equal(layers.length, order.length);
  layers.forEach(({ buffer, started }, index) => {
    assert.equal(started, order[index][1]);
    assert.equal(buffer.numberOfChannels, 2);
    assert.ok(buffer.length / buffer.sampleRate >= .9);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    assert.ok(left.some((sample, i) => Math.abs(sample - right[i]) > .015));
    assert.ok(left.every((sample, i) => Math.abs(sample) <= .6 && Math.abs(right[i]) <= .6));
    assert.ok(left.some(sample => Math.abs(sample) > .09));
    assert.ok(Math.abs(left.at(-1)) < .001);
  });
  sound.setEnabled(false);
  const muted = nodes.length;
  sound.cue('acquisition-car-hero');
  assert.equal(nodes.length, muted);
});

test('equipment plays a distinct activation layer for each Garage category', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  for (const category of ['thruster', 'airflow', 'nitro-trail', 'launch-flare', 'drift-trail']) {
    sound.cue('acquisition-stop');
    sound.cue('acquisition-equipment-' + category);
  }
  const activations = nodes.filter(node => node.kind === 'buffer' && node.started === 0 && node.buffer.numberOfChannels === 2);
  assert.equal(activations.length, 5);
  const footprints = activations.map(({ buffer }) => Array.from(buffer.getChannelData(0).filter((_, i) => i % 1200 === 0)));
  assert.equal(new Set(footprints.map(series => series.join(','))).size, 5);
});

test('stopping the reveal fades its stereo score and leaves unrelated feedback audible', t => {
  const { nodes, sound } = installAudio(t);
  sound.setEnabled(true);
  const start = nodes.length;
  sound.cue('acquisition-car-hero');
  const camera = nodes.slice(start).find(node => node.kind === 'buffer');
  assert.ok(camera);
  const beforeEquip = nodes.length;
  sound.cue('equip-confirmed');
  const equip = nodes.slice(beforeEquip).filter(node => node.kind === 'oscillator');
  assert.ok(equip.length);
  sound.cue('acquisition-stop');
  assert.ok(camera.stopped > 0 && camera.stopped < .08);
  assert.ok(equip.every(node => Number.isFinite(node.stopped)));
});

test('Tokyo plays the four phrases in order and returns to the opening after 32 bars', t => {
  const { nodes, sound } = installAudio(t);
  let clock;
  globalThis.AudioContext = class extends globalThis.AudioContext {
    constructor() { super(); clock = this; }
  };
  const race = createRace('tokyo');
  race.phase = 'racing';
  race.player.speed = 40;
  sound.setMusic(true);
  sound.update(race);
  for (let frame = 1; frame <= 1170; frame++) {
    clock.currentTime = frame * .05;
    sound.update(race);
  }
  for (const [bar, midi, type] of [[0, 75, 'square'], [8, 85, 'square'], [16, 89, 'triangle'],
    [24, 84, 'square'], [32, 75, 'square']]) {
    const at = .03 + bar * 16 * 15 / 132;
    assert.ok(nodes.some(node => node.kind === 'oscillator' && node.type === type &&
      node.stopped !== undefined && Math.abs(node.started - at) < .001 &&
      Math.abs(node.frequency.value - midiHz(midi)) < .05 &&
      node.destination?.destination?.type === 'lowpass'), `Tokyo phrase at bar ${bar}`);
  }
});

test('train impact plays layered metal/body/scrape, then physical contact and the shared reset', t => {
  const { sound, race, nodes } = audioScene(t);
  let index = nodes.length;
  const read = () => {
    sound.update(race);
    const added = nodes.slice(index); index = nodes.length;
    return added.filter(node => node.kind === 'buffer' && !node.loop).length;
  };
  startRoadRecovery(race.player, { distance: 20 }, 30, race.elapsed, .3, 'reset', false, { forward: 15, lateral: 12, lift: 4 });
  race.player.impact = { time: race.elapsed, intensity: .8, kind: 'barrier' };
  assert.equal(read(), 3, 'three noise layers, not a generic barrier impulse');
  assert.equal(read(), 0);
  race.player.recovery.elapsed = .85;
  assert.equal(read(), 1, 'secondary contact');
  assert.equal(read(), 0);
  race.player.recovery.reseated = true;
  assert.equal(read(), 1, 'return');
  race.player.recovery = undefined;
  assert.equal(read(), 1, 'touchdown');
});

test('train crash layers scale with impact strength and honor the shared voice budget', async () => {
  const { playTrainCrash } = await import('../src/feedback-sounds.ts');
  const capture = (strength, voices = 0) => {
    const layers = [];
    playTrainCrash(strength, voices, 7, (...args) => layers.push(args), (...args) => layers.push(args));
    return layers;
  };
  const light = capture(.4), heavy = capture(.8);
  assert.equal(light.length, 4);
  assert.equal(heavy.length, 4);
  // Burst volume is argument 4; tone volume is argument 5.
  for (let i = 0; i < light.length; i++) {
    const volume = i === 3 ? 4 : 3;
    assert.ok(light[i][volume] > 0);
    assert.equal(heavy[i][volume], light[i][volume] * 2);
  }
  assert.equal(heavy[2][4], 7.065, 'scrape follows the first impact');
  assert.deepEqual(capture(1, 21), [], 'never partially schedule a crash when over budget');
  assert.deepEqual(capture(2), capture(1), 'clamped to prevent overload');
});

test('opening vehicle voices borrow the live mixer, then Skip stops only the film sound', t => {
  const { nodes, made, sound } = installTracked(t);
  const race = createRace();
  sound.setEnabled(true);
  sound.update(race);
  const oscillator = nodes.find(node => node.kind === 'oscillator' && node.type === 'sawtooth');
  const motor = oscillator.destination.destination.gain;
  const themedLift = nodes.find(node => node.kind === 'filter' && node.frequency.value === 950);
  assert.equal(motor.value, 0);
  sound.cue('ui');
  const unrelated = nodes.find(node => node.kind === 'oscillator' && node.stopped > 0);
  const normalEnd = unrelated.stopped;
  sound.setOpening(true);
  const before = nodes.length;
  const flight = { shot: '09-rocket-flight', car: { speed: 66, altitude: 4, thrusting: true } };
  made[0].currentTime = .1;
  sound.presentOpening(flight);
  sound.update(race);
  assert.equal(oscillator.frequency.value, 35 + 66 * 1.5);
  assert.ok(motor.value > 0);
  assert.equal(themedLift.destination.gain.value, .055);
  const filmVoices = nodes.slice(before).filter(node => node.stopped > 0);
  assert.ok(filmVoices.length > 0);
  sound.setOpening(false);
  assert.equal(motor.value, 0);
  assert.equal(themedLift.destination.gain.value, 0);
  assert.equal(unrelated.stopped, normalEnd);
  assert.ok(filmVoices.every(node => node.stopped === undefined));
  const count = nodes.length;
  sound.presentOpening(flight);
  sound.update(race);
  assert.equal(nodes.length, count, 'a frame published after Skip cannot restart the effect');
});

test('the grid call renders in idle steps before the countdown, never while racing or with effects off', t => {
  const { sound } = installAudio(t);
  const race = createRace();
  resetRaceStartRender();
  t.after(resetRaceStartRender);
  race.phase = 'ready';
  for (let i = 0; i < 80; i++) sound.update(race);
  assert.equal(raceStartReady(), false, 'nothing is rendered while effects are off');
  sound.setEnabled(true);
  race.phase = 'racing';
  for (let i = 0; i < 80; i++) sound.update(race);
  assert.equal(raceStartReady(), false, 'racing frames never pay for it');
  race.phase = 'ready';
  let frames = 0;
  while (!raceStartReady() && frames < 80) { sound.update(race); frames++; }
  assert.ok(raceStartReady() && frames > 20, `spread over ${frames} ready frames`);
});

test('race grid plays one pre-rendered stadium voice per call on the existing effects bus, with the music under it', t => {
  const { nodes, sound } = installAudio(t);
  const race = createRace();
  race.phase = 'countdown';
  sound.setEnabled(true, .5);
  sound.setMusic(true);
  const limiter = nodes.find(node => node.kind === 'compressor');
  const master = nodes.find(node => node.kind === 'gain' && node.destination === limiter && node.gain.value > 0);
  assert.ok(master.gain.value > 0 && master.gain.value < 1.6, 'the half-level user setting controls the whole call');
  const music = nodes.find(node => node.kind === 'gain' && node.destination === limiter && node !== master);
  const lengths = [];
  for (const seconds of [2.8, 1.8, .8, 0]) {
    race.countdown = seconds;
    if (!seconds) race.phase = 'racing';
    const offset = nodes.length;
    sound.update(race);
    const onEffects = node => node.destination === master || node.destination?.destination === master;
    const voices = nodes.slice(offset).filter(node => (node.kind === 'oscillator' || node.kind === 'buffer') && onEffects(node));
    assert.equal(voices.length, 1, 'one effects voice per call: every layer is in its buffer');
    const [voice] = voices;
    assert.equal(voice.kind, 'buffer');
    assert.equal(voice.destination, master, 'mute, volume and pause act on the call like any other effect');
    assert.equal(voice.buffer.numberOfChannels, 2);
    const left = voice.buffer.getChannelData(0), right = voice.buffer.getChannelData(1);
    assert.ok(left.every((sample, i) => Math.abs(sample) <= .24 && Math.abs(right[i]) <= .24),
      'peaks keep 8 dB headroom under the bus limiter at max SFX');
    assert.ok(left.some((sample, i) => Math.abs(sample - right[i]) > .005), 'the grid is stereo, not a centred beep');
    assert.equal(voice.stopped - voice.started, voice.buffer.length / voice.buffer.sampleRate);
    if (seconds) assert.ok(Math.abs(music.gain.value - 2.5 * .65 * .55) < 1e-9, 'the music dips under the call');
    lengths.push(voice.buffer.length);
    voice.onended();
    const settled = nodes.length;
    sound.update(race);
    assert.equal(nodes.length, settled, 'no audio nodes allocated between events');
  }
  assert.ok(lengths[3] <= lengths[0], 'GO ends with its ring-out: no sustained tail past a count');
  sound.setEnabled(false);
  race.phase = 'countdown'; race.countdown = 2.5;
  const muted = nodes.length;
  sound.cue('grid-3');
  assert.equal(nodes.length, muted, 'nothing plays with effects off');
});
