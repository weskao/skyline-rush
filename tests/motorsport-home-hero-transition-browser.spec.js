import { test } from './helpers/gameplay-browser.js';
import { expect, openGarage, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test('the automatic Home shot yields to Garage, returns to Home, and never enters the race lens', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(100_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await waitForHome(page);
  await waitForWorldFrame(page);
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-home-hero', 'true');
  await openGarage(page);
  await expect(world).not.toHaveAttribute('data-home-hero', 'true');
  await page.locator('#garage-close').click();
  await expect(page.locator('#garage-screen')).toBeHidden();
  await expect(world).toHaveAttribute('data-home-hero', 'true');
  await page.evaluate(() => {
    const { camera, composer } = window.gameScene;
    const original = composer.render.bind(composer);
    composer.render = (...args) => {
      if (window.gameplay.race.phase !== 'ready') window.firstHeroRaceFrame ??= { fov: camera.fov, shift: camera.filmOffset };
      return original(...args);
    };
  });
  await page.locator('#start-button').click();
  await expect.poll(() => page.evaluate(() => window.firstHeroRaceFrame), { timeout: ciTimeout(35_000) }).toEqual({ fov: 64, shift: 0 });
  await expect(world).not.toHaveAttribute('data-home-hero', 'true');
});
