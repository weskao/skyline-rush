// The race-start call: 3, 2, 1, GO as a motorsport grid sounds, not as UI beeps.
//
// Racing games (and real start systems) keep the three count tones identical and announce GO with a
// higher, longer tone, so a player can launch on pitch alone. What makes it sound like a real grid is
// everything around that tone: the start-light PA bouncing off the grandstands, a crowd that builds on
// every count, rival engines revving harder each second, then a launch with tyre chirp and a roar at GO.
//
// Every layer is original synthesis (no recorded or copied samples), rendered once per page into stereo PCM
// in short steps spread over idle frames, then played as one buffer voice per cue on the shared SFX bus, so
// mute, volume, pause and the voice cap work exactly as for every other effect.
import { START_SAMPLE_RATE as SR, addHallSide, addReflections, limitAndFade } from './race-start-dsp.ts';
import { addCrowd, addEngine, addLaunchContact, addRelay, addSignal, renderCrowdChannel,
  type Crowd, type Engine, type Mix, type Signal } from './race-start-voices.ts';

type StartCall = { seconds: number; signal: Signal; relay: boolean; crowd: Crowd; engines: readonly Engine[]; launch: boolean; duck: number };

const IDLE = 1050;
/** A free rev on the grid: throttle blip to `peak`, held for `hold`, then the lift-off fall back to idle. */
function blip(at: number, peak: number, hold: number, pan: number, distance: number): Engine {
  return { pan: [pan, pan], distance: [distance, distance], keys: [[0, IDLE, .1], [at, IDLE, .25], [at + .13, peak, 1],
    [at + .13 + hold, peak * .98, 1], [at + .24 + hold, peak * .7, .2], [at + .5 + hold, 1500, .15], [at + .9 + hold, IDLE, .12]] };
}
/** Held high revs on the last count, eased off only as the next call takes over. */
function staged(at: number, peak: number, pan: number, distance: number): Engine {
  return { pan: [pan, pan], distance: [distance, distance], keys: [[0, IDLE, .15], [at, IDLE, .3], [at + .2, peak, 1],
    [.95, peak * 1.02, 1], [1.06, peak * .85, .2], [1.45, 3000, .1]] };
}
/** Clutch drop: the engine bogs under load and flares as the car leaves the line, then gets out of the way. */
function launch(pan: readonly [number, number], distance: readonly [number, number], pace: number): Engine {
  return { pan, distance, keys: [[0, 6700, 1], [.07, 4400, 1], [.5 / pace, 8000, 1], [.68, 6500, .25], [1, 3500, .1]] };
}

const COUNT_TONE = { hz: 880, hold: .16, level: .12, under: 0 } as const;
export const RACE_START_CALLS = {
  'grid-3': { seconds: 1.45, signal: COUNT_TONE, relay: true, crowd: { from: .45, to: .6, roar: 0 },
    engines: [blip(.2, 5400, .04, -.6, .65)], launch: false, duck: .3 },
  'grid-2': { seconds: 1.45, signal: COUNT_TONE, relay: true, crowd: { from: .6, to: .78, roar: 0 },
    engines: [blip(.1, 5900, .05, .55, .6), blip(.46, 6300, .05, -.3, .7)], launch: false, duck: .3 },
  'grid-1': { seconds: 1.45, signal: COUNT_TONE, relay: true, crowd: { from: .78, to: 1, roar: 0 },
    engines: [staged(.05, 6600, -.5, .6), staged(.12, 7000, .45, .55)], launch: false, duck: .3 },
  // GO ends with its own ring-out: no sustained engine drone or crowd tail after the call (owner, 2026-12-20).
  go: { seconds: 1, signal: { hz: 1760, hold: .5, level: .16, under: .3 }, relay: false, crowd: { from: 1, to: .2, roar: 1 },
    engines: [launch([-.5, -.35], [.6, .75], 1.05), launch([.55, .7], [.65, .8], .95)], launch: true, duck: .6 },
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
    () => { addSignal(call.signal, mix); if (call.relay) addRelay(mix); if (call.launch) addLaunchContact(mix); },
    () => addCrowd(call.crowd, mix, crowd[texture]!, call.seconds),
    ...call.engines.map((engine, index) => () => addEngine(engine, mix, 300 + index * 17)),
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
