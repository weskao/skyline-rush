import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound } from '../src/audio.js';
import { createRace } from '../src/game.js';
import { TOKYO_TRAIN, tokyoRailLateral } from '../src/tokyo-layout.ts';
import { TOKYO_TRAIN_PASS, tokyoTrainState } from '../src/tokyo-train-motion.ts';
import { TRAIN_AUDIO_RANGE, tokyoTrainLoudness } from '../src/tokyo-train-audio.ts';

// The deck train is heard by its real 3D distance to the car: silent beyond 260 m, full at 8 m or less.
const SEED = 7, CAR = 5090; // the deck's middle (4880 to 5300), so equal gaps before and after lie on the same straight line
const raceAt = (elapsed, player = {}, over = {}) => ({ trackId: 'tokyo', endless: false, layoutSeed: SEED, elapsed, phase: 'racing',
  player: { distance: CAR, x: TOKYO_TRAIN.lateral, altitude: TOKYO_TRAIN.height, ...player }, ...over });
// First pass of the seed, and the instant its head reaches the parked car's distance.
let start = 0;
while (!tokyoTrainState(SEED, start)) start += 0.5;
const pass = tokyoTrainState(SEED, start), dir = Math.sign(pass.speed), speed = Math.abs(pass.speed);
const meet = start + (dir > 0 ? CAR - pass.head : pass.head - CAR) / speed; // head level with the car
const length = Math.abs(pass.head - pass.tail);
const loud = (elapsed, player, over) => tokyoTrainLoudness(raceAt(elapsed, player, over));

test('silent while no train is on the line', () => {
  assert.equal(tokyoTrainState(SEED, start - 1), null);
  assert.equal(loud(start - 1), 0);
});

test('rises monotonically as the train nears a parked car, falls after it passes', () => {
  const gains = [];
  for (let t = start; t < start + TOKYO_TRAIN_PASS; t += 0.25) gains.push(loud(t));
  const top = gains.indexOf(Math.max(...gains));
  assert.equal(Math.max(...gains), 1, 'full at the pass');
  assert.equal(gains[0], 0, 'silent while the train is still far away');
  for (let i = 1; i <= top; i++) assert.ok(gains[i] >= gains[i - 1], `rising at ${i}`);
  for (let i = top + 1; i < gains.length; i++) assert.ok(gains[i] <= gains[i - 1], `falling at ${i}`);
  assert.ok(gains.some(g => g > 0 && g < 1), 'a smooth ramp, not a switch');
});

test('equal distance approaching and leaving is equally loud, and 260 m is the edge', () => {
  for (const gap of [20, 60, 150, 200]) {
    const before = loud(meet - gap / speed), after = loud(meet + (length + gap) / speed);
    assert.ok(Math.abs(before - after) < 1e-9, `${gap} m: ${before} vs ${after}`);
    assert.ok(before > 0 && before < 1, `${gap} m is on the ramp`);
  }
  assert.equal(loud(meet - (TRAIN_AUDIO_RANGE + 2) / speed), 0);
  assert.ok(loud(meet - (TRAIN_AUDIO_RANGE - 10) / speed) > 0, 'just inside the range is faint, not silent');
  assert.equal(loud(meet - 5 / speed), 1, 'full inside 8 m of the body (the car sits 1.8 m below the roofline point)');
});

test('the level keeps falling audibly with distance on the near side too, not only far away', () => {
  // Body distance d from the car at the deck-train's middle (side offset only; the car sits at the roofline height).
  const mid = meet + length / 2 / speed;
  const at = d => loud(mid, { x: tokyoRailLateral(CAR) + d, altitude: TOKYO_TRAIN.height + 1.8 });
  const db = (a, b) => 20 * Math.log10(at(a) / at(b));
  assert.ok(db(8, 40) >= 2, `8 m vs 40 m: ${db(8, 40).toFixed(1)} dB`);
  assert.ok(db(8, 100) >= 6, `8 m vs 100 m: ${db(8, 100).toFixed(1)} dB`);
  assert.ok(db(40, 100) >= 3, `40 m vs 100 m: ${db(40, 100).toFixed(1)} dB`);
  assert.ok(db(100, 200) >= 6, `100 m vs 200 m: ${db(100, 200).toFixed(1)} dB`);
});

test('the car lateral and altitude matter: beside the deck beats the road beneath at the same road distance', () => {
  const mid = meet + length / 2 / speed; // the car is level with the body's middle
  const beside = TOKYO_TRAIN.lateral + 12; // 12 m off the line: on the deck beside the train, or on the road beneath it
  const deck = loud(mid, { x: beside, altitude: TOKYO_TRAIN.height }), road = loud(mid, { x: beside, altitude: 0 });
  assert.ok(deck > road, `deck ${deck} > road ${road}`);
  assert.ok(road > 0);
  const near = loud(mid, { x: TOKYO_TRAIN.lateral }), far = loud(mid, { x: tokyoRailLateral(CAR) + 60 });
  assert.ok(near > far, `${near} > ${far}`);
});

test('silent off Tokyo, in Endless, paused and finished', () => {
  assert.equal(loud(meet), 1);
  assert.equal(loud(meet, {}, { trackId: 'coast' }), 0);
  assert.equal(loud(meet, {}, { endless: true }), 0);
  for (const phase of ['paused', 'finished', 'ready']) assert.equal(loud(meet, {}, { phase }), 0, phase); // countdown: tokyo-train-voice.test.js
});

