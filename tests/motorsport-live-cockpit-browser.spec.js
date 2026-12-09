import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// Match the three viewport shapes from the cockpit review, not only the
// taller phone and wider monitor already exercised by the reference-face tests.
for (const { width, height, touch, locale } of [
  { width: 400, height: 782, touch: true, locale: 'zh-TW' },
  { width: 801, height: 399, touch: true, locale: 'en' },
  { width: 1359, height: 868, touch: false, locale: 'zh-TW' },
]) {
  test.describe(`live cockpit ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(lang => {
        localStorage.setItem('skyline-rush-locale', lang);
        localStorage.setItem('skyline-rush-controls', JSON.stringify({ version: 1, mode: 'slide', hand: 'left', size: 'M' }));
      }, locale);
    });

    test('keeps timing and charge readable without covering the radar or driving controls', async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      if (touch) await expect(page.locator('#touch-controls .touch-nitro')).toBeVisible();

      const meter = page.locator('#fuel-meter');
      await expect(meter).toBeVisible();
      await expect(page.locator('#nitro-meter')).toHaveAttribute('aria-valuemax', '3');
      for (const id of ['position', 'position-field-size', 'timer', 'style-score', 'altitude', 'fuel-value', 'nitro-status'])
        await expect(page.locator(`#${id}`)).toBeVisible();

      const geometry = await page.evaluate(() => {
        // Omit state-hidden elements and include a one-pixel tolerance for fractional CSS boxes.
        const overlap = (a, b) =>
          Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
          Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1;
        const rail = document.querySelector('.flight-telemetry');
        const r = rail.getBoundingClientRect();
        const protectedElements = ['.speedometer', '#race-route-map', '#race-clock', '#touch-controls button[data-control]'];
        const collisions = [...document.querySelectorAll(protectedElements.join(','))]
          .filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
          .filter(el => overlap(r, el.getBoundingClientRect()))
          .map(el => el.id || el.dataset.control || el.className);
        const background = getComputedStyle(rail).backgroundImage;
        return {
          // The shared rail now fades out at its edges instead of painting
          // the former rectangular plate over the racing view.
          faced: background.startsWith('radial-gradient(') && background.endsWith('rgba(0, 0, 0, 0))'),
          withinViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
          background,
          rect: r.toJSON(),
          height: r.height,
          collisions,
        };
      });
      expect(geometry, JSON.stringify(geometry)).toMatchObject({ faced: true, withinViewport: true });
      expect(geometry.height).toBeLessThanOrEqual(105);
      expect(geometry.collisions).toEqual([]);

      // The painted rail still reflects the same live vehicle state, not a second gauge.
      await page.evaluate(() => { window.gameplay.race.player.fuel = 43; });
      await expect.poll(async () => Number(await meter.getAttribute('aria-valuenow'))).toBeLessThan(85);
      await expect.poll(() => meter.evaluate(el => el.getAttribute('aria-valuenow') === document.querySelector('#fuel-value').textContent)).toBe(true);
    });
  });
}
