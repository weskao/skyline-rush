import { expect } from '@playwright/test';
import { captureHooks, dressedAs, test } from './helpers/gameplay-browser.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';
import { seedAllCars } from './helpers/gt-progress.js';
import { waitForHome, waitForWorldFrame } from './helpers/test.js';

for (const { car, quality, viewport } of [
  { car: 'riftfin-t2', quality: 'low', viewport: { width: 844, height: 390 } },
  { car: 'solar-vortex-gt', quality: 'low', viewport: { width: 1058, height: 652 } },
]) {
  test(`${car}: Coast custom race starts with front and rear lights on, then restores daylight`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(100_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (/THREE\.WebGLProgram|WebGL: INVALID/i.test(message.text())) errors.push(message.text());
    });
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await captureHooks(page);
    await seedAllCars(page);
    await page.addInitScript(({ car, quality }) => {
      localStorage.setItem('skyline-rush-car', JSON.stringify(car));
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality, enabled: true }));
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
    }, { car, quality });

    const levels = () => page.evaluate(() => {
      const actor = window.gameScene.player.children.find(o => o.userData.garageModel);
      let front = 0, rear = 0;
      actor?.traverseVisible(o => {
        if (!o.isMesh) return;
        for (const m of [o.material].flat()) {
          if (m.name === 'front running lens') front = Math.max(front, m.emissiveIntensity);
          if (m.name === 'rear running lens' || m.name === 'solar_paint') rear = Math.max(rear, m.emissiveIntensity);
        }
      });
      return { front, rear };
    });
    for (const day of [false, true]) {
      await page.goto(gameplayURL, { waitUntil: 'domcontentloaded' });
      await waitForHome(page);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();

      await clickLobbyOption(page, 'button[data-race-mode="custom"]');
      await page.locator('#race-mode-rules > summary').click();
      const picker = page.locator('#race-visual-preset + .custom-select');
      await picker.getByRole('combobox').click();
      await picker.getByRole('option', { name: day ? 'Daylight' : 'Night', exact: true }).click();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/, { timeout: ciTimeout(45_000) });
      await waitForWorldFrame(page);
      await expect.poll(() => dressedAs(page), { timeout: ciTimeout(20_000) }).toBe(car);
      expect(await page.evaluate(() => window.gameplay.race.trackId)).toBe('coast');
      if (day) {
        expect(await page.evaluate(() => window.gameplay.race.session.presentation.visualPreset)).toBe('day');
        await expect.poll(levels).toEqual({ front: 0, rear: 0 });
      } else {
        await expect.poll(levels).toEqual(expect.objectContaining({ front: 1.8, rear: expect.any(Number) }));
        expect((await levels()).rear).toBeGreaterThan(.5);
        if (process.env.NIGHT_CAR_SHOTS) await page.screenshot({ path: `${process.env.NIGHT_CAR_SHOTS}/${car}-chase.png` });
      }
    }
    expect(errors).toEqual([]);
  });
}
