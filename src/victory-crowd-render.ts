// The victory cheer heard from the driver's seat as a race win crosses the line: a grandstand erupting.
// Three distances are mixed separately and then placed in one stadium: thousands of distant fans (a dense,
// dark, reverberant wash), the nearer stands (individual shouts and claps panned across the width) and a few
// fans right by the fence (dry, close "woo!", "yeah!" and whistles). All material comes from
// crowd-voice-synth.ts. Rendering is a generator so the game can spread the work over idle slices.
import {
  CROWD_SAMPLE_RATE as RATE, createRandom, mixWhistle, randomSpeaker, renderClap, renderShout,
  type ShoutWord, type Whistle,
} from './crowd-voice-synth.ts';

function freezeDeep<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(value).forEach(freezeDeep);
  return Object.freeze(value);
}

/** Every tuning knob of the cheer. Times in s from the line, gains are linear bus levels before mastering. */
export const VICTORY_CROWD = freezeDeep({
  seed: 20261220,
  seconds: 8.4, // the eruption, its tail and the stadium's reverb
  // The crowd's excitement over time: already loud on the approach, erupts at the line, a second swell, then settles.
  excitement: [[0, .32], [.08, .4], [.6, 1], [1.5, .84], [2.25, .97], [3.1, .62], [4.4, .3], [5.8, .1], [6.8, 0]],
  words: [['yeah', .3], ['woo', .25], ['ahh', .2], ['woohoo', .12], ['hey', .13]],
  wordSeconds: { yeah: [.45, .85], woo: [.5, 1], ahh: [1.1, 2.1], woohoo: [.8, 1.2], hey: [.25, .42] },
  bank: 40, // distinct synthesized shouts; the crowd re-pitches and re-places them
  voices: { far: 96, mid: 40 }, // voice instances per distance
  near: [[.1, 'woo'], [.34, 'yeah'], [.78, 'woohoo'], [1.45, 'yeah'], [2.15, 'woo'], [3.05, 'hey'], [4.1, 'woohoo']],
  clappers: { far: 130, mid: 44, near: 10 },
  clapRate: [3.6, 5.6], // claps per second per person
  whistles: 8,
  gain: { far: [.12, .22], mid: [.3, .55], near: [.7, .95], bed: .07, clap: { far: [.11, .2], mid: [.34, .58], near: [.6, .9] } },
  lowpass: { far: 5200, mid: 9500 }, // distance takes the top off
  reverb: { seconds: 1.9, preDelay: .024, send: { far: 1, mid: .55, near: .2 }, wet: .5,
    // Slap-back from the grandstand across the track (s, gain): what makes it sound outdoors in a stadium.
    echoes: [[.088, .3], [.126, .22], [.181, .15]] },
  mix: { far: .42, mid: .8, near: 1 },
  presence: { frequency: 3600, gain: 4, q: .55 }, // dB: the bite of shouts and claps that a live crowd has
  highpass: 140, // phone speakers cannot play below this, and the result rules want energy above 200 Hz
  targetRms: .25, // loudest 400 ms after mastering; the engine sets the playback level from this
} as const);

type Range = readonly [number, number];
const between = ([low, high]: Range, random: () => number) => low + (high - low) * random();
export function excitementAt(t: number): number {
  const points = VICTORY_CROWD.excitement;
  if (t <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const [toAt, to] = points[i]!, [fromAt, from] = points[i - 1]!;
    if (t <= toAt) return from + (to - from) * (t - fromAt) / (toAt - fromAt);
  }
  return 0;
}
/** An onset time drawn in proportion to the crowd's excitement (rejection sampling). */
function excitedTime(random: () => number, from: number, to: number): number {
  for (let tries = 0; tries < 64; tries++) {
    const t = from + (to - from) * random();
    if (random() < excitementAt(t)) return t;
  }
  return from;
}
function pickWord(random: () => number): ShoutWord {
  let roll = random();
  for (const [word, share] of VICTORY_CROWD.words) if ((roll -= share) <= 0) return word;
  return 'yeah';
}

