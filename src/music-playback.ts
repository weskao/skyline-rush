import { startTone } from './audio-tone.ts';
import { playMusicStep } from './music-arrangement.ts';
import { LOOP_STEPS, TRACKS, type MusicTrack } from './music-tracks.ts';

type Source = AudioScheduledSourceNode;
type TrackNote = (source: Source, envelope: GainNode, at: number, end: number) => void;

function createScoreSynth(context: BaseAudioContext, destination: AudioNode, noise: AudioBuffer, track: TrackNote) {
  function filter(type: BiquadFilterType, frequency: number) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.connect(destination);
    return node;
  }
  const warm = filter('lowpass', 1800), hats = filter('highpass', 7000), snares = filter('bandpass', 1800);
  function voice(type: OscillatorType, from: number, to: number, time: number, duration: number,
    volume: number, attack: number, output: AudioNode) {
    const { source, envelope } = startTone(context, type, from, to, time, duration, volume, attack, output);
    track(source, envelope, time, time + duration + .02);
  }
  function hit(output: AudioNode, time: number, duration: number, volume: number) {
    const source = context.createBufferSource(), envelope = context.createGain();
    source.buffer = noise;
    envelope.gain.setValueAtTime(volume, time);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    source.connect(envelope).connect(output);
    source.start(time, Math.random() * .5);
    track(source, envelope, time, time + duration + .02);
  }
  return (tune: MusicTrack, step: number, time: number) =>
    playMusicStep(tune, step, time, voice, hit, destination, warm, hats, snares);
}

const LOOP_SAMPLE_RATE = 44100;
const SWITCH_SECONDS = .03;

async function renderLoop(output: AudioContext, tune: MusicTrack, noise: AudioBuffer, stillWanted: () => boolean) {
  const beat = 15 / tune.bpm;
  const frameAt = (step: number) => Math.round(step * beat * LOOP_SAMPLE_RATE);
  const buffer = output.createBuffer(1, frameAt(LOOP_STEPS), LOOP_SAMPLE_RATE);
  const pcm = buffer.getChannelData(0);
  // Small graphs avoid scanning a full song's worth of inactive nodes every audio block.
  for (let first = 0; first < LOOP_STEPS; first += 64) {
    await new Promise(resolve => setTimeout(resolve, 0));
    if (!stillWanted()) return;
    const start = frameAt(first), end = frameAt(first + 64);
    const warmup = first ? start - frameAt(first - 16) : 0;
    const context = new OfflineAudioContext(1, end - start + warmup, LOOP_SAMPLE_RATE);
    const schedule = createScoreSynth(context, context.destination, noise, (source, _, __, at) => source.stop(at));
    // Render the preceding bar before copying so filters and note tails survive each cut.
    for (let step = first - (first ? 16 : 0); step < first + 64; step++) {
      schedule(tune, step, (frameAt(step) - start + warmup) / LOOP_SAMPLE_RATE);
    }
    const segment = await context.startRendering();
    if (!stillWanted()) return;
    pcm.set(segment.getChannelData(0).subarray(warmup), start);
  }
  // Short fades prevent a click from the final drum/filter tail wrapping to the quiet first sample.
  const fadeSamples = Math.round(LOOP_SAMPLE_RATE * .005);
  for (let sample = 0; sample < fadeSamples; sample++) {
    const gain = sample / fadeSamples;
    pcm[sample] *= gain;
    pcm[pcm.length - 1 - sample] *= gain;
  }
  return buffer;
}

export function createMusicPlayback(context: AudioContext, destination: GainNode, noise: AudioBuffer) {
  const notes = new Map<Source, number>();
  const buffers = new Map<string, AudioBuffer>();
  const scheduleStep = createScoreSynth(context, destination, noise, (source, envelope, at, end) => {
    notes.set(source, at);
    source.onended = () => { notes.delete(source); source.disconnect(); envelope.disconnect(); };
    source.stop(end);
  });
  let song: string | null = null;
  let step = 0, nextStep = 0, rate = 1;
  let loop: { source: AudioBufferSourceNode; level: GainNode } | undefined;
  let preparing = false, failed: string | undefined;

  function cutNotes(release: boolean) {
    const now = context.currentTime;
    for (const [note, at] of notes) {
      if (at > now || release) {
        note.stop(at > now ? undefined : now + 2 * SWITCH_SECONDS);
        notes.delete(note);
      }
    }
  }

  function select(name: string | null, release = false) {
    if (name === song) return;
    cutNotes(release || !name);
    if (loop) {
      const now = context.currentTime;
      loop.level.gain.cancelScheduledValues(now);
      loop.level.gain.setTargetAtTime(0, now, SWITCH_SECONDS / 3);
      loop.source.stop(now + 2 * SWITCH_SECONDS);
      loop = undefined;
    }
    song = name;
    step = nextStep = 0;
    failed = undefined;
  }

  function startLoop(buffer: AudioBuffer, name: string) {
    const source = context.createBufferSource(), level = context.createGain();
    const when = context.currentTime + SWITCH_SECONDS;
    const position = nextStep ? step + (when - nextStep) * rate * TRACKS[name].bpm / 15 : 0;
    const offset = ((position % LOOP_STEPS + LOOP_STEPS) % LOOP_STEPS) * buffer.duration / LOOP_STEPS;
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    level.gain.setValueAtTime(0, when);
    level.gain.linearRampToValueAtTime(1, when + SWITCH_SECONDS);
    source.connect(level).connect(destination);
    source.onended = () => { source.disconnect(); level.disconnect(); };
    source.start(when, offset);
    cutNotes(true);
    loop = { source, level };
    // Keep the two most recently played buffers. No per-track accumulation across a long session.
    buffers.delete(name);
    buffers.set(name, buffer);
    if (buffers.size > 2) buffers.delete(buffers.keys().next().value!);
  }

  function prepare() {
    if (!song || loop || preparing || failed === song || typeof OfflineAudioContext === 'undefined') return;
    const name = song;
    preparing = true;
    void renderLoop(context, TRACKS[name], noise, () => song === name).then(buffer => {
      if (buffer && song === name) startLoop(buffer, name);
    }).catch(() => { failed = name; }).finally(() => {
      preparing = false;
      if (song !== name) prepare();
    });
  }

  function schedule(ahead = 3, tempo = 1) {
    if (!song) return;
    const target = Math.round(tempo * 100) / 100;
    if (loop) {
      if (target !== rate) {
        rate = target;
        loop.source.playbackRate.setTargetAtTime(rate, context.currentTime, .08);
      }
      return;
    }
    rate = target;
    const cached = buffers.get(song);
    if (cached) { startLoop(cached, song); return; }
    // Queue the first notes before starting any offline graph construction.
    const now = context.currentTime, tune = TRACKS[song];
    for (nextStep = Math.max(nextStep, now + SWITCH_SECONDS); nextStep < now + ahead;
      nextStep += 15 / (tune.bpm * tempo), step = (step + 1) % LOOP_STEPS) {
      scheduleStep(tune, step, nextStep);
    }
    prepare();
  }

  return { select, schedule };
}
