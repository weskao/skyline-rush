// The race-start call: 3, 2, 1, GO as popular racing games pace it, voiced by an orchestra instead of beeps.
//
// The convention stays: one cue a second, the three counts identical in pitch and length, and GO an octave
// higher, brighter and stronger, so a player can launch on pitch alone. Each count is a struck bell on A5
// over a brass-and-strings stab and a timpani hit; GO is the bell an octave up over a full major-chord stab,
// timpani and a crash cymbal. Around it, the stands: grandstand slap-back, an open-air hall and a crowd that
// builds on every count and cheers once at GO. No car sounds; the player's own engine is the only car heard.
//
// Every layer is original synthesis (no recorded or copied samples), rendered once per page into stereo PCM
// in short steps spread over idle frames, then played as one buffer voice per cue on the shared SFX bus, so
// mute, volume, pause and the voice cap work exactly as for every other effect.
import { START_SAMPLE_RATE as SR, addHallSide, addReflections, limitAndFade } from './race-start-dsp.ts';
import { addCrowd, renderCrowdChannel, type Crowd, type Mix } from './race-start-voices.ts';
import { addBell, addCymbal, addStab, addTimpani, type Bell, type Drum, type Stab } from './race-start-instruments.ts';

type StartCall = { seconds: number; bell: Bell; stab: Stab; timpani: Drum; cymbal: number; crowd: Crowd; duck: number };

// Counts: an A power voicing (A3 E4 A4) under the bell. GO: an open A major (A3 E4 A4 C#5 E5).
const COUNT = { bell: { hz: 880, decay: .22, level: .1 }, stab: { notes: [220, 329.63, 440], hold: .13, level: .065 },
  timpani: { hz: 110, decay: .15, level: .06 }, cymbal: 0 } as const;
export const RACE_START_CALLS = {
  'grid-3': { seconds: 1.45, ...COUNT, crowd: { from: .45, to: .6, roar: 0 }, duck: .3 },
  'grid-2': { seconds: 1.45, ...COUNT, crowd: { from: .6, to: .78, roar: 0 }, duck: .3 },
  'grid-1': { seconds: 1.45, ...COUNT, crowd: { from: .78, to: 1, roar: 0 }, duck: .3 },
  // GO ends with its own ring-out and no car sounds (owner, 2026-12-20): no engine drone, tyre or crowd tail.
  go: { seconds: 1, bell: { hz: 1760, decay: .22, level: .11 }, stab: { notes: [220, 329.63, 440, 554.37, 659.25], hold: .42, level: .055 },
    timpani: { hz: 110, decay: .22, level: .075 }, cymbal: .05, crowd: { from: 1, to: .2, roar: 1 }, duck: .6 },
} as const satisfies Readonly<Record<string, StartCall>>;
export type RaceStartCue = keyof typeof RACE_START_CALLS;
export const RACE_START_CUES = Object.keys(RACE_START_CALLS) as RaceStartCue[];
export const isRaceStartCue = (name: string): name is RaceStartCue => Object.hasOwn(RACE_START_CALLS, name);
/** Peaks stay below this (8 dB under the bus limiter at full SFX volume); the soft knee starts at RACE_START_KNEE. */
export const RACE_START_CEILING = .24, RACE_START_KNEE = .17;

// Shared grandstand textures: a bed as long as a count, and a brighter cheer as long as GO.
const crowd: Partial<Record<'bed' | 'cheer', Float32Array[]>> = {};
function textureSteps(kind: 'bed' | 'cheer'): (() => void)[] {
  if (crowd[kind]) return [];
  const calls: readonly StartCall[] = Object.values(RACE_START_CALLS).filter(call => (call.crowd.roar > 0) === (kind === 'cheer'));
  const seconds = Math.max(...calls.map(call => call.seconds)), shout = kind === 'bed' ? 0 : .5;
  const channels: Float32Array[] = [];
  return [11, 23].map((seed, index) => () => {
    channels.push(renderCrowdChannel(seed + (kind === 'bed' ? 0 : 26), seconds, shout));
    if (index === 1) crowd[kind] = channels;
  });
}