test('the audio graph follows it: the loop gain tracks the function and goes quiet when paused', t => {
  const nodes = [];
  const param = () => ({ value: 0, setValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const node = kind => {
    const n = { kind, frequency: param(), gain: param(), Q: param(), threshold: param(), ratio: param(), pan: param(), playbackRate: param(),
      connect(d) { this.destination = d; return d; }, disconnect() {}, start() {}, stop() {} };
    nodes.push(n); return n;
  };
  let ctx;
  globalThis.AudioContext = class {
    constructor() { ctx = this; }
    currentTime = 0; sampleRate = 100; state = 'running'; destination = {};
    createOscillator() { return node('oscillator'); } createGain() { return node('gain'); }
    createBiquadFilter() { return node('filter'); } createDynamicsCompressor() { return node('compressor'); }
    createBufferSource() { return node('buffer'); } createStereoPanner() { return node('panner'); }
    createBuffer(c, length) { const ch = new Float32Array(length); return { getChannelData: () => ch }; }
    resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); }
  };
  t.after(() => { delete globalThis.AudioContext; });
  if (!performance.now.mock) t.mock.method(performance, 'now', () => 0);
  const sound = createSound(); t.after(() => sound.dispose());
  assert.equal(sound.setEnabled(true), true);
  const race = createRace('tokyo'); race.phase = 'racing';
  race.player.distance = CAR; race.player.x = TOKYO_TRAIN.lateral; race.player.altitude = TOKYO_TRAIN.height;
  race.layoutSeed = SEED;
  sound.update(race);
  const train = nodes.find(n => n.kind === 'filter' && n.frequency.value === 320)?.destination;
  assert.ok(train, 'one looping rumble voice is built in open()');
  assert.equal(train.gain.value, 0);
  const rail = nodes.find(n => n.kind === 'filter' && n.frequency.value === 500);
  const railSource = nodes.find(n => n.kind === 'buffer' && n.destination === rail);
  const panner = nodes.find(n => n.kind === 'panner');
  assert.ok(railSource?.loop && panner, 'wheel/rail voice and stereo bus');
  const levels = [];
  for (const gap of [200, 100, 40, 5]) { race.elapsed = meet - gap / speed; ctx.currentTime += 0.1; sound.update(race); levels.push(train.gain.value); }
  assert.ok(levels[0] > 0 && levels.every((v, i) => i === 0 || v > levels[i - 1]), `rising ${levels}`);
  assert.ok(rail.destination.gain.value > 0 && rail.frequency.value > 500);
  assert.ok(railSource.playbackRate.value > 0);
  race.player.x -= 15; ctx.currentTime += .1; sound.update(race);
  assert.ok(panner.pan.value > 0);
  race.player.x += 30; ctx.currentTime += .1; sound.update(race);
  assert.ok(panner.pan.value < 0);
  race.phase = 'paused'; ctx.currentTime += 0.1; sound.update(race);
  assert.equal(train.gain.value, 0);
  assert.equal(rail.destination.gain.value, 0);
  race.phase = 'racing'; race.elapsed = start - 1; ctx.currentTime += 0.1; sound.update(race);
  assert.equal(train.gain.value, 0, 'empty line');
});

test('train pass spatial mix follows relative motion, position and distance', async () => {
  const { tokyoTrainAudioState } = await import('../src/tokyo-train-audio.ts');
  const before = tokyoTrainAudioState(raceAt(meet - 60 / speed), {});
  const after = tokyoTrainAudioState(raceAt(meet + (length + 60) / speed), {});
  assert.ok(before.rate > 1 && after.rate < 1, 'Doppler rises on approach and falls on departure');
  assert.equal(before.gain, after.gain);
  const mid = meet + length / 2 / speed;
  const near = tokyoTrainAudioState(raceAt(mid, { x: tokyoRailLateral(CAR) - 10 }), {});
  const other = tokyoTrainAudioState(raceAt(mid, { x: tokyoRailLateral(CAR) + 10 }), {});
  const far = tokyoTrainAudioState(raceAt(mid, { x: tokyoRailLateral(CAR) - 180 }), {});
  assert.ok(near.pan > 0 && other.pan < 0);
  assert.ok(near.cutoff > far.cutoff && near.gain > far.gain);
  assert.ok(near.speed > 0);
  assert.equal(tokyoTrainAudioState(raceAt(mid, {}, { phase: 'paused' }), {}).gain, 0);
});

test('cross-road trains use lateral velocity and mirror approach and departure panning', async () => {
  const { tokyoRailBridges, tokyoLineTrainCentre, tokyoLineTrainDrift } = await import('../src/tokyo-rail-bridge.ts');
  const { createTrainAudioState, tokyoTrainAudioState } = await import('../src/tokyo-train-audio.ts');
  const rows = tokyoRailBridges();
  const row = rows.find((r, i) => r.at > 1400 && r.at < 4000 &&
    rows[i - 1].at < r.at - 30 && rows[i + 1].at > r.at + 30);
  assert.ok(row, 'a rail crossing isolated from the main deck and its neighbours');
  let time = 0, centre;
  while (time < 60) {
    centre = tokyoLineTrainCentre(row, SEED, time);
    if (Number.isFinite(centre) && centre - row.half > row.lo && centre + row.half < row.hi) break;
    time += .1;
  }
  assert.ok(time < 60, 'find a scheduled passing train fully on the line');
  const direction = Math.sign(tokyoLineTrainDrift(row, SEED));
  const mix = side => tokyoTrainAudioState(raceAt(time, {
    distance: row.at, x: centre + side * (row.half + 10), altitude: row.height + row.tall / 2, speed: 0,
  }), createTrainAudioState());
  const approach = mix(direction), departure = mix(-direction);
  assert.ok(approach.gain > .9);
  assert.ok(Math.abs(approach.gain - departure.gain) < 1e-9);
  assert.equal(Math.sign(approach.pan), -direction);
  assert.equal(Math.sign(departure.pan), direction);
  assert.ok(approach.rate > 1 && departure.rate < 1);
});