type Bus = { left: Float32Array; right: Float32Array };
const createBus = (length: number): Bus => ({ left: new Float32Array(length), right: new Float32Array(length) });
const panGains = (pan: number) => [Math.sqrt((1 - pan) / 2), Math.sqrt((1 + pan) / 2)] as const;

/** Adds a mono grain to a bus at `at` s, re-pitched by `rate` (linear interpolation), panned and scaled. */
function addGrain(bus: Bus, grain: Float32Array, at: number, rate: number, gain: number, pan: number): void {
  const start = Math.round(at * RATE), [leftGain, rightGain] = panGains(pan);
  const count = Math.min(Math.floor((grain.length - 1) / rate), bus.left.length - start);
  for (let i = 0; i < count; i++) {
    const position = i * rate, index = position | 0, fraction = position - index;
    const value = (grain[index]! + (grain[index + 1]! - grain[index]!) * fraction) * gain;
    bus.left[start + i]! += value * leftGain;
    bus.right[start + i]! += value * rightGain;
  }
}

function* lowpass(bus: Bus, frequency: number) {
  const k = 1 - Math.exp(-2 * Math.PI * frequency / RATE);
  for (const channel of [bus.left, bus.right]) {
    let a = 0, b = 0; // two poles: a gentle 12 dB/oct distance roll-off
    for (let i = 0; i < channel.length; i++) {
      a += (channel[i]! - a) * k; b += (a - b) * k; channel[i] = b;
      if ((i & 65535) === 65535) yield;
    }
  }
}

/** A dense distant roar under the individual voices: vowel-coloured noise with a slow, uneven swell. */
function* bed(bus: Bus, random: () => number) {
  const tract = [[720, 260], [1200, 320], [2500, 450]] as const;
  for (const channel of [bus.left, bus.right]) {
    const states = tract.map(([frequency, bandwidth]) => {
      const radius = Math.exp(-Math.PI * bandwidth / RATE), c = -radius * radius;
      const b = 2 * radius * Math.cos(2 * Math.PI * frequency / RATE);
      return { a: 1 - b - c, b, c, y1: 0, y2: 0 };
    });
    let swell = 1, target = 1;
    for (let i = 0; i < channel.length; i++) {
      if (i % 2400 === 0) { target = .7 + .6 * random(); yield; }
      swell += (target - swell) * .0004;
      let x = random() * 2 - 1;
      for (const s of states) { const y = s.a * x + s.b * s.y1 + s.c * s.y2; s.y2 = s.y1; s.y1 = y; x = y; }
      channel[i]! += x * 6 * swell * excitementAt(i / RATE) ** 1.3 * VICTORY_CROWD.gain.bed;
    }
  }
}

function* applause(buses: Record<'far' | 'mid' | 'near', Bus>, random: () => number) {
  const bank = Array.from({ length: 40 }, (_, i) => {
    const cupped = i % 5 === 0;
    return renderClap(cupped ? 650 + random() * 300 : 1200 + random() * 2000, cupped ? 2.2 : 2.6 + random() * 3.4, random);
  });
  yield;
  for (const distance of ['far', 'mid', 'near'] as const) {
    for (let person = 0; person < VICTORY_CROWD.clappers[distance]; person++) {
      const pan = distance === 'far' ? random() * 1.9 - .95 : random() * 1.6 - .8;
      const rate = between(VICTORY_CROWD.clapRate, random), level = between(VICTORY_CROWD.gain.clap[distance], random);
      const start = .12 + random() * random() * .9, stop = 2.2 + 4 * random() ** .8;
      const clap = bank[Math.floor(random() * bank.length)]!;
      for (let t = start; t < stop; t += (1 + (random() * 2 - 1) * .07) / rate) {
        const fade = Math.min(1, (stop - t) / .6);
        addGrain(buses[distance], clap, t, .96 + random() * .08, level * fade * (.75 + .25 * random()) * (.1 + .9 * excitementAt(t)), pan);
      }
      if (person % 4 === 3) yield;
    }
  }
}

