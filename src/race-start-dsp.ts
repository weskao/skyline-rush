// Small offline DSP kit for the race-start call (src/race-start-audio.ts). Everything renders into plain
// Float32Arrays once per page; nothing here touches the Web Audio graph or allocates per frame.

export const START_SAMPLE_RATE = 32000;
const TABLE_SIZE = 2048;
const TAU = 2 * Math.PI;

/** One band-limited single-cycle waveform from harmonic amplitudes (index 0 = fundamental). */
export function wavetable(harmonics: readonly number[]): Float32Array {
  const table = new Float32Array(TABLE_SIZE + 1);
  let peak = 0;
  for (let i = 0; i < TABLE_SIZE; i++) {
    let sample = 0;
    harmonics.forEach((amplitude, h) => { sample += amplitude * Math.sin(TAU * (h + 1) * i / TABLE_SIZE); });
    table[i] = sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  for (let i = 0; i < TABLE_SIZE; i++) table[i]! /= peak;
  table[TABLE_SIZE] = table[0]!;
  return table;
}

/** Linear-interpolated table read; phase is in cycles (any non-negative value). */
export function readTable(table: Float32Array, phase: number): number {
  const position = (phase - Math.floor(phase)) * TABLE_SIZE;
  const index = position | 0;
  return table[index]! + (table[index + 1]! - table[index]!) * (position - index);
}

/** Deterministic white noise in [-1, 1): the same seed always renders the same call. */
export function noiseSource(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

/** RBJ band-pass (constant 0 dB peak) as a stateful per-sample function. */
export function bandpass(frequency: number, q: number): (input: number) => number {
  const w = TAU * frequency / START_SAMPLE_RATE, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const b0 = alpha / a0, b2 = -alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return input => {
    const output = b0 * input + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = input; y2 = y1; y1 = output;
    return output;
  };
}

/** Cheap tanh-like saturation (Padé), exact enough for horn and engine drive; clamps beyond ±3. */
export function softSaturate(x: number): number {
  if (x <= -3) return -1;
  if (x >= 3) return 1;
  const square = x * x;
  return x * (27 + square) / (27 + 9 * square);
}

/** One-pole low-pass coefficient for a cutoff in Hz. */
export const onePole = (frequency: number) => 1 - Math.exp(-TAU * frequency / START_SAMPLE_RATE);

/** Grandstand slap-back: lowpassed reflections off the stands, left and right at different distances. */
export function addReflections(send: Float32Array, left: Float32Array, right: Float32Array): void {
  const taps = [[.128, .24, 1, .35], [.176, .2, .3, 1], [.311, .09, .7, .6]] as const;
  const k = onePole(3200);
  for (const [delay, gain, toLeft, toRight] of taps) {
    const offset = Math.round(delay * START_SAMPLE_RATE);
    let filtered = 0;
    for (let i = offset; i < left.length; i++) {
      filtered += (send[i - offset]! - filtered) * k;
      left[i] = left[i]! + filtered * gain * toLeft;
      right[i] = right[i]! + filtered * gain * toRight;
    }
  }
}

/** Freeverb-style open-air hall for one side: four damped combs and two all-passes, ~1.2 s tail. */
export function addHallSide(send: Float32Array, out: Float32Array, spreadMs: number, wet: number): void {
  const lines = [25.3, 26.9, 28.9, 30.7].map(ms => ({ buffer: new Float32Array(Math.round((ms + spreadMs) * START_SAMPLE_RATE / 1000)), index: 0, store: 0 }));
  const passes = [5.0, 1.7].map(ms => ({ buffer: new Float32Array(Math.round((ms + spreadMs) * START_SAMPLE_RATE / 1000)), index: 0 }));
  for (let i = 0; i < out.length; i++) {
    const input = send[i]! * .05;
    let sum = 0;
    for (const line of lines) {
      const delayed = line.buffer[line.index]!;
      line.store = delayed * .75 + line.store * .25; // high frequencies die first, as in open air
      line.buffer[line.index] = input + line.store * .84;
      if (++line.index === line.buffer.length) line.index = 0;
      sum += delayed;
    }
    for (const pass of passes) {
      const delayed = pass.buffer[pass.index]!;
      pass.buffer[pass.index] = sum + delayed * .5;
      if (++pass.index === pass.buffer.length) pass.index = 0;
      sum = delayed - sum;
    }
    out[i] = out[i]! + sum * wet;
  }
}

/** Gentle ceiling above `knee` (never past `ceiling`) and a short fade so the buffer ends on silence. */
export function limitAndFade(left: Float32Array, right: Float32Array, knee: number, ceiling: number): void {
  const room = ceiling - knee, fade = Math.round(.04 * START_SAMPLE_RATE);
  const limit = (x: number) => {
    const size = Math.abs(x);
    return size <= knee ? x : Math.sign(x) * (knee + room * softSaturate((size - knee) / room));
  };
  for (let i = 0; i < left.length; i++) {
    const tail = Math.min(1, (left.length - 1 - i) / fade);
    left[i] = limit(left[i]!) * tail; right[i] = limit(right[i]!) * tail;
  }
}
