// Original synthesized crowd material for the victory cheer: shouted voices, hand claps and finger whistles.
// Voices are a band-limited glottal sawtooth through a Klatt-style cascade of formant resonators, with jitter,
// shimmer and breath noise, so many of them together read as people rather than as filtered noise.
// Nothing here is recorded, downloaded or copied, so there is nothing to license.

export const CROWD_SAMPLE_RATE = 32000;
const TAU = Math.PI * 2;

/** Deterministic 32-bit PRNG (mulberry32): the same seed always renders the same crowd. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Formants = readonly [f1: number, f2: number, f3: number, f4: number];
/** Adult male shouted-vowel formants (Hz); other speakers scale them. */
export const VOWELS = Object.freeze({
  i: [300, 2250, 2900, 3550], e: [580, 1850, 2600, 3500], ae: [760, 1720, 2500, 3500],
  a: [850, 1250, 2650, 3550], o: [520, 900, 2500, 3400], u: [340, 820, 2300, 3300],
} as const satisfies Record<string, Formants>);
export type Vowel = keyof typeof VOWELS;

/** One shouted word: vowel targets over its duration (0..1), and a pitch contour as multiples of the base f0. */
export type ShoutWord = 'yeah' | 'woo' | 'hey' | 'ahh' | 'woohoo';
type WordShape = { vowels: readonly (readonly [at: number, vowel: Vowel])[]; pitch: readonly (readonly [at: number, ratio: number])[];
  breathOnset: number; gaps?: readonly (readonly [from: number, to: number])[] };
export const WORDS: Readonly<Record<ShoutWord, WordShape>> = Object.freeze({
  yeah: { vowels: [[0, 'i'], [.18, 'e'], [.45, 'ae'], [1, 'a']], pitch: [[0, .86], [.32, 1.12], [.75, 1.02], [1, .84]], breathOnset: 0 },
  woo: { vowels: [[0, 'u'], [.55, 'u'], [1, 'o']], pitch: [[0, .78], [.38, 1.28], [.8, 1.22], [1, 1.02]], breathOnset: .05 },
  hey: { vowels: [[0, 'e'], [.6, 'e'], [1, 'i']], pitch: [[0, 1.12], [.3, 1.18], [1, .9]], breathOnset: .07 },
  ahh: { vowels: [[0, 'ae'], [.2, 'a'], [1, 'a']], pitch: [[0, .9], [.25, 1.06], [.7, 1.1], [1, .95]], breathOnset: .03 },
  woohoo: { vowels: [[0, 'u'], [.4, 'u'], [.5, 'o'], [1, 'u']], pitch: [[0, .82], [.3, 1.12], [.44, 1.05], [.55, 1.32], [1, 1.2]],
    breathOnset: .04, gaps: [[.4, .5]] },
});

export type Speaker = { f0: number; formantScale: number; effort: number; breathiness: number };
/** A plausible voice in a cheering crowd. Shouting lifts pitch; "woo" goes up into falsetto. */
export function randomSpeaker(random: () => number, word: ShoutWord): Speaker {
  const female = random() < .45, falsetto = word === 'woo' || word === 'woohoo';
  const base = female ? 270 + random() * 150 : 150 + random() * 95;
  return { f0: base * (falsetto ? 1.45 + random() * .35 : 1), formantScale: (female ? 1.16 : 1) * (.95 + random() * .1),
    effort: .7 + random() * .3, breathiness: .05 + random() * .12 };
}

const interpolate = (points: readonly (readonly [number, number])[], at: number): number => {
  let index = 1;
  while (index < points.length - 1 && points[index]![0] < at) index++;
  const [fromAt, from] = points[index - 1]!, [toAt, to] = points[index]!;
  const amount = toAt > fromAt ? Math.min(1, Math.max(0, (at - fromAt) / (toAt - fromAt))) : 1;
  return from + (to - from) * amount;
};
function vowelAt(shape: WordShape, at: number, formant: number): number {
  const { vowels } = shape;
  let index = 1;
  while (index < vowels.length - 1 && vowels[index]![0] < at) index++;
  const [fromAt, fromVowel] = vowels[index - 1]!, [toAt, toVowel] = vowels[index]!;
  const amount = toAt > fromAt ? Math.min(1, Math.max(0, (at - fromAt) / (toAt - fromAt))) : 1;
  const smooth = amount * amount * (3 - 2 * amount);
  return VOWELS[fromVowel][formant]! + (VOWELS[toVowel][formant]! - VOWELS[fromVowel][formant]!) * smooth;
}

