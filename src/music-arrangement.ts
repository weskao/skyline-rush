import { TRACKS, pitch, type MusicTrack } from './music-tracks.ts';

type Voice = (type: OscillatorType, from: number, to: number, time: number, duration: number,
  volume: number, attack: number, destination: AudioNode, cue: boolean) => void;
type Hit = (destination: AudioNode, time: number, duration: number, volume: number) => void;

// Choose the instruments and their notes for one sixteenth step. The caller owns
// the audio buses, node lifetime and advancing the scheduling clock.
export function playMusicStep(tune: MusicTrack, index: number, time: number, voice: Voice, hit: Hit,
  music: AudioNode, warm: AudioNode, hats: AudioNode, snares: AudioNode) {
  const bar = Math.floor(index / 16), beat = index % 16, chord = tune.chords[bar % tune.chords.length], sixteenth = 15 / tune.bpm;
  const tokyo = tune === TRACKS.tokyo;
  const note = (type: OscillatorType, midi: number, length: number, volume: number, attack: number, destination = music) => voice(type, pitch(midi), pitch(midi), time, sixteenth * length, volume, attack, destination, false);
  if (beat === 0) chord.slice(1).forEach(midi => note('triangle', midi, 16, 0.022, 0.4));
  if (beat % (tokyo && bar >= 16 && bar < 24 ? 2 : tune.arp) === 0) note(tokyo && beat % 4 !== 0 ? 'triangle' : 'square', chord[1 + (beat / tune.arp) % 3] + 12, tokyo ? .85 : 1.5, 0.012, 0.005);
  if (bar >= tune.enter.bass && tune.bass.includes(beat)) note('sawtooth', chord[0], 1.8, 0.05, 0.01, warm);
  const lead = beat % 2 === 0 && bar >= tune.enter.lead && tune.lead[(bar % tune.chords.length) * 8 + beat / 2];
  if (lead) note(tokyo && bar >= 16 && bar < 24 ? 'triangle' : 'square', lead, tokyo && beat % 4 !== 0 ? 1.6 : 3, 0.02, tokyo ? .008 : .02, warm);
  if (bar < tune.enter.drums) return;
  if (beat % 4 === 0) voice('sine', tokyo && (beat === 0 || beat === 12) ? 190 : 140, 45, time, 0.22, 0.18, 0.004, music, false);
  if (beat === 4 || beat === 12) hit(snares, time, 0.14, 0.07);
  if (beat % 4 === 2) hit(hats, time, 0.045, 0.03);
}
