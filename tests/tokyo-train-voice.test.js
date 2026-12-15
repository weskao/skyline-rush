import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createParamMixer } from '../src/audio-engine-mix.ts';
import { TOKYO_SERVICE_SPEED, TOKYO_TRAIN, tokyoRailLateral } from '../src/tokyo-layout.ts';
import { tokyoTrainState } from '../src/tokyo-train-motion.ts';
import { createTrainAudioState, tokyoTrainAudioState } from '../src/tokyo-train-audio.ts';
import { RAIL_LOOP_SECONDS, createRailBuffer, createTrainVoice, railJointAxles, writeTrainVoice } from '../src/tokyo-train-voice.ts';

// The clatter of a Japanese commuter EMU follows the bogies.
const SEED = 7, CAR = 5090;
let start = 0;
while (!tokyoTrainState(SEED, start)) start += 0.5;
const pass = tokyoTrainState(SEED, start), speed = Math.abs(pass.speed), dir = Math.sign(pass.speed);
const meet = start + (dir > 0 ? CAR - pass.head : pass.head - CAR) / speed;
const length = Math.abs(pass.head - pass.tail), mid = meet + length / 2 / speed;
const raceAt = (elapsed, player = {}, over = {}) => ({ trackId: 'tokyo', endless: false, layoutSeed: SEED, elapsed, phase: 'racing',
  player: { distance: CAR, x: TOKYO_TRAIN.lateral, altitude: TOKYO_TRAIN.height, speed: 0, ...player }, ...over });
const heard = (...args) => tokyoTrainAudioState(raceAt(...args), createTrainAudioState());

test('each car has two bogies of two axles: pairs 2.1 m apart, the car junction pair closer than the bogie centres', () => {
  const [a, b, c, d] = railJointAxles(TOKYO_TRAIN.spacing);
  assert.ok(Math.abs(b - a - 2.1) < 1e-9 && Math.abs(d - c - 2.1) < 1e-9);
  const junction = TOKYO_TRAIN.spacing + a - d, bogies = c - b;
  assert.ok(junction > 2.1 && junction < bogies, `ガタンゴトン: junction ${junction} m, bogies ${bogies} m`);
});

test('the rail loop clatters at every axle and is quiet between bogies', () => {
  const rate = 8000, channel = new Float32Array(Math.round(rate * RAIL_LOOP_SECONDS));
  const buffer = createRailBuffer({ sampleRate: rate, createBuffer: (_c, n) => (assert.equal(n, channel.length), { getChannelData: () => channel }) });
  assert.ok(buffer);
  const rms = (from, ms) => { let p = 0; const n = Math.round(ms / 1000 * rate), i0 = Math.round(from * rate);
    for (let i = 0; i < n; i++) p += channel[(i0 + i) % channel.length] ** 2; return Math.sqrt(p / n); };
  const axles = railJointAxles(TOKYO_TRAIN.spacing), times = [0, 1].flatMap(car => axles.map(x => (car * TOKYO_TRAIN.spacing + x) / TOKYO_SERVICE_SPEED));
  const quiet = rms((axles[1] + axles[2]) / 2 / TOKYO_SERVICE_SPEED, 15);
  for (const t of times) assert.ok(rms(t, 10) > 2.5 * quiet, `hit at ${t.toFixed(3)} s: ${rms(t, 10)} vs ${quiet}`);
  assert.ok(channel.every(v => v >= -1 && v <= 1));
});

test('the body is heard as a line source: two halves either side of the nearest point, overhead and ahead in 3D', () => {
  const off = 10, beside = heard(mid, { x: tokyoRailLateral(CAR) + off, altitude: TOKYO_TRAIN.height + 1.8 });
  assert.ok(beside.ax < 0 && beside.bx < 0, 'train on the left of a car right of the line');
  assert.ok(Math.abs(beside.az + beside.bz) < 1e-6 && Math.abs(Math.abs(beside.az) - off) < 1e-6, `${beside.az} ${beside.bz}`);
  const under = heard(mid, { x: tokyoRailLateral(CAR), altitude: 0 });
  assert.ok(under.ay > 5 && under.by > 5, 'the viaduct train is above a car on the road');
  // 60 m before the head reaches the car: ahead (-z) if the train runs toward the start, behind (+z) otherwise.
  const coming = heard(meet - 60 / speed);
  assert.ok(Math.sign(coming.az) === dir && Math.sign(coming.bz) === dir, `${coming.az} ${coming.bz} dir ${dir}`);
  assert.ok(Math.abs(Math.min(Math.abs(coming.az), Math.abs(coming.bz)) - 60) < 1e-6, 'one half is the head itself');
});

