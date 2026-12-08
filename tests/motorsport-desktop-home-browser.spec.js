import { test, expect, gotoHome, settled, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const locale of ['en-US', 'zh-TW']) {
  test.describe(locale, () => {
    test.use({ viewport: { width: 1440, height: 900 }, locale, hasTouch: false, reducedMotion: 'reduce' });

    test('desktop Home frames the real live canvas with the masthead, briefing rail and action deck', async ({ page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await gotoHome(page);
      await waitForWorldFrame(page);
      await expect(page.locator('html')).toHaveAttribute('lang', locale === 'en-US' ? 'en' : 'zh-TW');
      const start = page.locator('#start-button');
      const dock = page.locator('#intro .intro-actions');
      const logo = page.locator('#intro .intro-wordmark');
      const rail = page.locator('#intro .lobby-setup');
      const selectors = ['#garage-button', '#intro .history-button', '#practice-button', '#start-button'];
      await expect(page.locator('#world')).toHaveCount(1);
      await expect(page.locator('#world')).toBeVisible();
      if (process.env.MOTORSPORT_VISUAL) {
        await page.screenshot({ path: info.outputPath('desktop-home.png'), animations: 'disabled', scale: 'css' });
      }
      for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        await page.setViewportSize(viewport);
        const { width, height } = viewport;
        await expect(dock).toHaveCSS('position', 'fixed');
        const [bar, panel] = await Promise.all([dock.boundingBox(), rail.boundingBox()]);
        const actions = await Promise.all(selectors.map(selector => page.locator(selector).boundingBox()));
        const [, , , primary] = actions;
        expect(bar.width, 'the action deck spans the stage rather than ending below the setup rail').toBeGreaterThan(width * .86);
        expect(primary.x + primary.width, 'Start reaches the right perimeter').toBeGreaterThan(width * .91);
        expect(primary.x, 'Start occupies the right third').toBeGreaterThan(width * .66);
        expect(primary.y, 'Start stays in the bottom deck').toBeGreaterThan(height * .68);
        expect(panel.width, 'the slim briefing leaves more room for the live stage').toBeLessThan(width * .24);
        expect(panel.y + panel.height, 'the visible rail stops above the action deck').toBeLessThan(bar.y);
        for (const [i, control] of actions.entries()) {
          expect(Math.abs(control.y - primary.y), selectors[i]).toBeLessThanOrEqual(1);
          expect(control.height, selectors[i]).toBeGreaterThanOrEqual(44);
          await expect(page.locator(selectors[i])).toBeInViewport({ ratio: 1 });
        }
        if (width >= 1420 && height >= 880) {
          await expect(dock).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await expect(dock).toHaveCSS('pointer-events', 'none');
          expect(height - primary.y - primary.height, 'the detached Start plate sits by the lower perimeter').toBeLessThan(65);
          const clickable = await start.evaluate(button => {
            const r = button.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !!hit && button.contains(hit);
          });
          expect(clickable, 'native Start stays directly targetable').toBe(true);
          const camera = await page.locator('#showcase-camera-dock').boundingBox();
          expect(camera.y, 'camera controls share the Start row').toBeCloseTo(primary.y, 0);
          expect(primary.x - camera.x - camera.width, 'camera controls leave space before Start').toBeGreaterThanOrEqual(12);
          const hitTargets = await page.locator('#showcase-camera-prev, #showcase-camera-next').evaluateAll(buttons =>
            buttons.map(button => {
              const { x, y, width, height } = button.getBoundingClientRect();
              const hit = document.elementFromPoint(x + width / 2, y + height / 2);
              return width >= 44 && height >= 44 && !!hit && button.contains(hit);
            }));
          expect(hitTargets).toEqual([true, true]);
        }
        await expect(logo).toBeInViewport({ ratio: 1 });
        const logoBox = await logo.boundingBox();
        expect(logoBox.y + logoBox.height).toBeLessThan(panel.y);
        const cloudBox = await page.locator('#cloud-open').boundingBox();
        expect(cloudBox.x, 'account actions start after the full wordmark').toBeGreaterThanOrEqual(logoBox.x + logoBox.width + 12);
        await expect(page.locator('.topbar .brand')).toBeHidden();
        const daily = page.locator('#daily-card-start');
        await expect(daily).toBeInViewport({ ratio: 1 });
        const [dailyBox, previewBox] = await Promise.all([
          page.locator('#daily-card').boundingBox(), page.locator('#home-mode-preview').boundingBox(),
        ]);
        expect(dailyBox.x).toBeGreaterThan(width * .72);
        expect(dailyBox.y).toBeGreaterThanOrEqual(previewBox.y + previewBox.height);
        expect(dailyBox.y + dailyBox.height).toBeLessThan(primary.y);
        expect(dailyBox.x + dailyBox.width).toBeCloseTo(previewBox.x + previewBox.width, 0);
      }
      await page.locator(selectors[0]).focus();
      for (const selector of selectors.slice(1)) {
        await page.keyboard.press('Tab');
        await expect(page.locator(selector)).toBeFocused();
      }
      await page.locator('#lobby-tracks-toggle').click();
      await settled(page.locator('#track-chooser'));
      await page.locator('#track-choose-close').click();
      await expect(page.locator('#track-chooser')).toBeHidden();
      await expect(start).toBeEnabled();
    });
  });
}
