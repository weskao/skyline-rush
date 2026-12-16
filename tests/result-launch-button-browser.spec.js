import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { waitForWorldFrame, settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const surface = button => button.evaluate(node => {
  const face = getComputedStyle(node, '::after');
  const bevel = getComputedStyle(node, '::before');
  return { face: face.backgroundImage, outline: bevel.clipPath, fill: face.clipPath, hover: face.filter };
});

for (const device of [
  { name: 'desktop', viewport: { width: 1058, height: 652 }, locale: 'zh-TW' },
  { name: 'phone portrait', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'en' },
  { name: 'phone landscape', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'zh-TW' },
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
      const homeFace = await surface(home);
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
      expect(await surface(retry)).toEqual(homeFace);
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
        await expect.poll(async () => (await surface(retry)).hover).toBe('brightness(1.16)');
        await expect.poll(() => retry.boundingBox()).toEqual(resting);
      }
      if (process.env.RESULT_STATS_SHOTS) await page.screenshot({ path: info.outputPath('retry-cta.png'), animations: 'disabled', scale: 'css' });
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