/** Klatt resonator state: unity gain at DC, so a cascade gives natural formant levels. */
type Resonator = { a: number; b: number; c: number; y1: number; y2: number };
const resonator = (): Resonator => ({ a: 1, b: 0, c: 0, y1: 0, y2: 0 });
function tune(r: Resonator, frequency: number, bandwidth: number): void {
  const radius = Math.exp(-Math.PI * bandwidth / CROWD_SAMPLE_RATE);
  r.c = -radius * radius;
  r.b = 2 * radius * Math.cos(TAU * Math.min(frequency, CROWD_SAMPLE_RATE * .45) / CROWD_SAMPLE_RATE);
  r.a = 1 - r.b - r.c;
}
const resonate = (r: Resonator, x: number): number => { const y = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = y; return y; };

const polyBlep = (phase: number, step: number): number => {
  if (phase < step) { const t = phase / step; return t + t - t * t - 1; }
  if (phase > 1 - step) { const t = (phase - 1) / step; return t * t + t + t + 1; }
  return 0;
};

const BANDWIDTHS = [110, 130, 190, 260] as const; // shouted voices are wide open, so formants are broad
const BLOCK = 32; // formant and pitch targets are refreshed every 1 ms

/** Renders one shouted word as mono PCM at CROWD_SAMPLE_RATE, peak-normalised to about 1. */
export function renderShout(word: ShoutWord, speaker: Speaker, seconds: number, random: () => number): Float32Array {
  const shape = WORDS[word], length = Math.max(BLOCK, Math.round(seconds * CROWD_SAMPLE_RATE));
  const out = new Float32Array(length), tract = [resonator(), resonator(), resonator(), resonator(), resonator()];
  const attack = word === 'hey' ? .025 : .055, release = Math.min(.16, seconds * .25);
  let phase = random(), jitter = 0, shimmer = 1, tilt = 0, peak = 1e-9, f0 = speaker.f0, previous = 0, previousNoise = 0;
  const emphasis = .55 + .3 * speaker.effort; // louder shouting is brighter
  const drift = random() * TAU, vibratoHz = 4.5 + random() * 2;
  for (let start = 0; start < length; start += BLOCK) {
    const at = start / length, t = start / CROWD_SAMPLE_RATE;
    for (let formant = 0; formant < 4; formant++) {
      tune(tract[formant]!, vowelAt(shape, at, formant) * speaker.formantScale, BANDWIDTHS[formant]! * (1.2 - .3 * speaker.effort));
    }
    tune(tract[4]!, 4600 * speaker.formantScale, 420); // F5: the edge of a shout
    jitter += (random() * 2 - 1) * .004 - jitter * .08; // slow random walk around the contour
    f0 = speaker.f0 * interpolate(shape.pitch, at) * (1 + jitter + .008 * Math.sin(TAU * vibratoHz * t + drift));
    const gap = shape.gaps?.some(([from, to]) => at >= from && at < to) ?? false;
    const onset = at < shape.breathOnset;
    const envelope = Math.min(1, t / attack) * Math.min(1, (length / CROWD_SAMPLE_RATE - t) / release) * (gap ? .12 : 1);
    const voiced = onset || gap ? .15 : 1, breath = speaker.breathiness + (onset || gap ? .7 : 0);
    const step = f0 / CROWD_SAMPLE_RATE, end = Math.min(length, start + BLOCK);
    for (let i = start; i < end; i++) {
      phase += step;
      if (phase >= 1) { phase -= 1; shimmer = .9 + random() * .2; }
      const saw = (2 * phase - 1 - polyBlep(phase, step)) * shimmer;
      tilt += (saw - tilt) * (.55 + .45 * speaker.effort); // softer voices lose their top
      // Breath is strongest while the glottis is open (the first half of each cycle).
      const noise = (random() * 2 - 1) * breath * (phase < .5 ? 1 : .45);
      let sample = (tilt * voiced + noise) * envelope;
      for (const r of tract) sample = resonate(r, sample);
      // Lip radiation and the higher formants an all-pole cascade leaves out: a first-difference lift of the top.
      const radiated = sample - emphasis * previous;
      previous = sample;
      // Turbulent breath through the open mouth carries the top octave that the tract filters leave out.
      const hiss = noise - previousNoise;
      previousNoise = noise;
      sample = radiated + hiss * .22 * envelope;
      out[i] = sample;
      const size = sample < 0 ? -sample : sample;
      if (size > peak) peak = size;
    }
  }
  const scale = 1 / peak;
  for (let i = 0; i < length; i++) out[i]! *= scale;
  return out;
}

