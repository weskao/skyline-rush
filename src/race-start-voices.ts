// Voices of the race-start call (src/race-start-audio.ts), each rendered into a shared stereo mix with a send
// to the stadium acoustics. Pure Float32Array synthesis; every function is one bounded render step.
import { START_SAMPLE_RATE as SR, bandpass, noiseSource, onePole, readTable, softSaturate, wavetable } from './race-start-dsp.ts';

export type Mix = { left: Float32Array; right: Float32Array; send: Float32Array };
export type EngineKey = readonly [seconds: number, rpm: number, throttle: number];
export type Engine = { keys: readonly EngineKey[]; pan: readonly [number, number]; distance: readonly [number, number] };
export type Signal = { hz: number; hold: number; level: number; under: number };
export type Crowd = { from: number; to: number; roar: number };

// Start-light PA horn: bright, slightly nasal partials, then a little horn-driver compression.
const PA_TONE = wavetable([1, .48, .36, .2, .15, .08, .06, .03]);
// Firing-order engine partials (V8: four pulses per crank revolution); grit is added by saturation.
const ENGINE_TONE = wavetable([1, .62, .5, .34, .28, .2, .15, .11, .08, .06, .04, .03]);
const RELAY_LEVEL = .04, CROWD_LEVEL = .055, ENGINE_LEVEL = .055;
const TAU = 2 * Math.PI;

const panGains = (pan: number) => [Math.sqrt((1 - pan) / 2), Math.sqrt((1 + pan) / 2)] as const;
const fadeInOut = (t: number, seconds: number, attack: number, release: number) =>
  Math.max(0, Math.min(1, t / attack, (seconds - t) / release));

/** Two PA stacks a few metres apart: a hair of detune and delay gives the call its width. */
export function addSignal({ hz, hold, level, under }: Signal, { left, right, send }: Mix): void {
  const release = .045, count = Math.min(left.length, Math.ceil((hold + release * 6) * SR)), lag = Math.round(.0006 * SR);
  const stepLeft = hz * 1.0015 / SR, stepRight = hz * .9985 / SR, horn = onePole(6500); // horn drivers roll off the top
  let l = 0, r = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SR;
    const envelope = (t < .004 ? t / .004 : t < hold ? 1 : Math.exp((hold - t) / release)) * level;
    const phaseLeft = i * stepLeft, phaseRight = i * stepRight;
    l += (softSaturate(1.4 * (readTable(PA_TONE, phaseLeft) + under * readTable(PA_TONE, phaseLeft / 2))) * envelope - l) * horn;
    r += (softSaturate(1.4 * (readTable(PA_TONE, phaseRight) + under * readTable(PA_TONE, phaseRight / 2))) * envelope - r) * horn;
    left[i] = left[i]! + l;
    if (i + lag < right.length) right[i + lag] = right[i + lag]! + r;
    send[i] = send[i]! + (l + r) * .5;
  }
}

/** The light gantry's relay: a dry click over a short body thunk as each light comes on. */
export function addRelay({ left, right }: Mix): void {
  const noise = noiseSource(97);
  let phase = 0, previous = 0;
  for (let i = 0; i < Math.round(.06 * SR); i++) {
    const t = i / SR, white = noise();
    phase += (150 - 1100 * t) / SR;
    const click = (white - previous) * Math.exp(-t / .004) * .6;
    previous = white;
    const sample = (click + Math.sin(TAU * phase) * Math.exp(-t / .018)) * RELAY_LEVEL;
    left[i] = left[i]! + sample; right[i] = right[i]! + sample;
  }
}

/**
 * Grandstand texture shared by every cue, rendered once: a chest-voice body band, a shouted presence band
 * (the cheer adds a brighter shout band) and a slowly drifting swell, decorrelated left and right.
 */
export function renderCrowdChannel(seed: number, seconds: number, shoutWeight: number): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * SR));
  const noise = noiseSource(seed), body = bandpass(480, .8), presence = bandpass(1500, 1.2), shout = bandpass(2400, 1.6);
  let swell = 1;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if ((i & 63) === 0) swell = 1 + .3 * Math.sin(TAU * .53 * t + seed) + .18 * Math.sin(TAU * 1.9 * t + seed * 2) + .1 * Math.sin(TAU * 4.3 * t + seed);
    const white = noise();
    out[i] = (body(white) + presence(white) * .45 + (shoutWeight ? shout(white) * shoutWeight : 0)) * swell;
  }
  return out;
}

