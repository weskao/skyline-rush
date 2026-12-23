import { test } from './helpers/gameplay-browser.js';
import { expect, gotoHome, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const locale of ['en', 'zh-TW']) {
  test.describe(locale, () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('pocket countdown copy clears live altitude and charge', async ({ page, gameplayPage }) => {
      await page.addInitScript(value => {
        globalThis.__motorsportCaptureCountdown = true;
        localStorage.setItem('skyline-rush-locale', value);
        localStorage.setItem('skyline-rush-music', 'off');
      }, locale);
      await page.route(url => url.pathname === '/src/frame-pacing.ts', async route => {
        const response = await route.fetch();
        const source = await response.text();
        const anchor = 'race.countdown = Math.max(0, race.countdown - elapsed);';
        if (source.split(anchor).length !== 2) throw new Error('Missing or repeated countdown capture anchor');
        await route.fulfill({ response, body: source.replace(anchor, 'if (!globalThis.__motorsportCaptureCountdown) ' + anchor) });
      });
      await gameplayPage.reload();
      await waitForHome(page);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('#start-button').tap();
      const overlay = page.locator('#countdown');
      await expect(overlay).toHaveAttribute('data-step', '3', { timeout: ciTimeout(25000) });
      await expect(page.locator('#countdown-label')).not.toHaveText('');
      const clearance = async () => page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        const caption = box('#countdown-label');
        const altitude = box('.altitude-stat .stat-label');
        const charge = box('.fuel-heading');
        const plate = box('.flight-telemetry');
        return {
          captionGap: caption.top - box('#countdown-number').bottom,
          sidePadding: parseFloat(getComputedStyle(document.querySelector('#countdown-label')).paddingInlineStart),
          instruments: Math.min(plate.top, altitude.top, charge.top) - caption.bottom,
          topLane: box('#countdown-number').top - box('#race-clock').bottom,
          lights: box('#countdown .start-lights').top - Math.max(box('.position-stat').bottom, box('#race-route-map').bottom),
        };
      });
      expect((await clearance()).instruments).toBeGreaterThanOrEqual(6);
      expect((await clearance()).topLane).toBeGreaterThanOrEqual(4);
      expect((await clearance()).lights).toBeGreaterThanOrEqual(6);
      await expect(page.locator('#countdown-kick')).toBeHidden();
      const lamps = () => overlay.locator('.start-lights > i').evaluateAll(nodes =>
        nodes.filter(node => getComputedStyle(node).backgroundColor === 'rgb(255, 78, 74)').length);
      for (const [count, lit] of [[3, 1], [2, 2], [1, 3]]) {
        await page.evaluate(value => { globalThis.gameplay.race.countdown = value; }, count);
        await expect(overlay).toHaveAttribute('data-step', String(count));
        await expect(page.locator('#countdown-number')).toHaveText(String(count));
        expect(await lamps()).toBe(lit);
        const room = await clearance();
        expect(room.instruments).toBeGreaterThanOrEqual(6);
        expect(room.captionGap).toBeGreaterThanOrEqual(4);
        expect(room.sidePadding).toBeGreaterThanOrEqual(4);
        expect(await overlay.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
      }
      await page.evaluate(() => {
        globalThis.__motorsportCaptureCountdown = false;
        globalThis.gameplay.race.countdown = .01;
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(overlay).toBeHidden();
    });
  });
}

test('start streaks yield to the instruments in narrow landscape and split panes', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await gotoHome(page);
  await page.locator('#start-button').click();
  await expect(page.locator('#countdown')).toHaveAttribute('data-step', /^[123]$/, { timeout: ciTimeout(25000) });
  const streaks = page.locator('#countdown-kick');
  await expect(streaks).toHaveCSS('display', 'none');

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(streaks).toHaveCSS('display', 'block');
  const fold = segments => page.evaluate(segments => {
    Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
    window.dispatchEvent(new Event('resize'));
  }, segments);
  await fold([
    { left: 0, top: 0, width: 410, height: 390 },
    { left: 434, top: 0, width: 410, height: 390 },
  ]);
  await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
  await expect(streaks).toHaveCSS('display', 'none');

  await page.setViewportSize({ width: 600, height: 900 });
  await fold([
    { left: 0, top: 0, width: 600, height: 430 },
    { left: 0, top: 460, width: 600, height: 440 },
  ]);
  await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
  await expect(streaks).toHaveCSS('display', 'none');
  await fold([]);
  await expect(streaks).toHaveCSS('display', 'block');
});