/** One hand clap: a sharp noise transient shaped by the clapper's cupped-palm resonance. Peak about 1. */
export function renderClap(resonance: number, q: number, random: () => number): Float32Array {
  const length = Math.round(.045 * CROWD_SAMPLE_RATE), out = new Float32Array(length), body = resonator();
  tune(body, resonance, resonance / q);
  const decay = Math.exp(-1 / (CROWD_SAMPLE_RATE * (.006 + random() * .005)));
  let level = 1, previous = 0, peak = 1e-9;
  for (let i = 0; i < length; i++) {
    const rise = Math.min(1, i / (CROWD_SAMPLE_RATE * .0006));
    const noise = (random() * 2 - 1) * level * rise;
    const air = noise - previous; // a little unfiltered crack on top of the body resonance
    previous = noise;
    const sample = resonate(body, noise) * .6 + air * 1.1;
    out[i] = sample;
    level *= decay;
    if (Math.abs(sample) > peak) peak = Math.abs(sample);
  }
  for (let i = 0; i < length; i++) out[i]! /= peak;
  return out;
}

export type Whistle = { at: number; seconds: number; pitch: number; wolf: boolean; gain: number; pan: number };
/** A two-finger whistle (rising, held, falling) or a wolf whistle, mixed into a stereo bus. */
export function mixWhistle(left: Float32Array, right: Float32Array, whistle: Whistle, random: () => number): void {
  const start = Math.round(whistle.at * CROWD_SAMPLE_RATE), length = Math.round(whistle.seconds * CROWD_SAMPLE_RATE);
  const breathBand = resonator(), leftGain = Math.sqrt((1 - whistle.pan) / 2), rightGain = Math.sqrt((1 + whistle.pan) / 2);
  const vibrato = 5 + random() * 2.5;
  let phase = 0;
  for (let i = 0; i < length && start + i < left.length; i++) {
    const at = i / length, t = i / CROWD_SAMPLE_RATE;
    const glide = whistle.wolf
      ? (at < .38 ? .62 + .5 * Math.sin(at / .38 * Math.PI / 2) : at < .55 ? 1.12 - .5 * (at - .38) / .17 : .62 + .45 * Math.sin((at - .55) / .45 * Math.PI) )
      : (at < .12 ? .78 + .22 * Math.sin(at / .12 * Math.PI / 2) : at > .82 ? 1 - .28 * ((at - .82) / .18) ** 2 : 1);
    const frequency = whistle.pitch * glide * (1 + .012 * Math.sin(TAU * vibrato * t));
    phase += frequency / CROWD_SAMPLE_RATE;
    if (i % BLOCK === 0) tune(breathBand, frequency, 180);
    const envelope = Math.min(1, t / .03) * Math.min(1, (length - i) / (CROWD_SAMPLE_RATE * .05));
    const tone = Math.sin(TAU * phase) + .06 * Math.sin(TAU * 2 * phase);
    const value = (tone + resonate(breathBand, random() * 2 - 1) * .5) * envelope * whistle.gain;
    left[start + i]! += value * leftGain;
    right[start + i]! += value * rightGain;
  }
}
