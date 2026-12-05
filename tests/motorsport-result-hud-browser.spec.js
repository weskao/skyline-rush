import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const [width, height, hasTouch, locale] of [
  [1440, 900, false, 'en'], [844, 390, true, 'zh-TW'], [320, 568, true, 'zh-TW'], [390, 844, true, 'zh-TW'],
]) {
  test.describe(`result HUD ${width}x${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch, isMobile: hasTouch, reducedMotion: 'reduce' });
    test('keeps live telemetry out of ordinary Results but restores it after Retry', async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(65_000));
      await selectLocale(page, locale);
      await waitForWorldFrame(page);
      await page.locator('#start-button').click();
      const telemetry = page.locator('footer.telemetry');
      await expect(telemetry.locator('.speedometer')).toBeVisible();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const { race } = window.gameplay;
        race.elapsed = 83.16;
        for (const rival of race.rivals) rival.finishTime = 1;
        Object.assign(race.player, { distance: race.length - 1, speed: 62.5 });
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
      await expect(page.locator('#result-stats')).toBeVisible();
      if (width !== 320) {
        const labelInsets = await page.locator('#result-stats > div').evaluateAll(cards => cards.map(card => {
          const label = card.querySelector('span');
          return label.getBoundingClientRect().top - card.getBoundingClientRect().top;
        }));
        expect(labelInsets).toHaveLength(3);
        for (const inset of labelInsets) expect(inset).toBeGreaterThanOrEqual(4);
      }
      await expect(page.locator('#overlay-title')).not.toHaveAttribute('data-outcome', 'victory');
      await expect(telemetry).toBeHidden();
      await expect(page.locator('#race-route-map')).toBeVisible();
      await page.locator('#again-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
      await expect(telemetry.locator('.speedometer')).toBeVisible();
    });
  });
}
