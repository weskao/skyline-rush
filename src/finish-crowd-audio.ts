// Finish-line crowd: a short grandstand swell layered under the 'finish' arpeggio, as racing games do at the line.
// Every sound here is synthesized at runtime from the shared white-noise buffer; no recorded, downloaded or
// copied samples are used, so there is nothing to license.
//
// Layers, in voice priority: the roar's body band, one voice carrying all the hand claps on a single envelope,
// the roar's shouted presence band, then rising "whoo" glides. Each layer loops the 1 s noise buffer from its
// own offset, and the roar's band drifts slowly so the loop never repeats audibly.

function freezeDeep<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(value).forEach(freezeDeep);
  return Object.freeze(value);
}

/** Tuning for the finish-line crowd. Gains are envelope peaks on the SFX bus, before the master and limiter. */
export const FINISH_CROWD = freezeDeep({
  delay: .06, // s after the line cue, so the crowd rises under the first arpeggio note
  roar: {
    // Band-passed noise: the stands' chest-voice body and the shouted presence above it (Hz, Q, peak gain at a win).
    bands: [{ frequency: 700, q: .8, gain: .13 }, { frequency: 2100, q: 1.1, gain: .055 }],
    rise: .8, // each band opens up from this fraction of its centre during the attack: a swell, not a switch
    attack: .22, // s to the peak
    hold: .45, // s near the peak before the tail
    sustain: .8, // fraction of the peak left at the end of the hold
    decay: [2.1, 3.4], // s of natural tail, from intensity 0 to a win
    wobble: { depth: .12, step: .7 }, // slow band drift (fraction of centre, s per move) that hides the 1 s loop
  },
  claps: {
    count: 14, // hand claps at a win; scaled by intensity
    start: .18, spread: 2.2, // s window after the crowd starts; claps thin out towards its end
    duration: .04, // s per clap transient
    highpass: 1300, q: .7,
    gain: .07, // loudest clap at a win
  },
  whoos: {
    count: 3, // rising voice-like glides at a win; floor(count x intensity)
    start: .3, spread: 1.1, // s window for their onsets
    duration: [.55, .85], // s, randomized per whoo
    from: [520, 760], // Hz start of the narrow band, randomized per whoo
    rise: 1.7, // the band glides up by this ratio, then sags a little at the end
    q: 5,
    gain: .17,
  },
  // Crowd size by result: a win is biggest; the back of the field fades from `field` to `last`.
  intensity: { win: 1, podium: .75, field: .55, last: .35, solo: .6 },
} as const);

type Range = readonly [number, number];
const lerp = ([from, to]: Range, amount: number) => from + (to - from) * amount;
// Where a layer starts reading the shared 1 s noise buffer, so layers that overlap never play the same samples.
const loopOffset = (random: () => number) => random() * .9;

type FinishedRace = {
  phase?: string; mode?: string; rivals?: readonly unknown[];
  result?: { success?: boolean; position?: number; endReason?: string } | null;
} | null | undefined;

/** 0 for no cheer (not a completed crossing); otherwise the crowd's size for this result. */
export function finishCrowdIntensity(race: FinishedRace): number {
  const result = race?.result, { win, podium, field, last, solo } = FINISH_CROWD.intensity;
  if (race?.phase !== 'finished' || !result || result.success === false) return 0;
  if (race.mode === 'endless' && result.endReason === 'collisions') return 0;
  const cars = (race.rivals?.length ?? 0) + 1, position = result.position;
  if (cars === 1 || !position) return solo;
  if (position === 1) return win;
  if (position <= 3) return podium;
  return cars <= 4 ? field : field + (last - field) * Math.min(1, (position - 4) / (cars - 4));
}

export type RoarLayer = { frequency: number; q: number; peak: number; at: number; offset: number;
  attack: number; hold: number; end: number; drift: readonly number[] };
export type ClapLayer = { highpass: number; q: number; duration: number; offset: number; end: number;
  hits: readonly { at: number; gain: number }[] };
export type WhooLayer = { at: number; from: number; to: number; duration: number; q: number; gain: number; offset: number };
export type FinishCrowdPlan = {
  readonly roar: readonly RoarLayer[]; readonly claps: ClapLayer | null; readonly whoos: readonly WhooLayer[]; readonly voices: number;
};

const NONE: FinishCrowdPlan = Object.freeze({ roar: [], claps: null, whoos: [], voices: 0 });

function planRoar(intensity: number, random: () => number): RoarLayer[] {
  const { bands, attack, hold, decay, wobble } = FINISH_CROWD.roar, tail = lerp(decay, intensity);
  const end = attack + hold + tail, moves = Math.floor((hold + tail) / wobble.step);
  return bands.map(band => ({ frequency: band.frequency, q: band.q, peak: band.gain * intensity, at: 0,
    offset: loopOffset(random), attack, hold, end,
    drift: Array.from({ length: moves }, () => 1 + wobble.depth * (random() * 2 - 1)) }));
}

