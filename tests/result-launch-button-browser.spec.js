import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { waitForWorldFrame, settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

import { launchSurface } from './helpers/race-launch-surface.js';

// RESULT_STATS_SHOTS (the review capture job) adds the other UI-brief viewports and saves each
// Results screen as results-review-<device>.png; the regular suite runs the first three only.
const review = !!process.env.RESULT_STATS_SHOTS;
const slug = name => name.replace(/\s+/g, '-');
for (const device of [
  { name: 'desktop', viewport: { width: 1058, height: 652 }, locale: 'zh-TW' },
  { name: 'phone portrait', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'en' },
  { name: 'phone landscape', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
  ...(review ? [
    { name: 'small phone', viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
    { name: 'tablet portrait', viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
    { name: 'wide desktop', viewport: { width: 1440, height: 900 }, locale: 'zh-TW' },
  ] : []),
]) {
  const { name, ...options } = device;
  test.describe(name, () => {
    test.use({ ...options, reducedMotion: 'reduce' });
    test('primary Retry shares Start paint and feedback without changing the result actions', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(90_000));
      const anchor = 'const sound = startup.sound;';
      await captureHooks(page, [[anchor, anchor + `
        const cue = sound.cue;
        window.raceButtonCues = [];
        sound.cue = (name, delay) => { window.raceButtonCues.push(name); cue(name, delay); };
      `]]);
      await page.goto(gameplayURL);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await waitForWorldFrame(page);
      const home = page.locator('#start-button');
      const body = page.locator('body');
      const homeFace = await launchSurface(home);
      expect(homeFace.outline).toMatch(/^polygon/);
      const homeGlyph = await home.locator('svg path').getAttribute('d');
      const homeSteel = await body.locator('#intro .history-button').evaluate(node => getComputedStyle(node).backgroundImage);
      const action = device.hasTouch ? 'tap' : 'click';
      await page.evaluate(() => { window.raceButtonCues.length = 0; });
      await home[action]();
      await expect(body).toHaveAttribute('data-phase', 'countdown');
      await expect.poll(() => page.evaluate(() => window.raceButtonCues.filter(cue => cue === 'ui').length)).toBe(1);
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(body).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 80;
        window.initialRun = { track: race.trackId, mode: race.mode, race };
        for (const rival of race.rivals) rival.finishTime = 1;
        Object.assign(race.player, { distance: race.length - .2, speed: 60 });
      });
      await expect(body).toHaveAttribute('data-phase', 'finished');
      const results = page.locator('#race-overlay');
      await settled(results.locator('.overlay-content'));
      const retry = results.locator('#again-button');
      const choose = results.locator('#choose-track');
      const progress = results.locator('[data-open-history]');
      await expect(retry).toHaveAttribute('data-primary-action', '');
      expect(await launchSurface(retry)).toEqual(homeFace);
      await expect(retry.locator('svg:visible path')).toHaveAttribute('d', homeGlyph ?? '');
      expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect((await choose.boundingBox()).height).toBeGreaterThanOrEqual(44);
      for (const button of [choose, progress]) {
        await expect(button).not.toHaveAttribute('data-primary-action');
        expect(await button.evaluate(node => getComputedStyle(node).backgroundImage)).toBe(homeSteel);
      }
      if (!device.hasTouch) {
        const resting = await retry.boundingBox();
        await retry.hover();
        await expect.poll(async () => (await launchSurface(retry)).hover).toBe('brightness(1.16)');
        await expect.poll(() => retry.boundingBox()).toEqual(resting);
      }
      if (review) await page.screenshot({ path: info.outputPath(`results-review-${slug(name)}.png`), animations: 'disabled', scale: 'css' });
      await page.evaluate(() => { window.raceButtonCues.length = 0; });
      await retry[action]();
      await expect(body).toHaveAttribute('data-phase', 'countdown');
      await expect.poll(() => page.evaluate(() => ({
        count: window.raceButtonCues.filter(cue => cue === 'ui').length,
        generic: window.raceButtonCues.includes('menu-confirm'),
        sameRaceSetup: window.initialRun.track === window.gameplay.race.trackId && window.initialRun.mode === window.gameplay.race.mode,
        newRace: window.initialRun.race !== window.gameplay.race,
      }))).toEqual({ count: 1, generic: false, sameRaceSetup: true, newRace: true });
    });
  });
}

// Review capture only: a real 1st place rains confetti over the Results screen.
if (review) for (const device of [
  { name: 'victory phone portrait', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
  { name: 'victory desktop', viewport: { width: 1058, height: 652 }, locale: 'zh-TW' },
]) {
  const { name, ...options } = device;
  test.describe(name, () => {
    test.use({ ...options, reducedMotion: 'no-preference' });
    test('a 1st-place finish rains confetti over the results', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await captureHooks(page);
      await page.goto(gameplayURL);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await waitForWorldFrame(page);
      const body = page.locator('body');
      await page.locator('#start-button')[device.hasTouch ? 'tap' : 'click']();
      await expect(body).toHaveAttribute('data-phase', 'countdown');
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(body).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 80;
        Object.assign(race.player, { distance: race.length - .2, speed: 60 });
      });
      await expect(body).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await settled(page.locator('#race-overlay .overlay-content'));
      const confetti = page.locator('canvas.victory-confetti');
      await expect.poll(() => confetti.evaluate(canvas => canvas.width > 0 && getComputedStyle(canvas).display !== 'none')).toBe(true);
      // The cannons' first shot, the show at full swing, and the long tail of streamers (it runs 12.5 s, then fades).
      let waited = 0;
      for (const at of [1200, 3800, 9000]) {
        await page.waitForTimeout(at - waited);
        waited = at;
        await page.screenshot({ path: info.outputPath(`results-review-${slug(name)}-${at / 1000}s.png`), scale: 'css' });
      }
    });
  });
}
