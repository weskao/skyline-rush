/** One second of white noise: the shared source of every noise voice and burst. */
export function createNoiseBuffer(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createLoopingNoiseGain(
  context: BaseAudioContext, buffer: AudioBuffer, output: AudioNode, frequency: number, type: BiquadFilterType,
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
