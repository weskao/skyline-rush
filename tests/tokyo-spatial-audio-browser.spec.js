import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';

// Native Web Audio rendering, not a playback-device or subjective listening test. No WebGL scene is
// needed here: the actual race-derived mixer and train graph render stereo PCM in Chromium.
test('Tokyo train audio is spatial, attenuated by distance and fades to silence when paused', async ({ page, gameplayURL }) => {
  const url = new URL('audio-verification', gameplayURL).href;
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Audio verification</title>' }));
  await page.goto(url);
  const levels = await page.evaluate(async () => {
    const { createNoiseBuffer } = await import('/src/audio-noise.ts');
    const { createTrainVoice } = await import('/src/tokyo-train-voice.ts');
    const { createParamMixer, writeEngineParams } = await import('/src/audio-engine-mix.ts');
    const { TOKYO_TRAIN, tokyoRailLateral } = await import('/src/tokyo-layout.ts');
    const { tokyoTrainState } = await import('/src/tokyo-train-motion.ts');
    const sampleRate = 48000, seconds = 4;
    const context = new OfflineAudioContext(2, sampleRate * seconds, sampleRate);
    const train = createTrainVoice(context, createNoiseBuffer(context), context.destination);
    const nodes = {
      oscillator: context.createOscillator(), filter: context.createBiquadFilter(),
      gain: context.createGain(), thrustGain: context.createGain(), windGain: context.createGain(),
      skidGain: context.createGain(), train, music: context.createGain(),
    };
    const seed = 7, distance = 5090;
    let start = 0, pass;
    while (!(pass = tokyoTrainState(seed, start)) && start < 60) start += .5;
    if (!pass) throw new Error('No scheduled train');
    const elapsed = start + (distance - (pass.head + pass.tail) / 2) / pass.speed;
    const player = { distance, x: 0, altitude: TOKYO_TRAIN.height + 1.8, speed: 0 };
    const race = { trackId: 'tokyo', layoutSeed: seed, elapsed, phase: 'racing', player };
    const mixer = createParamMixer();
    for (const [time, offset, phase] of [[0, 12, 'racing'], [1, -12, 'racing'], [2, 200, 'racing'], [3, 12, 'paused']]) {
      player.x = tokyoRailLateral(distance) + offset;
      race.phase = phase;
      writeEngineParams(mixer, nodes, player, phase === 'racing', false, 0, 0, time, race);
    }
    const pcm = await context.startRendering();
    const [l, r] = [pcm.getChannelData(0), pcm.getChannelData(1)];
    return Array.from({ length: seconds }, (_, i) => {
      const from = Math.floor((i + .8) * sampleRate), to = Math.floor((i + .98) * sampleRate);
      const rms = (data, high) => { let p = 0; for (let j = from; j < to; j++) p += (high ? data[j] - data[j - 1] : data[j]) ** 2; return Math.sqrt(p / (to - from)); };
      // Interaural lag (samples, ±1 ms): positive when the left ear hears it first.
      let lag = 0, best = -Infinity;
      for (let k = -48; k <= 48; k++) { let c = 0; for (let j = from + 48; j < to - 48; j++) c += l[j] * r[j + k]; if (c > best) { best = c; lag = k; } }
      return { broad: [rms(l), rms(r)], high: [rms(l, true), rms(r, true)], lag };
    });
  });
  const [left, right, far, quiet] = levels;
  expect(left.broad[0]).toBeGreaterThan(.001);
  // HRTF localizes as a head does: the near ear is louder overall, much louder in the highs (rail texture), and
  // hears it first. Low rumble wraps round the head, so the broadband difference is smaller than an equal-power pan's.
  expect(left.broad[0]).toBeGreaterThan(left.broad[1] * 1.2);
  expect(right.broad[1]).toBeGreaterThan(right.broad[0] * 1.2);
  expect(left.high[0]).toBeGreaterThan(left.high[1] * 2);
  expect(right.high[1]).toBeGreaterThan(right.high[0] * 2);
  expect(left.lag).toBeGreaterThan(0);
  expect(right.lag).toBeLessThan(0);
  expect(Math.hypot(...far.broad)).toBeLessThan(Math.hypot(...right.broad) * .25);
  expect(Math.hypot(...quiet.broad)).toBeLessThan(Math.hypot(...right.broad) * .01);
});
