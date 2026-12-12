import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

// START on Home: shot 16 opens on the camera Home presented (car-relative, now on the grid) and cranes
// into its aerial without a cut, fade or extra delay. A restart opens on the aerial (race-film-handoff).
const HUD = ['.topbar', '#live-speedometer', '#fuel-meter', '#race-info', '#touch-controls'];

test.use({ lowGraphics: false });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
  });
});

/** Per submitted frame: the camera's car-relative pose, the film clock and what is on screen. */
async function recordFrames(page) {
  await page.evaluate(selectors => {
    const { composer, camera, player } = window.gameScene, canvas = document.querySelector('#world');
    const number = document.querySelector('#countdown-number'), countdown = document.querySelector('#countdown');
    const visible = node => !!node && !node.hidden && getComputedStyle(node).visibility === 'visible' && !!node.getClientRects().length;
    const render = composer.render.bind(composer);
    window.departureFrames = [];
    composer.render = dt => {
      const race = window.gameplay.race, phase = race.phase;
      // Home's camera is level: measure about the car's position and heading, not its pitch on a graded grid.
      const along = player.getWorldDirection(camera.position.clone()), yaw = Math.atan2(along.x, along.z);
      const [dx, dy, dz] = camera.position.clone().sub(player.position).toArray();
      const local = [Math.cos(yaw) * dx - Math.sin(yaw) * dz, dy, Math.sin(yaw) * dx + Math.cos(yaw) * dz];
      const frame = { phase, local, rise: camera.position.y - player.position.y, fov: camera.fov };
      render(dt);
      if (phase === 'ready') { window.departureHome = frame; return; }
      if (phase !== 'countdown') return;
      queueMicrotask(() => window.departureFrames.push({
        ...frame, shown: !canvas.hasAttribute('data-frame-loading'), film: document.body.hasAttribute('data-race-prelude'),
        hud: selectors.filter(selector => visible(document.querySelector(selector))),
        digit: visible(countdown) && /^[123]$/.test(number.textContent),
        light: Number(getComputedStyle(document.querySelector('#skip-race-prelude > .cinematic-cut-light')).opacity),
      }));
    };
  }, HUD);
}

const LAYOUTS = [
  ['desktop 16:9', { viewport: { width: 1600, height: 900 } }],
  ['phone portrait', { viewport: { width: 390, height: 844 }, hasTouch: true }],
  ['phone landscape', { viewport: { width: 844, height: 390 }, hasTouch: true }],
  ['tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ['book fold', { viewport: { width: 900, height: 700 }, hasTouch: true },
    [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }]],
  ['tabletop fold', { viewport: { width: 620, height: 840 }, hasTouch: true },
    [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }]],
];

for (const [name, use, segments] of LAYOUTS) {
  test.describe(name, () => {
    test.use(use);
    test.beforeEach(async ({ page }) => {
      if (segments) await page.addInitScript(value => Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: value } }), segments);
    });
    test(`START on Home departs from the Home camera into shot 16 (${name})`, async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(90_000));
      await recordFrames(page);
      // A click can land before Home draws again: wait for a Home frame recorded from now on.
      await page.waitForFunction(() => window.departureHome !== undefined, null, { timeout: ciTimeout(30_000) });
      await page.locator('#start-button').click();
      await expect(page.getByRole('button', { name: 'Skip pre-race cinematic' })).toBeVisible({ timeout: ciTimeout(30_000) });
      await expect.poll(() => page.evaluate(() => window.departureFrames.some(frame => frame.digit)), { timeout: ciTimeout(60_000) }).toBe(true);
      const { home, frames } = await page.evaluate(() => {
        const shown = window.departureFrames.filter(frame => frame.shown);
        return { home: window.departureHome, frames: shown.slice(0, shown.findIndex(frame => frame.digit)) };
      });
      expect(frames.length, 'the film reached the screen').toBeGreaterThan(2);
      const [first] = frames;
      const gap = Math.hypot(...first.local.map((value, i) => value - home.local[i]));
      expect(gap, `the first film frame is Home's car-relative camera (${first.local} vs ${home.local})`).toBeLessThan(.6);
      expect(home.rise, 'Home sat low beside the car').toBeLessThan(8);
      expect(Math.max(...frames.map(frame => frame.rise)), 'the departure cranes up into the aerial').toBeGreaterThan(8);
      for (const frame of frames) {
        expect(frame.film, 'the film owns every frame before the first digit').toBe(true);
        expect(frame.hud, 'no driving HUD or touch chrome under the film').toEqual([]);
      }
      expect(first.light, 'no light dip on the departure').toBe(0);
    });
  });
}
