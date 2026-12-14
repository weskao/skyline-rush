export function startTone(context: BaseAudioContext, type: OscillatorType, frequency: number, endFrequency: number,
  time: number, duration: number, volume: number, attack: number, destination: AudioNode) {
  const source = context.createOscillator();
  const envelope = context.createGain();
  source.type = type;
  source.frequency.setValueAtTime(frequency, time);
  source.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(volume, time + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  source.connect(envelope).connect(destination);
  source.start(time);
  return { source, envelope };
}
