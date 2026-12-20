// The grandstand crowd of the race-start call (src/race-start-audio.ts), rendered into the shared stereo mix
// with a send to the stadium acoustics. Pure Float32Array synthesis; every function is one bounded render step.
import { START_SAMPLE_RATE as SR, bandpass, noiseSource } from './race-start-dsp.ts';

export type Mix = { left: Float32Array; right: Float32Array; send: Float32Array };
export type Crowd = { from: number; to: number; roar: number };

const CROWD_LEVEL = .055;
const TAU = 2 * Math.PI;

const fadeInOut = (t: number, seconds: number, attack: number, release: number) =>
  Math.max(0, Math.min(1, t / attack, (seconds - t) / release));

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