/** Applies a cue's crowd level over the shared texture: rising with each count, erupting just after GO. */
export function addCrowd({ from, to, roar }: Crowd, { left, right, send }: Mix, [textureLeft, textureRight]: readonly Float32Array[], seconds: number): void {
  for (let i = 0; i < left.length; i++) {
    const t = i / SR;
    const level = ((from + (to - from) * t / seconds) * fadeInOut(t, seconds, .25, .4) + (roar ? crowdRoar(t, roar, seconds) : 0)) * CROWD_LEVEL;
    const l = textureLeft![i]! * level, r = textureRight![i]! * level;
    left[i] = left[i]! + l; right[i] = right[i]! + r;
    send[i] = send[i]! + (l + r) * .15;
  }
}
/** The stands react a beat after the lights go out with one short burst that is gone as GO rings out. */
function crowdRoar(t: number, peak: number, seconds: number): number {
  const rise = Math.max(0, Math.min(1, (t - .1) / .25)), shaped = rise * rise * (3 - 2 * rise);
  const settle = t < .45 ? 1 : Math.exp(-(t - .45) / .18);
  return peak * shaped * settle * fadeInOut(t, seconds, .01, .3);
}

function engineState(keys: readonly EngineKey[], t: number): readonly [number, number] {
  let index = 1;
  while (index < keys.length - 1 && keys[index]![0] < t) index++;
  const [t0, rpm0, throttle0] = keys[index - 1]!, [t1, rpm1, throttle1] = keys[index]!;
  const x = Math.max(0, Math.min(1, (t - t0) / Math.max(1e-6, t1 - t0)));
  return [rpm0 + (rpm1 - rpm0) * x, throttle0 + (throttle1 - throttle0) * x];
}

/** One rival engine: firing-rate partials with uneven pulses, intake rasp on throttle, distance low-pass. */
export function addEngine({ keys, pan, distance }: Engine, { left, right, send }: Mix, seed: number): void {
  const noise = noiseSource(seed), rasp = bandpass(1400, .8), length = left.length, seconds = length / SR;
  let phase = 0, smooth = 0, k = 0, step = 0, drive = 0, raspLevel = 0, gain = 0, gainLeft = 0, gainRight = 0;
  for (let i = 0; i < length; i++) {
    if ((i & 31) === 0) {
      const t = i / SR, progress = t / seconds, [rpm, throttle] = engineState(keys, t);
      const far = distance[0] + (distance[1] - distance[0]) * progress, [panLeft, panRight] = panGains(pan[0] + (pan[1] - pan[0]) * progress);
      step = rpm / 15 / SR; drive = 1.2 + 1.4 * throttle; raspLevel = throttle * .9;
      k = onePole(700 + 5600 * (1 - far) * (.35 + .65 * throttle));
      gain = ENGINE_LEVEL * (1 - .55 * far) * (.3 + .7 * throttle) * fadeInOut(t, seconds, .08, .2);
      gainLeft = gain * panLeft; gainRight = gain * panRight;
    }
    phase += step;
    const pulse = readTable(ENGINE_TONE, phase) * (.78 + .22 * readTable(ENGINE_TONE, phase * .25));
    smooth += (softSaturate(pulse * drive) + rasp(noise()) * raspLevel - smooth) * k;
    left[i] = left[i]! + smooth * gainLeft;
    right[i] = right[i]! + smooth * gainRight;
    send[i] = send[i]! + smooth * gain * .3;
  }
}

/** GO only: rear tyres chirping at the clutch drop and a low body thump under the call. */
export function addLaunchContact({ left, right }: Mix): void {
  const noise = noiseSource(41), squealLeft = bandpass(2700, 5), squealRight = bandpass(3300, 6);
  for (let i = 0; i < Math.round(.5 * SR); i++) {
    const t = i / SR, grip = .6 + .4 * Math.sin(TAU * 31 * t);
    const envelope = Math.min(1, t / .015) * Math.exp(-t / .16) * .18, white = noise();
    const thump = Math.sin(TAU * (62 * t - 20 * t * t)) * Math.exp(-t / .12) * .07;
    left[i] = left[i]! + squealLeft(white) * grip * envelope + thump;
    right[i] = right[i]! + squealRight(white) * grip * envelope + thump;
  }
}
