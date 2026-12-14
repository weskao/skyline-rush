import { expect, gotoHome, test, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { installMusicProbe } from './helpers/music-probe.js';
import { LOOP_STEPS, TRACKS } from '../src/music-tracks.ts';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block',
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] } });

async function installMeter(page) {
  await page.evaluate(async () => {
    const context = window.__music.ctxs.at(-1);
    const url = URL.createObjectURL(new Blob([`
      class MusicMeter extends AudioWorkletProcessor {
        frames = 0;
        sum = 0;
        process(inputs) {
          const samples = inputs[0][0];
          if (!samples) return true;
          for (const sample of samples) this.sum += sample * sample;
          this.frames += samples.length;
          if (this.frames >= sampleRate / 10) {
            this.port.postMessage({ time: currentTime, rms: Math.sqrt(this.sum / this.frames) });
            this.frames = this.sum = 0;
          }
          return true;
        }
      }
      registerProcessor('music-meter', MusicMeter);
    `], { type: 'text/javascript' }));
    try { await context.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    const meter = new AudioWorkletNode(context, 'music-meter');
    window.musicPcm = [];
    meter.port.onmessage = ({ data }) => window.musicPcm.push(data);
    window.musicMix.connect(meter).connect(context.destination); // Meter's output is silent.
  });
}

async function measureStall(page, info, label) {
  const start = await page.evaluate(() => {
    const context = window.__music.ctxs.at(-1);
    const audioTime = context.currentTime;
    const deadline = performance.now() + 2400;
    while (performance.now() < deadline) { /* Simulate synchronous map setup/driver work. */ }
    return audioTime;
  });
  await expect.poll(() => page.evaluate(() => window.musicPcm.at(-1)?.time ?? 0)).toBeGreaterThan(start + 2.3);
  const levels = await page.evaluate(from => window.musicPcm
    .filter(({ time }) => time >= from + .8 && time <= from + 2.3).map(({ rms }) => rms), start);
  await info.attach(`${label}-pcm`, { body: JSON.stringify(levels), contentType: 'application/json' });
  expect(levels.length).toBeGreaterThanOrEqual(12);
  expect(Math.min(...levels), `${label}: lowest 100 ms RMS during a blocked main thread`).toBeGreaterThan(.0002);
}

async function attachPreparation(page, info, errors) {
  const audio = await page.evaluate(() => ({ rendered: window.renderedScores, loops: window.__music.loops,
    contexts: window.__music.ctxs.map(ctx => [ctx.state, ctx.currentTime]), notes: window.__music.notes.slice(-4) }));
  await info.attach('score preparation', { body: JSON.stringify({ audio, errors }), contentType: 'application/json' });
}

for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
  test.describe(`${width}×${height}`, () => {
    const touch = width !== 1440;
    const action = touch ? 'tap' : 'click';
    test.use({ viewport: { width, height }, isMobile: touch, hasTouch: touch });

    test('keeps audible music through covered map setup and a stalled race frame', async ({ page }, info) => {
      await installMusicProbe(page);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        localStorage.setItem('skyline-rush-sound', 'off');
        window.renderedScores = [];
        const render = OfflineAudioContext.prototype.startRendering;
        OfflineAudioContext.prototype.startRendering = async function () {
          const record = { length: this.length, started: performance.now() };
          window.renderedScores.push(record);
          try {
            const result = await render.call(this);
            record.ended = performance.now();
            return result;
          } catch (error) { record.error = error.message; throw error; }
        };
        const compressor = AudioContext.prototype.createDynamicsCompressor;
        AudioContext.prototype.createDynamicsCompressor = function () {
          return window.musicMix = compressor.call(this);
        };
        const dispatch = HTMLCanvasElement.prototype.dispatchEvent;
        HTMLCanvasElement.prototype.dispatchEvent = function (event) {
          if (window.holdMap && this.id === 'world' && event.type === 'skyline:showcase-frame' && event.detail === 'neon') {
            window.releaseMap = () => dispatch.call(this, event);
            return true;
          }
          return dispatch.call(this, event);
        };
      });
      await gotoHome(page);
      await waitForWorldFrame(page);
      await installMeter(page);
      // Exercise steady playback after the legacy eight-second startup queue is spent.
      await expect.poll(() => page.evaluate(() => window.__music.ctxs.at(-1).currentTime), { timeout: ciTimeout(12000) })
        .toBeGreaterThan(9);
      await page.evaluate(() => { window.holdMap = true; });
      await page.locator('#lobby-tracks-toggle')[action]();
      await page.locator('#track-chooser [data-track="neon"]')[action]();
      await page.locator('#track-choose-confirm')[action]();
      const overlay = page.locator('#track-loading');
      await expect(overlay).toBeVisible();
      await expect.poll(() => page.evaluate(() => typeof window.releaseMap)).toBe('function');
      await info.attach('loading-map', { body: await page.screenshot(), contentType: 'image/png' });
      await measureStall(page, info, 'map loading');
      await attachPreparation(page, info, errors);
      expect(await page.evaluate(() => window.__music.loops.filter(loop => !loop.ended).map(loop => loop.duration)))
        .toEqual([64]); // The intro is one unbroken loop even when the selected map changes.
      await page.evaluate(() => { window.holdMap = false; window.releaseMap(); });
      await expect(overlay).toBeHidden();
      await page.locator('#start-button')[action]();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(15000) });
      try {
        await expect.poll(() => page.evaluate(() => window.__music.loops.filter(loop => !loop.ended).map(loop => loop.duration)))
          .toEqual([expect.closeTo(LOOP_STEPS * 15 / TRACKS.neon.bpm, 3)]);
      } finally {
        await attachPreparation(page, info, errors);
      }
      await measureStall(page, info, 'racing');
    });
  });
}