/** Stadium space: grandstand slap-back plus an 8-line feedback delay network (Hadamard-mixed, damped). */
function* stadium(input: Bus, output: Bus) {
  const { seconds, preDelay, echoes } = VICTORY_CROWD.reverb;
  const delays = [1423, 1777, 2131, 2441, 2797, 3109, 3527, 3907];
  const lines = delays.map(size => new Float32Array(size)), feedback = delays.map(size => 10 ** (-3 * size / (seconds * RATE)));
  const damping = new Float32Array(8), cursor = new Int32Array(8), pre = Math.round(preDelay * RATE);
  const taps = echoes.map(([at, gain]) => [Math.round(at * RATE), gain] as const);
  const scale = 1 / Math.sqrt(8), value = new Float64Array(8);
  for (let i = 0; i < input.left.length; i++) {
    const from = i - pre, left = from >= 0 ? input.left[from]! : 0, right = from >= 0 ? input.right[from]! : 0;
    for (let line = 0; line < 8; line++) {
      const read = lines[line]![cursor[line]!]!;
      damping[line]! += (read - damping[line]!) * .42; // the high end dies away first
      value[line] = damping[line]! * feedback[line]!;
    }
    for (let size = 1; size < 8; size *= 2) { // fast Hadamard transform: every line feeds every other
      for (let block = 0; block < 8; block += size * 2) {
        for (let k = block; k < block + size; k++) { const a = value[k]!, b = value[k + size]!; value[k] = a + b; value[k + size] = a - b; }
      }
    }
    let wetLeft = 0, wetRight = 0;
    for (let line = 0; line < 8; line++) {
      const read = lines[line]![cursor[line]!]!;
      if (line % 2) wetRight += read; else wetLeft += read;
      lines[line]![cursor[line]!] = value[line]! * scale + (line % 2 ? right : left) * .35;
      cursor[line] = (cursor[line]! + 1) % delays[line]!;
    }
    let slapLeft = 0, slapRight = 0;
    for (const [delay, gain] of taps) if (i >= delay) { slapLeft += input.right[i - delay]! * gain; slapRight += input.left[i - delay]! * gain; }
    output.left[i]! += wetLeft * .5 + slapLeft;
    output.right[i]! += wetRight * .5 + slapRight;
    if (i % 8192 === 8191) yield;
  }
}

/** Renders the whole cheer; yields between bounded pieces of work. The return value is the stereo PCM. */
export function* renderVictoryCrowd(): Generator<void, Bus> {
  const c = VICTORY_CROWD, random = createRandom(c.seed), length = Math.round(c.seconds * RATE);
  const buses = { far: createBus(length), mid: createBus(length), near: createBus(length) };
  const shout = (word: ShoutWord, effort = 0) => {
    const speaker = randomSpeaker(random, word);
    speaker.effort = Math.min(1, speaker.effort + effort);
    return renderShout(word, speaker, between(c.wordSeconds[word], random), random);
  };
  const bank: Float32Array[] = [];
  const words: ShoutWord[] = [];
  for (let i = 0; i < c.bank; i++) { const word = pickWord(random); words.push(word); bank.push(shout(word)); yield; }
  for (const distance of ['far', 'mid'] as const) {
    for (let i = 0; i < c.voices[distance]; i++) {
      const index = Math.floor(random() * bank.length), word = words[index]!;
      // The reaction to the line is quick, high and short; long "aah"s carry the roar after it.
      const at = word === 'ahh' ? excitedTime(random, .05, 3) : excitedTime(random, .06, 5.6);
      addGrain(buses[distance], bank[index]!, at, .93 + random() * .14,
        between(c.gain[distance], random) * excitementAt(at) ** .6, (random() * 2 - 1) * (distance === 'far' ? .95 : .85));
      if (i % 12 === 11) yield;
    }
  }
  // Long voices that started in the eruption must still follow the crowd down as it settles.
  for (const bus of [buses.far, buses.mid]) {
    for (let block = 0; block < length; block += 256) {
      const gain = .15 + .85 * excitementAt(block / RATE), end = Math.min(length, block + 256);
      for (let i = block; i < end; i++) { bus.left[i]! *= gain; bus.right[i]! *= gain; }
    }
    yield;
  }
  for (const [at, word] of c.near) {
    addGrain(buses.near, shout(word, .25), at + random() * .06, 1, between(c.gain.near, random) * (.35 + .65 * excitementAt(at)), (random() < .5 ? -1 : 1) * (.25 + random() * .45));
    yield;
  }
  yield* bed(buses.far, random);
  yield* applause(buses, random);
  for (let i = 0; i < c.whistles; i++) {
    const near = i % 3 === 0, at = excitedTime(random, .3, 4.8);
    const whistle: Whistle = { at, seconds: .45 + random() * .8, pitch: 2100 + random() * 1200, wolf: i % 4 === 1,
      gain: (near ? .15 : .08) * (.7 + .3 * random()) * excitementAt(at), pan: random() * 1.6 - .8 };
    mixWhistle(buses[near ? 'near' : 'mid'].left, buses[near ? 'near' : 'mid'].right, whistle, random);
    yield;
  }
  yield* lowpass(buses.far, c.lowpass.far);
  yield* lowpass(buses.mid, c.lowpass.mid);
  const send = createBus(length), out = createBus(length), { far, mid, near } = buses, { send: sends } = c.reverb;
  for (const channel of ['left', 'right'] as const) {
    const f = far[channel], m = mid[channel], n = near[channel], toReverb = send[channel], dry = out[channel];
    for (let i = 0; i < length; i++) {
      toReverb[i] = f[i]! * sends.far + m[i]! * sends.mid + n[i]! * sends.near;
      dry[i] = f[i]! * c.mix.far + m[i]! * c.mix.mid + n[i]! * c.mix.near;
      if ((i & 65535) === 65535) yield;
    }
  }
  const wet = createBus(length);
  yield* stadium(send, wet);
  for (let i = 0; i < length; i++) { out.left[i]! += wet.left[i]! * c.reverb.wet; out.right[i]! += wet.right[i]! * c.reverb.wet; }
  yield;
  yield* master(out);
  return out;
}

