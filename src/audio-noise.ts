/** One second of white noise: the shared source of every noise voice and burst. */
export function createNoiseBuffer(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createLoopingNoiseGain(
  context: AudioContext, buffer: AudioBuffer, output: AudioNode, frequency: number, type: BiquadFilterType,
) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const band = context.createBiquadFilter();
  band.type = type;
  band.frequency.value = frequency;
  band.Q.value = 0.6;
  const level = context.createGain();
  level.gain.value = 0;
  source.connect(band).connect(level).connect(output);
  source.start();
  return level;
}

/** Rolling noise with repeating axle pairs; seamless two-second loop, generated once per context. */
export function createRailBuffer(context: AudioContext) {
  const rate = context.sampleRate, buffer = context.createBuffer(1, rate * 2, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = (i / rate) % .5;
    const pulse = Math.exp(-t * 55) + .75 * Math.exp(-((t + .5 - .09) % .5) * 65);
    data[i] = (Math.random() * 2 - 1) * (.32 + .53 * pulse);
  }
  return buffer;
}

/** Two persistent voices: rolling body rumble and brighter wheel/rail texture. */
export function createTrainNoise(context: AudioContext, buffer: AudioBuffer, output: AudioNode) {
  // Stereo is optional on older audio implementations; mono still retains the distance mix.
  const pan = context.createStereoPanner?.();
  if (pan) pan.connect(output);
  const rumble = createLoopingNoiseGain(context, buffer, pan ?? output, 320, 'bandpass');
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), rail = context.createGain();
  source.buffer = createRailBuffer(context); source.loop = true;
  filter.type = 'bandpass'; filter.frequency.value = 500; filter.Q.value = .8;
  rail.gain.value = 0;
  source.connect(filter).connect(rail).connect(pan ?? output);
  source.start();
  return { rumble, rail, filter, source, pan };
}