/** The render of one cue as short steps (each one layer over the buffer), so no frame does it all. */
function renderSteps(name: RaceStartCue, mix: Mix): (() => void)[] {
  const call: StartCall = RACE_START_CALLS[name], texture = call.crowd.roar ? 'cheer' : 'bed';
  return [
    ...textureSteps(texture),
    () => { addBell(call.bell, mix); addTimpani(call.timpani, mix); if (call.cymbal) addCymbal(call.cymbal, mix); },
    () => addStab(call.stab, mix),
    () => addCrowd(call.crowd, mix, crowd[texture]!, call.seconds),
    () => addReflections(mix.send, mix.left, mix.right),
    () => addHallSide(mix.send, mix.left, 0, .9),
    () => addHallSide(mix.send, mix.right, .53, .9),
    () => limitAndFade(mix.left, mix.right, RACE_START_KNEE, RACE_START_CEILING),
  ];
}

type Job = { name: RaceStartCue; mix: Mix; steps: (() => void)[] };
const rendered = new Map<RaceStartCue, readonly [Float32Array, Float32Array]>();
let job: Job | null = null;
function startJob(name: RaceStartCue): Job {
  const length = Math.ceil(RACE_START_CALLS[name].seconds * SR);
  const mix: Mix = { left: new Float32Array(length), right: new Float32Array(length), send: new Float32Array(length) };
  return { name, mix, steps: renderSteps(name, mix) };
}
function step(current: Job): void {
  current.steps.shift()!();
  if (current.steps.length) return;
  rendered.set(current.name, [current.mix.left, current.mix.right]);
  job = null;
}

/** Runs one render step (one layer of one cue). Call once per idle frame until `raceStartReady()`. */
export function prewarmRaceStart(): void {
  const next = job?.name ?? RACE_START_CUES.find(name => !rendered.has(name));
  if (!next) return;
  job ??= startJob(next);
  step(job);
}
export const raceStartReady = () => rendered.size === RACE_START_CUES.length;

/** Stereo PCM for a cue at START_SAMPLE_RATE, finishing any remaining steps now if the frames ran out. */
export function raceStartPcm(name: RaceStartCue): readonly [Float32Array, Float32Array] {
  while (!rendered.has(name)) {
    if (job && job.name !== name) while (job) step(job);
    if (rendered.has(name)) break;
    job ??= startJob(name);
    step(job);
  }
  return rendered.get(name)!;
}
/** Testing seam: forget everything rendered so a test can observe prewarming from scratch. */
export function resetRaceStartRender(): void { rendered.clear(); job = null; delete crowd.bed; delete crowd.cheer; }

const perContext = new WeakMap<BaseAudioContext, Map<RaceStartCue, AudioBuffer>>();
function raceStartBuffer(context: BaseAudioContext, name: RaceStartCue): AudioBuffer {
  const buffers = perContext.get(context) ?? new Map<RaceStartCue, AudioBuffer>();
  perContext.set(context, buffers);
  let buffer = buffers.get(name);
  if (!buffer) {
    const [left, right] = raceStartPcm(name);
    buffer = context.createBuffer(2, left.length, SR);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
    buffers.set(name, buffer);
  }
  return buffer;
}

type Track = (source: AudioBufferSourceNode, nodes: AudioNode[], end: number) => void;
/** Starts the cue as one buffer voice on `destination`; returns the span the music ducks under it. */
export function playRaceStart(context: BaseAudioContext, destination: AudioNode, name: RaceStartCue, startAfter: number,
  track: Track): readonly [number, number] {
  const buffer = raceStartBuffer(context, name), source = context.createBufferSource(), at = context.currentTime + startAfter;
  source.buffer = buffer;
  source.connect(destination);
  source.start(at);
  track(source, [], at + buffer.length / buffer.sampleRate);
  return [at, at + RACE_START_CALLS[name].duck];
}
