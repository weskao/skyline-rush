// Orchestral voices of the race-start call (src/race-start-audio.ts): a struck bell that carries the timing
// pitch, a brass-and-strings stab under it, a timpani hit, and a crash cymbal on GO. All original synthesis
// into the shared stereo mix with a send to the stadium acoustics; each function is one bounded render step.
import { START_SAMPLE_RATE as SR, bandpass, noiseSource, onePole, readTable, wavetable } from './race-start-dsp.ts';
import type { Mix } from './race-start-voices.ts';

export type Bell = { hz: number; decay: number; level: number };
export type Stab = { notes: readonly number[]; hold: number; level: number };
export type Drum = { hz: number; decay: number; level: number };
const TAU = 2 * Math.PI;
// Band-limited sawtooth (20 partials): the raw reed/bow source that the brass and string filters shape.
const SAW = wavetable(Array.from({ length: 20 }, (_, h) => 1 / (h + 1)));

function add({ left, right, send }: Mix, i: number, l: number, r: number, wet: number): void {
  if (i >= left.length) return;
  left[i] = left[i]! + l; right[i] = right[i]! + r;
  send[i] = send[i]! + (l + r) * wet;
}

/**
 * Struck bell (two-operator FM, inharmonic 3.5:1 ratio): a bright metallic strike that settles onto a pure
 * pitch, so the count reads like a timing beep but sounds like an instrument.
 */
export function addBell({ hz, decay, level }: Bell, mix: Mix): void {
  const count = Math.min(mix.left.length, Math.ceil(decay * 7 * SR));
  for (let i = 0; i < count; i++) {
    const t = i / SR, index = 2.4 * Math.exp(-t / .06) + .25, modulator = index * Math.sin(TAU * hz * 3.5 * t);
    const envelope = Math.min(1, t / .002) * Math.exp(-t / decay) * level;
    add(mix, i, Math.sin(TAU * hz * 1.0008 * t + modulator) * envelope, Math.sin(TAU * hz * .9992 * t + modulator) * envelope, .55);
  }
}

/**
 * Ensemble stab on a chord: brass (two detuned saws through a fast-opening "blat" filter) and strings (three
 * wider-detuned saws, softer attack), spread across the stereo field note by note.
 */
export function addStab({ notes, hold, level }: Stab, mix: Mix): void {
  const release = .09, count = Math.min(mix.left.length, Math.ceil((hold + release * 5) * SR));
  notes.forEach((hz, note) => {
    const pan = notes.length > 1 ? note / (notes.length - 1) * 1.2 - .6 : 0;
    const gainLeft = Math.sqrt((1 - pan) / 2) * level, gainRight = Math.sqrt((1 + pan) / 2) * level;
    let brass1 = 0, brass2 = 0, strings1 = 0, k = 0;
    for (let i = 0; i < count; i++) {
      const t = i / SR, vibrato = 1 + .002 * Math.sin(TAU * 5.5 * t);
      if ((i & 15) === 0) k = onePole(500 + 4200 * Math.min(1, t / .025) * (.45 + .55 * Math.exp(-t / .12)));
      const brass = readTable(SAW, hz * 1.003 * vibrato * t) + readTable(SAW, hz * .997 * vibrato * t);
      brass1 += (brass - brass1) * k; brass2 += (brass1 - brass2) * k;
      const strings = readTable(SAW, hz * 1.006 * t) + readTable(SAW, hz * t + .31) + readTable(SAW, hz * .994 * t + .62);
      strings1 += (strings - strings1) * .35;
      const gate = t < hold ? 1 : Math.exp((hold - t) / release);
      const sample = (brass2 * .5 * Math.min(1, t / .012) + strings1 * .22 * Math.min(1, t / .03)) * gate;
      add(mix, i, sample * gainLeft, sample * gainRight, .45);
    }
  });
}

/** Timpani: a pitched membrane that drops onto its note, a second mode a fifth up, and a felt-mallet thud. */
export function addTimpani({ hz, decay, level }: Drum, mix: Mix): void {
  const noise = noiseSource(73), skin = bandpass(240, 1.2), count = Math.min(mix.left.length, Math.ceil(decay * 6 * SR));
  let phase = 0, overtone = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SR, pitch = hz * (1 + .35 * Math.exp(-t / .03));
    phase += pitch / SR; overtone += pitch * 1.5 / SR;
    const body = Math.sin(TAU * phase) * Math.exp(-t / decay) + .35 * Math.sin(TAU * overtone) * Math.exp(-t / (decay * .5));
    const sample = (body + skin(noise()) * 2.2 * Math.exp(-t / .025)) * Math.min(1, t / .003) * level;
    add(mix, i, sample, sample, .1); // low end stays mostly dry, so the hall does not boom
  }
}

/** Crash cymbal for GO: bright shimmering noise with a fast decay so it never outlasts the call. */
export function addCymbal(level: number, mix: Mix): void {
  const channels = [[0, 61], [1, 89]] as const;
  for (const [side, seed] of channels) {
    const noise = noiseSource(seed), shimmer = bandpass(7200, .7), body = bandpass(3800, 1.1);
    const count = Math.min(mix.left.length, Math.ceil(.9 * SR));
    for (let i = 0; i < count; i++) {
      const t = i / SR, white = noise();
      const sample = (shimmer(white) + body(white) * .5) * Math.min(1, t / .002) * Math.exp(-t / .22) * level;
      if (side === 0) add(mix, i, sample, 0, .4); else add(mix, i, 0, sample, .4);
    }
  }
}
