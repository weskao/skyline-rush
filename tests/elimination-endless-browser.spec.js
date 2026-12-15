import { clickLobbyOption } from './helpers/home-lobby.js';
import { test } from './helpers/gameplay-browser.js';
import { expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

for (const id of ['coast', 'spiral']) {
  test(`Elimination ${id} uses its authored finish and does not end after five collisions`,
    async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(120_000));
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.evaluate(() => localStorage.setItem('skyline-rush-unlocked',
        JSON.stringify(['coast', 'neon', 'canyon', 'aurora', 'spiral'])));
      await page.reload();
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await clickLobbyOption(page, 'button[data-race-mode="elimination"]');
      await clickLobbyOption(page, `[data-track="${id}"]`);
      await expect(page.locator('#race-route-map')).not.toHaveAttribute('data-streaming', /.*/);
      await expect(page.locator('#start-button')).toBeEnabled();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(15_000) });
      const before = await page.evaluate(() => {
        const race = window.gameplay.race;
        race.player.collisions = 5;
        race.player.distance = race.length - 100;
        race.player.speed = 70;
        race.player.cooldown = 5;
        return { mode: race.mode, streaming: !!race.endless, track: race.trackId, distance: race.player.distance };
      });
      expect(before).toMatchObject({ mode: 'elimination', streaming: false, track: id });
      await expect.poll(() => page.evaluate(() => window.gameplay.race.player.distance)).toBeGreaterThan(before.distance);
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(() => {
        const race = window.gameplay.race;
        race.player.distance = race.length - 1;
        race.player.speed = 74;
      });
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
      await expect.poll(() => page.evaluate(() => {
        const race = window.gameplay.race;
        return { phase: race.phase, distance: race.player.distance, finish: race.length, reason: race.result?.endReason };
      })).toEqual({ phase: 'finished', distance: before.distance + 100, finish: before.distance + 100, reason: 'route' });
      expect(errors).toEqual([]);
    });
}
