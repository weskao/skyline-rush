import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { replaceFrameHook } from './helpers/film-probe.js';

test.use({ startupSeen: false, cinematicSeen: false, lowGraphics: false, viewport: { width: 1440, height: 900 } });

test('the live desktop title uses its own lens instead of cropping the car with the Home panel fit', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(75_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false, homeHero: true })));
  // Hold the title to inspect the real submitted camera, not the restored gameplay camera.
  // Other opening browser tests cover the uninterrupted clock and handoff.
  await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
    const response = await route.fetch(), source = await response.text(), anchor = 'at(now) {';
    expect(source).toContain(anchor);
    await route.fulfill({ response, body: source.replace(anchor, anchor + ' return previous + 15500;') });
  });
  await page.route(url => url.pathname === '/src/world-cinematic-frames.ts', async route => {
    const response = await route.fetch(), source = await response.text();
    const anchor = 'practical.draw(opening.shot, opening.progress, submit,';
    // Instrument the submit within the existing paint and light wrappers.
    await route.fulfill({ response, body: replaceFrameHook(source, anchor, `practical.draw(opening.shot, opening.progress, () => {
      const result = submit();
      if (opening.shot === '11-logo-reveal') {
        const coordinates = [];
        for (const x of [-1.05, 1.05]) for (const y of [0, 1.35]) for (const z of [-2.52, 2.43])
          coordinates.push(new Vector3(x, y, z).applyMatrix4(actor.matrixWorld).project(camera).x);
        window.titleLens = { offset: camera.filmOffset, cropped: Boolean(camera.view?.enabled), left: Math.min(...coordinates), right: Math.max(...coordinates) };
      }
      return result;
    },`) });
  });
  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click();
  await page.waitForFunction(() => !!window.titleLens, null, { timeout: ciTimeout(30_000) });
  await expect(page.locator('#world')).toHaveAttribute('data-opening-venue', 'coast');
  const lens = await page.evaluate(() => window.titleLens);
  expect(lens.offset).toBe(0);
  expect(lens.cropped).toBe(false);
  expect(lens.left).toBeGreaterThan(-.94);
  expect(lens.right).toBeLessThan(.94);
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-button')).toBeFocused();
});