/** RBJ peaking biquad, applied in place. */
function peaking(channel: Float32Array, frequency: number, gainDb: number, q: number): void {
  const a = 10 ** (gainDb / 40), w = 2 * Math.PI * frequency / RATE, alpha = Math.sin(w) / (2 * q), cos = Math.cos(w);
  const a0 = 1 + alpha / a, b0 = (1 + alpha * a) / a0, b1 = -2 * cos / a0, b2 = (1 - alpha * a) / a0, a1 = b1, a2 = (1 - alpha / a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < channel.length; i++) {
    const x = channel[i]!, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y; channel[i] = y;
  }
}

/** Presence lift, high-pass, loudness to `targetRms`, soft peak limiting and click-free edges. */
function* master(bus: Bus) {
  const { highpass, targetRms, presence } = VICTORY_CROWD, k = Math.exp(-2 * Math.PI * highpass / RATE), length = bus.left.length;
  for (const channel of [bus.left, bus.right]) {
    peaking(channel, presence.frequency, presence.gain, presence.q);
    yield;
    for (let pass = 0; pass < 2; pass++) {
      let x1 = 0, y1 = 0;
      for (let i = 0; i < length; i++) { const x = channel[i]!; y1 = k * (y1 + x - x1); x1 = x; channel[i] = y1; }
      yield;
    }
  }
  const window = Math.round(.4 * RATE);
  let sum = 0, loudest = 0;
  for (let i = 0; i < length; i++) {
    sum += bus.left[i]! ** 2 + bus.right[i]! ** 2;
    if (i >= window) sum -= bus.left[i - window]! ** 2 + bus.right[i - window]! ** 2;
    if (i >= window) loudest = Math.max(loudest, sum / (2 * window));
  }
  yield;
  const gain = loudest > 0 ? targetRms / Math.sqrt(loudest) : 0;
  const fadeIn = Math.round(.008 * RATE), fadeOut = Math.round(.35 * RATE);
  for (const channel of [bus.left, bus.right]) {
    for (let i = 0; i < length; i++) {
      const edge = Math.min(1, i / fadeIn, (length - 1 - i) / fadeOut);
      channel[i] = Math.tanh(channel[i]! * gain) * edge;
    }
    yield;
  }
}

/** Runs the renderer to completion at once (tests, offline previews, or a finish before the warm-up ended). */
export function renderVictoryCrowdNow(): Bus {
  const steps = renderVictoryCrowd();
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}