function planClaps(intensity: number, random: () => number): ClapLayer | null {
  const { count, start, spread, duration, highpass, q, gain } = FINISH_CROWD.claps;
  const total = Math.round(count * intensity), hits: { at: number; gain: number }[] = [];
  const offset = loopOffset(random);
  for (let i = 0; i < total; i++) {
    const progress = (i + random() * .8) / total; // jittered slot
    const earliest = hits.length ? hits[hits.length - 1].at + duration * 1.5 : start;
    // Denser just after the line, thinning out; never overlapping the previous clap on the shared envelope.
    const at = Math.max(earliest, start + spread * progress ** 1.5);
    if (at > start + spread) break;
    hits.push({ at, gain: gain * intensity * (1 - .45 * progress) * (.65 + .35 * random()) });
  }
  return hits.length ? { highpass, q, duration, offset, end: hits[hits.length - 1].at + duration, hits } : null;
}

function planWhoos(intensity: number, random: () => number): WhooLayer[] {
  const { count, start, spread, duration, from, rise, q, gain } = FINISH_CROWD.whoos;
  return Array.from({ length: Math.floor(count * intensity) }, () => {
    const base = lerp(from, random());
    return { at: start + spread * random(), from: base, to: base * rise, duration: lerp(duration, random()), q,
      gain: gain * intensity * (.75 + .25 * random()), offset: loopOffset(random) };
  }).sort((a, b) => a.at - b.at);
}

/**
 * Pure schedule (times in s from the crowd's start) for one finish. The whole crowd is planned first so the RNG
 * sequence never depends on the budget; then layers are kept in priority order until `freeVoices` runs out.
 */
export function planFinishCrowd(intensity: number, freeVoices: number, random: () => number): FinishCrowdPlan {
  if (!(intensity > 0) || freeVoices < 1) return NONE;
  const level = Math.min(1, intensity);
  const [body, ...presence] = planRoar(level, random), claps = planClaps(level, random), whoos = planWhoos(level, random);
  const layers = [body, claps, ...presence, ...whoos].filter(layer => layer !== null).slice(0, freeVoices);
  const roar = layers.filter((layer): layer is RoarLayer => 'drift' in layer);
  return { roar, claps: claps && layers.includes(claps) ? claps : null,
    whoos: layers.filter((layer): layer is WhooLayer => 'from' in layer), voices: layers.length };
}

export type CrowdOutput = {
  context: BaseAudioContext; destination: AudioNode; noise: AudioBuffer;
  /** The engine's voice lifecycle: counts the voice, stops it at `end` and disconnects every node when it ends. */
  track: (source: AudioBufferSourceNode, nodes: AudioNode[], end: number) => void;
};

function noiseVoice(output: CrowdOutput, type: BiquadFilterType, q: number, at: number, offset: number, end: number) {
  const { context, destination, noise, track } = output;
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = type;
  filter.Q.value = q;
  envelope.gain.setValueAtTime(0, at);
  source.connect(filter).connect(envelope).connect(destination);
  source.start(at, offset);
  track(source, [filter, envelope], end);
  return { band: filter.frequency, level: envelope.gain };
}

/** Play the crowd for one finish on the SFX bus. Returns the voices it took (never more than `freeVoices`). */
export function playFinishCrowd(output: CrowdOutput, intensity: number, freeVoices: number, random: () => number = Math.random) {
  const plan = planFinishCrowd(intensity, freeVoices, random), now = output.context.currentTime + FINISH_CROWD.delay;
  const { rise, sustain, wobble } = FINISH_CROWD.roar;
  for (const layer of plan.roar) {
    const t = now + layer.at, peakAt = t + layer.attack;
    const { band, level } = noiseVoice(output, 'bandpass', layer.q, t, layer.offset, t + layer.end + .02);
    band.setValueAtTime(layer.frequency * rise, t);
    band.exponentialRampToValueAtTime(layer.frequency, peakAt);
    layer.drift.forEach((ratio, i) => band.exponentialRampToValueAtTime(layer.frequency * ratio, peakAt + (i + 1) * wobble.step));
    level.linearRampToValueAtTime(layer.peak, peakAt);
    level.linearRampToValueAtTime(layer.peak * sustain, peakAt + layer.hold);
    level.exponentialRampToValueAtTime(.0001, t + layer.end);
  }
  if (plan.claps) {
    const { highpass, q, duration, offset, end, hits } = plan.claps;
    const { band, level } = noiseVoice(output, 'highpass', q, now, offset, now + end + .02);
    band.setValueAtTime(highpass, now);
    for (const hit of hits) {
      level.setValueAtTime(0, now + hit.at);
      level.linearRampToValueAtTime(hit.gain, now + hit.at + .002);
      level.exponentialRampToValueAtTime(.0001, now + hit.at + duration);
    }
  }
  for (const whoo of plan.whoos) {
    const t = now + whoo.at;
    const { band, level } = noiseVoice(output, 'bandpass', whoo.q, t, whoo.offset, t + whoo.duration + .02);
    band.setValueAtTime(whoo.from, t);
    band.exponentialRampToValueAtTime(whoo.to, t + whoo.duration * .7);
    band.exponentialRampToValueAtTime(whoo.to * .9, t + whoo.duration);
    level.linearRampToValueAtTime(whoo.gain, t + .08);
    level.linearRampToValueAtTime(whoo.gain * .8, t + whoo.duration * .6);
    level.exponentialRampToValueAtTime(.0001, t + whoo.duration);
  }
  return plan.voices;
}
