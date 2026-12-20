// Victory cheer: when the player wins a race at the line, the grandstand erupts under the 'finish' arpeggio.
// The cheer is rendered once per page (victory-crowd-render.ts) in small idle slices that start as soon as
// sound is on, so the finish frame only starts one buffer voice. Everything is synthesized; no recorded,
// downloaded or copied samples are used, so there is nothing to license.
import { CROWD_SAMPLE_RATE } from './crowd-voice-synth.ts';
import { renderVictoryCrowd, renderVictoryCrowdNow } from './victory-crowd-render.ts';

/** Playback tuning on the SFX bus (before the master volume and limiter). */
export const FINISH_CROWD = Object.freeze({
  delay: .03, // s after the line cue, so the eruption lands with the first arpeggio note
  level: .26, // buffer gain: its loudest 400 ms then sits a few dB over the finish arpeggio
  music: Object.freeze({ ratio: .55, seconds: 4.4 }), // the race music steps back while the stands roar
  stinger: Object.freeze({ ratio: .6, settle: .08, recover: .35 }), // the crowd steps back under the victory fanfare
  warm: Object.freeze({ budgetMs: 4, gapMs: 30, maxSteps: 40 }), // idle-slice rendering
});

type Race = {
  phase?: string; mode?: string; rivals?: readonly unknown[];
  result?: { success?: boolean; position?: number; endReason?: string } | null;
} | null | undefined;

/** Only a real win at the line cheers: 1st place against rivals, not a failed run or a solo time. */
export function finishCrowdCheers(race: Race): boolean {
  const result = race?.result;
  if (race?.phase !== 'finished' || !result || result.success === false) return false;
  if (race.mode === 'endless' && result.endReason === 'collisions') return false;
  return result.position === 1 && (race.rivals?.length ?? 0) > 0;
}

type Pcm = { left: Float32Array; right: Float32Array };
let pcm: Pcm | null = null, steps: Generator<void, Pcm> | null = null, timer: ReturnType<typeof setTimeout> | 0 = 0;

/** Starts (or continues) rendering the cheer in bounded slices; a no-op once it is ready. */
export function warmVictoryCrowd(): void {
  if (pcm || timer) return;
  const { budgetMs, gapMs, maxSteps } = FINISH_CROWD.warm;
  const slice = () => {
    timer = 0;
    steps ??= renderVictoryCrowd();
    const start = performance.now();
    // The step cap keeps slices bounded where the clock is frozen (unit tests) or coarse.
    for (let n = 0; n < maxSteps && performance.now() - start < budgetMs; n++) {
      const step = steps.next();
      if (step.done) { pcm = step.value; steps = null; return; }
    }
    schedule();
  };
  // Node's timers would hold a test process open for the render; a page has no such handle.
  const schedule = () => {
    timer = setTimeout(slice, gapMs);
    (timer as { unref?: () => void }).unref?.();
  };
  schedule();
}

export const victoryCrowdReady = () => pcm !== null;

/** The rendered cheer, finishing the render at once if a race was won before the warm-up ended. */
function victoryPcm(): Pcm {
  if (pcm) return pcm;
  if (timer) clearTimeout(timer);
  timer = 0;
  if (steps) { for (;;) { const step = steps.next(); if (step.done) { pcm = step.value; break; } } }
  else pcm = renderVictoryCrowdNow();
  steps = null;
  return pcm;
}

const buffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function crowdBuffer(context: BaseAudioContext): AudioBuffer {
  let buffer = buffers.get(context);
  if (!buffer) {
    const { left, right } = victoryPcm();
    buffer = context.createBuffer(2, left.length, CROWD_SAMPLE_RATE);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
    buffers.set(context, buffer);
  }
  return buffer;
}

export type CrowdOutput = {
  context: BaseAudioContext; destination: AudioNode;
  /** The engine's voice lifecycle: counts the voice, stops it at `end` and disconnects every node when it ends. */
  track: (source: AudioBufferSourceNode, nodes: AudioNode[], end: number) => void;
};

let playing: { context: BaseAudioContext; level: AudioParam; end: number } | null = null;

/** Plays the cheer as one voice on the SFX bus; returns the seconds it lasts. */
export function playFinishCrowd({ context, destination, track }: CrowdOutput): number {
  const buffer = crowdBuffer(context), source = context.createBufferSource(), envelope = context.createGain();
  const at = context.currentTime + FINISH_CROWD.delay, seconds = buffer.length / buffer.sampleRate;
  source.buffer = buffer;
  envelope.gain.setValueAtTime(FINISH_CROWD.level, at);
  source.connect(envelope).connect(destination);
  source.start(at);
  track(source, [envelope], at + seconds);
  playing = { context, level: envelope.gain, end: at + seconds };
  return seconds;
}

/** Lowers a playing cheer under a result fanfare from `from` for `seconds`, then lets it come back. */
export function duckFinishCrowd(context: BaseAudioContext, from: number, seconds: number): void {
  if (!playing || playing.context !== context || from >= playing.end) return;
  const { ratio, settle, recover } = FINISH_CROWD.stinger;
  playing.level.setTargetAtTime(FINISH_CROWD.level * ratio, from, settle);
  playing.level.setTargetAtTime(FINISH_CROWD.level, from + seconds, recover);
}