test('the countdown plays the scene train at its drawn time; Free Drive skips the offset', () => {
  const count = 2.5, at = mid + count;
  const counting = heard(at - count, {}, { phase: 'countdown', countdown: count, elapsed: at - count });
  const racing = heard(at - count * 2);
  assert.ok(counting.gain > 0, 'audible during 3-2-1');
  assert.equal(counting.gain, racing.gain); assert.equal(counting.az, racing.az);
  const free = heard(mid, {}, { phase: 'countdown', countdown: count, mode: 'free' });
  assert.equal(free.gain, heard(mid).gain);
  for (const phase of ['ready', 'paused', 'finished']) assert.equal(heard(mid, {}, { phase }).gain, 0, phase);
});

const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
const voiceNodes = (panners) => ({
  rumble: { gain: param() }, rail: { gain: param() }, filter: { frequency: param() }, source: { playbackRate: param() },
  panners, pan: { pan: param() },
});

test('HRTF halves follow the body; the rail loop carries Doppler and shorter cars clatter faster', () => {
  const hrtf = [{ positionX: param(), positionY: param(), positionZ: param() }, { positionX: param(), positionY: param(), positionZ: param() }];
  const n = voiceNodes(hrtf), s = heard(meet - 60 / speed);
  writeTrainVoice(createParamMixer(), n, s, 0);
  assert.equal(hrtf[0].positionZ.value, s.az); assert.equal(hrtf[1].positionY.value, s.by);
  assert.ok(n.rail.gain.value > 0 && n.rumble.gain.value > 0);
  const deckRate = n.source.playbackRate.value;
  assert.ok(deckRate > 1, 'approach raises the rail loop pitch');
  const short = voiceNodes(hrtf);
  writeTrainVoice(createParamMixer(), short, { ...s, pitch: TOKYO_TRAIN.spacing / 2 }, 0);
  assert.ok(Math.abs(short.source.playbackRate.value - 2 * deckRate) < 1e-9);
  const legacy = [{ setPosition(x, y, z) { this.at = [x, y, z]; } }, { setPosition() {} }];
  writeTrainVoice(createParamMixer(), voiceNodes(legacy), s, 0);
  assert.deepEqual(legacy[0].at, [s.ax, s.ay, s.az]);
  writeTrainVoice(createParamMixer(), n, createTrainAudioState(), 1);
  assert.equal(n.rumble.gain.value, 0);
  assert.equal(n.rail.gain.value, 0);
});

test('the train graph starts both rolling layers without horn-like oscillators in any spatial mode', () => {
  for (const kind of ['panner', 'stereo', 'mono']) {
    const made = [], node = kind => { const n = { kind, connect(d) { (this.to ??= []).push(d); return d; }, start() { this.started = true; },
      gain: { value: 0 }, frequency: { value: 0 }, Q: { value: 0 }, pan: { value: 0 } }; made.push(n); return n; };
    const context = { sampleRate: 100, createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createBufferSource: () => node('source'),
      createOscillator: () => node('osc'), createBuffer: (_c, len) => ({ getChannelData: () => new Float32Array(len) }),
      ...(kind === 'panner' && { createPanner: () => node('panner') }), ...(kind !== 'mono' && { createStereoPanner: () => node('stereo') }) };
    const out = {}, voice = createTrainVoice(context, {}, out);
    if (kind === 'panner') { assert.equal(voice.panners.length, 2); assert.ok(voice.panners.every(p => p.panningModel === 'HRTF' && p.rolloffFactor === 0 && p.to[0] === out)); }
    else assert.equal(voice.panners, undefined);
    assert.equal(!!voice.pan, kind === 'stereo');
    assert.equal(made.filter(n => n.kind === 'osc').length, 0, 'no sustained horn-like tone');
    assert.equal(made.filter(n => n.kind === 'source' && n.started).length, 2, 'rumble and rail loops keep playing');
  }
});
