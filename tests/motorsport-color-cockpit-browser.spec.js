import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const { width, height, locale, mapSize } of [
  { width: 1440, height: 900, locale: 'zh-TW', mapSize: 'large' },
  { width: 1920, height: 1080, locale: 'en', mapSize: 'small' },
]) {
  test.describe(`color cockpit ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(({ locale, mapSize }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-minimap-size', mapSize);
        localStorage.setItem('skyline-rush-minimap-scope', 'full');
      }, { locale, mapSize });
    });

    test('keeps live rank and clock left, map and energy right, with the dial at the lower left', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      await waitForHome(page);
      await page.locator('#start-button').click();
      await page.evaluate(() => { window.gameplay.race.countdown = .01; });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await expect(page.locator('#countdown')).toBeHidden();
      const inspect = () => page.evaluate(() => {
        const read = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        return { deck: read('.position-stat'), rank: read('.position-stat > .race-place'), board: read('#leaderboard'), timer: read('#race-clock'),
          bar: read('.topbar .toolbar'), radar: read('#race-route-map'), energy: read('.flight-telemetry'),
          speed: read('.speedometer'), nitro: read('.nitro-hud') };
      });
      const g = await inspect();
      expect(g.timer.left).toBeLessThan(width * .15);
      expect(g.timer.top).toBeGreaterThanOrEqual(g.rank.bottom - 1);
      expect(g.board.left).toBeGreaterThanOrEqual(g.timer.right + 8);
      expect(g.radar.left).toBeGreaterThan(width * .72);
      expect(g.radar.top).toBeGreaterThanOrEqual(g.bar.bottom + 6);
      expect(g.energy.top).toBeGreaterThanOrEqual(g.radar.bottom + 5);
      expect(g.energy.right).toBeCloseTo(g.radar.right, 0);
      expect(g.nitro.top).toBeGreaterThanOrEqual(g.energy.top);
      expect(g.nitro.bottom).toBeLessThanOrEqual(g.energy.bottom + 1);
      expect(g.speed.top).toBeGreaterThan(height * .55);
      expect(g.speed.top - g.energy.bottom).toBeGreaterThan(55);
      expect(g.speed.left).toBeCloseTo(g.deck.left, -1); // the dial shares the rank plate's edge, not its inset figures
      expect(g.speed.right).toBeLessThan(width * .33);

      await expect(page.locator('#race-route-map svg')).toHaveAttribute('data-minimap-scope', 'full');
      await expect(page.locator('#leaderboard .racer')).toHaveCount(8);
      await expect(page.locator('#nitro-meter')).toHaveAttribute('aria-valuemax', '3');
      await page.evaluate(() => { window.gameplay.race.player.fuel = 44; });
      await expect.poll(async () => Number(await page.locator('#fuel-meter').getAttribute('aria-valuenow'))).toBeLessThan(77);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-color-cockpit.png'), scale: 'css' });
    });
  });
}
