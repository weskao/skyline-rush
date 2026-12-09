import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';

// Native Web Audio rendering, not a playback-device or subjective listening test. No WebGL scene is
// needed here: the actual race-derived mixer and train graph render stereo PCM in Chromium.
test('Tokyo train audio is spatial, attenuated by distance and fades to silence when paused', async ({ page, gameplayURL }) => {
  const url = new URL('audio-verification', gameplayURL).href;
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Audio verification</title>' }));
  await page.goto(url);
  const levels = await page.evaluate(async () => {
    const { createNoiseBuffer, createTrainNoise } = await import('/src/audio-noise.ts');
    const { createParamMixer, writeEngineParams } = await import('/src/audio-engine-mix.ts');
    const { TOKYO_TRAIN, tokyoRailLateral } = await import('/src/tokyo-layout.ts');
    const { tokyoTrainState } = await import('/src/tokyo-train-motion.ts');
    const sampleRate = 48000, seconds = 4;
    const context = new OfflineAudioContext(2, sampleRate * seconds, sampleRate);
    const train = createTrainNoise(context, createNoiseBuffer(context), context.destination);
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
    return Array.from({ length: seconds }, (_, i) => [0, 1].map(channel => {
      const data = pcm.getChannelData(channel);
      let power = 0;
      const from = Math.floor((i + .8) * sampleRate), to = Math.floor((i + .98) * sampleRate);
      for (let j = from; j < to; j++) power += data[j] ** 2;
      return Math.sqrt(power / (to - from));
    }));
  });
  const [left, right, far, quiet] = levels;
  expect(left[0]).toBeGreaterThan(.001);
  expect(left[0]).toBeGreaterThan(left[1] * 2);
  expect(right[1]).toBeGreaterThan(right[0] * 2);
  expect(Math.hypot(...far)).toBeLessThan(Math.hypot(...right) * .25);
  expect(Math.hypot(...quiet)).toBeLessThan(Math.hypot(...right) * .01);
});
