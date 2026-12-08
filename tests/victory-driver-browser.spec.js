import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { waitForWorldFrame, settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const driverAsset = /\/feature-assets\/race-results\/victory-driver@3x\.webp$/;
for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [844, 390, true], [320, 568, true]]) {
  test.describe(`victory art ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
    test('loads the raised-fist driver only for a genuine win and keeps Retry operable', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      const paint = page.locator(touch ? '#overlay-title' : '#race-overlay .overlay-content');
      const background = () => paint.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
      const phase = page.locator('body');
      const ready = async () => {
        await expect(phase).toHaveAttribute('data-phase', /countdown|racing/);
        await page.evaluate(() => { window.gameplay.race.countdown = .01; });
        await expect(phase).toHaveAttribute('data-phase', 'racing');
      };
      const finish = first => page.evaluate(first => {
        const { race } = window.gameplay;
        race.elapsed = 83;
        if (!first) for (const rival of race.rivals) rival.finishTime = 1;
        Object.assign(race.player, { distance: race.length - 1, speed: 62.5 });
      }, first);
      const retry = page.locator('#again-button');

      await waitForWorldFrame(page);
      expect(await background()).not.toContain('victory-driver@3x.webp');
      await page.locator('#start-button').click();
      await ready();
      await finish(false);
      await expect(phase).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'complete');
      expect(await background()).not.toContain('victory-driver@3x.webp');

      await retry.click();
      await ready();
      const driverResponse = page.waitForResponse(response => driverAsset.test(new URL(response.url()).pathname));
      await finish(true);
      await expect(page.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
      await expect(page.locator('#result-stats > div:first-child strong')).toHaveText('1 / 8');
      await expect.poll(background).toContain('victory-driver@3x.webp');
      expect((await driverResponse).ok()).toBe(true);
      await settled(page.locator('#race-overlay .overlay-content'));
      if (process.env.MOTORSPORT_VISUAL) {
        await page.screenshot({ path: info.outputPath('winner.png'), scale: 'css' });
      }
      await retry.click();
      await ready();
      expect(await background()).not.toContain('victory-driver@3x.webp');
    });
  });
}
