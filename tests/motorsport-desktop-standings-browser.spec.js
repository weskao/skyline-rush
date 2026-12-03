import { ciTimeout } from './helpers/ci.js';
import { expect, test, waitForHome } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('wide desktop stacks the complete live standings below the rank without moving the clock', async ({ page }, info) => {
  test.setTimeout(ciTimeout(70_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await page.goto('/');
  await waitForHome(page);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(22_000) });
  const rows = page.locator('#leaderboard .racer');
  await expect(rows).toHaveCount(8);
  const player = page.locator('#leaderboard .racer.is-player');
  await expect(player).toBeVisible();
  const measure = async () => page.evaluate(() => {
    const read = (selector) => document.querySelector(selector).getBoundingClientRect();
    const rank = read('.position-stat'), board = read('#leaderboard');
    const map = read('#race-route-map'), clock = read('#race-clock');
    return { rank: { x:rank.left, bottom:rank.bottom }, board: { x:board.left, y:board.top, w:board.width, bottom:board.bottom },
      map: { y:map.top }, clock: { x:clock.left, y:clock.top }, viewport: { w:innerWidth,h:innerHeight } };
  });
  let geometry = await measure();
  expect(Math.abs(geometry.rank.x-geometry.board.x)).toBeLessThanOrEqual(4);
  expect(geometry.board.y - geometry.rank.bottom).toBeGreaterThanOrEqual(4);
  expect(geometry.board.y - geometry.rank.bottom).toBeLessThanOrEqual(16);
  expect(geometry.board.w).toBeLessThan(geometry.viewport.w*.19);
  expect(geometry.board.bottom).toBeLessThan(geometry.map.y - 20);
  expect(geometry.clock.x).toBeGreaterThan(geometry.viewport.w*.8);
  expect(geometry.clock.y).toBeLessThan(geometry.viewport.h*.25);
  await expect.poll(() => page.evaluate(() => {
    const above = Number(document.querySelector('#position').textContent);
    const inRows = Number(document.querySelector('#leaderboard .racer.is-player span').textContent);
    return above >= 1 && above <= 8 && inRows === above;
  })).toBe(true);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-live-standings.png'), scale: 'css' });

  await page.emulateMedia({ forcedColors: 'active' });
  await expect.poll(async () => {
    geometry = await measure();
    return geometry.board.x - geometry.rank.x;
  }).toBeGreaterThan(25);
  await expect(rows).toHaveCount(8);
  await expect(player).toBeVisible();
});
