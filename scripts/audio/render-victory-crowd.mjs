// Renders the victory cheer to WAV for listening and spectrum checks, exactly as the game renders it.
//   node scripts/audio/render-victory-crowd.mjs <out-dir>
// Writes victory-crowd.wav (the buffer alone) and victory-crowd-in-game.wav (the finish arpeggio, the cheer at its
// playback level, and the victory fanfare ducking it 2 s later, as on a race win).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderVictoryCrowdNow } from '../../src/victory-crowd-render.ts';
import { CROWD_SAMPLE_RATE as RATE } from '../../src/crowd-voice-synth.ts';
import { FINISH_CROWD } from '../../src/finish-crowd-audio.ts';
import { FEEDBACK_SOUNDS } from '../../src/feedback-sounds.ts';

const out = process.argv[2] ?? 'victory-crowd-preview';
mkdirSync(out, { recursive: true });

function wav(path, left, right) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write('RIFF', 0); data.writeUInt32LE(36 + left.length * 4, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36);
  data.writeUInt32LE(left.length * 4, 40);
  const pcm = value => Math.round(Math.max(-1, Math.min(1, value)) * 32767);
  for (let i = 0; i < left.length; i++) { data.writeInt16LE(pcm(left[i]), 44 + i * 4); data.writeInt16LE(pcm(right[i]), 46 + i * 4); }
  writeFileSync(path, data);
}

// The engine's sine cue: linear attack, optional hold, exponential release to 0.0001 (src/audio-tone.ts).
function addTone(left, right, from, to, duration, at, volume, hold = 0, gain = 1) {
  const start = Math.round(at * RATE), count = Math.round(duration * RATE);
  let phase = 0;
  for (let i = 0; i < count && start + i < left.length; i++) {
    const t = i / RATE, frequency = from * (to / from) ** (t / duration);
    phase += frequency / RATE;
    const envelope = t < .008 ? volume * t / .008 : t < hold ? volume
      : volume * (.0001 / volume) ** ((t - Math.max(.008, hold)) / (duration - Math.max(.008, hold)));
    const value = Math.sin(2 * Math.PI * phase) * envelope * gain;
    left[start + i] += value; right[start + i] += value;
  }
}

const crowd = renderVictoryCrowdNow();
wav(join(out, 'victory-crowd.wav'), crowd.left, crowd.right);

const fanfareAt = 2, length = crowd.left.length + Math.round(FINISH_CROWD.delay * RATE);
const left = new Float32Array(length), right = new Float32Array(length), offset = Math.round(FINISH_CROWD.delay * RATE);
const fanfare = FEEDBACK_SOUNDS.victory, fanfareEnd = fanfareAt + Math.max(...fanfare.map(([, , d, delay]) => d + delay));
for (let i = 0; i < crowd.left.length; i++) {
  const t = (i + offset) / RATE, ducked = t >= fanfareAt && t < fanfareEnd + .4;
  const gain = FINISH_CROWD.level * (ducked ? FINISH_CROWD.stinger.ratio : 1);
  left[i + offset] += crowd.left[i] * gain; right[i + offset] += crowd.right[i] * gain;
}
[523, 659, 784, 1047].forEach((pitch, i) => addTone(left, right, pitch, pitch, .35, i * .13, .045));
for (const [from, to, duration, delay, volume, , hold] of fanfare) addTone(left, right, from, to, duration, fanfareAt + delay, volume, hold);
// Preview loudness only: the game's master volume and limiter set the real level.
let peak = 0;
for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
for (let i = 0; i < length; i++) { left[i] *= .9 / peak; right[i] *= .9 / peak; }
wav(join(out, 'victory-crowd-in-game.wav'), left, right);
console.log(`wrote ${out}/victory-crowd.wav and ${out}/victory-crowd-in-game.wav`);
