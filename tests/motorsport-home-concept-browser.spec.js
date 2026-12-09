import { test, expect, gotoHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const locale of ['en-US', 'zh-TW']) {
  test.describe(locale, () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale });
    test('portrait Home puts the real Daily destination between shortcuts and Start', async ({ page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await gotoHome(page);
      await waitForWorldFrame(page);
      const track = page.locator('#lobby-tracks-toggle');
      const mode = page.locator('#lobby-modes-toggle');
      const practice = page.locator('#practice-button');
      const daily = page.locator('#daily-card-open');
      const dailyPlay = page.locator('#daily-card-start');
      const start = page.locator('#start-button');
      await expect(dailyPlay).toBeInViewport({ ratio: 1, timeout: ciTimeout(5_000) });
      const camera = page.locator('#showcase-camera-next');
      for (const control of [track, mode, camera, practice, start]) await expect(control).toBeInViewport({ ratio: 1 });
      const [trackBox, modeBox, practiceBox, cardBox, startBox] = await Promise.all([
        track.boundingBox(), mode.boundingBox(), practice.boundingBox(), page.locator('#daily-card').boundingBox(), start.boundingBox(),
      ]);
      expect(trackBox.y).toBeLessThan(modeBox.y);
      expect(modeBox.y + modeBox.height).toBeLessThanOrEqual(practiceBox.y);
      expect(practiceBox.y + practiceBox.height).toBeLessThanOrEqual(cardBox.y);
      expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(startBox.y);
      expect(cardBox.width).toBeGreaterThanOrEqual(350);
      expect(startBox.width).toBeGreaterThanOrEqual(350);
      await practice.focus();
      await page.keyboard.press('Tab');
      await expect(daily).toBeFocused();
      if (await dailyPlay.isEnabled()) {
        await page.keyboard.press('Tab');
        await expect(dailyPlay).toBeFocused();
      }
      await page.keyboard.press('Tab');
      await expect(start).toBeFocused();
      await page.screenshot({ path: info.outputPath('portrait-home-concept.png'), scale: 'css' });
    });
  });
}
