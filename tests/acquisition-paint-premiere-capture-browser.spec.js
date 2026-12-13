import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

// Real WebGL frames of the paint premiere at each beat, in every layout family.
// Opt-in evidence (CAPTURE_PAINT=1): frames go to artifacts/cinematics/paint-premiere/, which is not committed.
const OUT = resolve('artifacts/cinematics/paint-premiere');
const LAYOUTS = [
  { name: 'desktop-16x9', width: 1600, height: 900 },
  { name: 'phone-portrait', width: 390, height: 844, touch: true },
  { name: 'phone-landscape', width: 844, height: 390, touch: true },
  { name: 'tablet', width: 820, height: 1180, touch: true },
  { name: 'fold-book', width: 844, height: 390, touch: true,
    segments: [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }] },
  { name: 'fold-tabletop', width: 720, height: 800, touch: true,
    segments: [{ left: 0, top: 0, width: 720, height: 388 }, { left: 0, top: 412, width: 720, height: 388 }] },
];

test.skip(!process.env.CAPTURE_PAINT, 'capture run only (CAPTURE_PAINT=1)');
test.use({ keepAcquisitionOpen: true });

for (const layout of LAYOUTS) test.describe(layout.name, () => {
  test.use({ viewport: { width: layout.width, height: layout.height }, hasTouch: !!layout.touch });
  test(`paint premiere beats: ${layout.name}`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(180_000));
    await page.addInitScript(segments => {
      // A fixed 60 Hz film clock, held while a beat is captured: a slow screenshot cannot skip the beat.
      const raf = window.requestAnimationFrame.bind(window);
      let real = -1;
      window.filmMs = 0;
      window.requestAnimationFrame = callback => raf(now => {
        if (now !== real && !window.filmHold) { real = now; window.filmMs += 1000 / 60; }
        callback(window.filmMs);
      });
      if (!segments) return;
      Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
      Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => segments });
    }, layout.segments ?? null);
    mkdirSync(OUT, { recursive: true });
    await page.goto(gameplayURL + 'tests/fixtures/acquisition-paint-premiere.html');
    await page.getByRole('button', { name: 'Present reward' }).click();
    const stage = page.locator('#acquisition-reveal [data-cinematic]');
    await expect(stage).toHaveAttribute('data-cinematic', 'playing', { timeout: ciTimeout(90_000) });
    const start = await page.evaluate(() => window.filmMs); // within a frame or two of the film's first frame
    // Mid-beat: flake 0-1.7 s, clearcoat 1.7-3.3 s (src/acquisition-car-camera.ts).
    for (const [shot, ms] of [['flake', 900], ['clearcoat', 2600]]) {
      await page.waitForFunction(([from, at]) => (window.filmHold = window.filmMs - from >= at), [start, ms], { timeout: ciTimeout(90_000) });
      await expect(stage).toHaveAttribute('data-shot', shot);
      await page.screenshot({ path: `${OUT}/${layout.name}-${shot}.png` });
      await page.evaluate(() => { window.filmHold = false; });
    }
    await expect(stage).toHaveAttribute('data-cinematic', 'still', { timeout: ciTimeout(60_000) });
    await page.screenshot({ path: `${OUT}/${layout.name}-hero.png` });
  });
});
