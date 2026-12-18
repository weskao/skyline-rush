import { test, dressedAs, glbRoots, programs } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { useGarageRoadView } from './helpers/garage-browser.js';
import { expect } from '@playwright/test';

test('Cyan GT equips from Garage and has four separate tail lamps and exhaust outlets in a race', async ({ gameplayPage: page, gameplayURL }) => {
  test.setTimeout(ciTimeout(120000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
    for (const key of ['music','sound']) localStorage.setItem('skyline-rush-'+key, 'off');
    // The Cyan Widebody GT unlocks at 24 Career stars: eight tracks at three stars each.
    localStorage.setItem('skyline-rush-stars', JSON.stringify({ coast: 3, neon: 3, canyon: 3, aurora: 3, spiral: 3, taipei: 3, tokyo: 3, alpine: 3 }));
  });
  await page.goto(gameplayURL);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#garage-button').click();
  await useGarageRoadView(page);
  const car = page.locator('#garage-screen [data-car="cyan-widebody-gt"]');
  await expect(car).toHaveAccessibleName('Cyan Widebody GT');
  await car.click();
  await expect(car).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(25000) }).toBe('cyan-widebody-gt');
  await test.info().attach('cyan-gt-garage', { body: await page.screenshot(), contentType: 'image/png' });
  await page.reload();
  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(25000) }).toBe('cyan-widebody-gt');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(25000) });
  expect(await glbRoots(page)).toBe(1);
  expect(await page.evaluate(() => [1,2,3,4].every(i =>
    window.gameScene.player.getObjectByName('nozzle_rear_0'+i) &&
    window.gameScene.player.getObjectByName('tail_ring_0'+i)))).toBe(true);
  const before = await programs(page);
  await page.waitForTimeout(1200);
  expect(await programs(page)).toBe(before);
  await test.info().attach('cyan-gt-race', { body: await page.screenshot(), contentType: 'image/png' });
  expect(errors).toEqual([]);
});
