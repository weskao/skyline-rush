import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('wide Classic gives the real desktop speed dial a round face without replacing its reading', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(70_000));
  await waitForHome(page);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(22_000) });
  const dial = page.locator('.speedometer');
  const face = () => dial.evaluate(node => getComputedStyle(node,'::before').content);
  await expect.poll(face).toBe('""');
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('.speed-ticks > i')).toHaveCount(24);
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => Number(document.querySelector('#speed').textContent))).toBeGreaterThan(0);
  const box = await dial.boundingBox();
  const map = await page.locator('#race-route-map').boundingBox();
  const clock = await page.locator('#race-clock').boundingBox();
  expect(box.x).toBeGreaterThan(map.x + map.width + 40);
  expect(box.y).toBeGreaterThan(clock.y + clock.height + 40);
  if (process.env.MOTORSPORT_VISUAL) {
    await expect(page.locator('#countdown')).toBeHidden();
    await page.screenshot({ path: info.outputPath('desktop-speed-face.png'), scale: 'css' });
  }
  await page.emulateMedia({forcedColors:'active'});
  await expect.poll(face).toBe('none');
  await expect(dial.locator('#speed')).toBeVisible();
  await expect(dial.locator('#speed-needle')).toHaveCount(1);
});
