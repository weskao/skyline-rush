import { ciTimeout } from './helpers/ci.js';
import { expect, test, waitForHome } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

test('wide desktop shows the complete live standings next to the rank and clock', async ({ page }, info) => {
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
    return { rank: { x:rank.left, right:rank.right, top:rank.top, bottom:rank.bottom }, board: { x:board.left, y:board.top, w:board.width, bottom:board.bottom },
      map: { x:map.left, y:map.top }, clock: { x:clock.left, y:clock.top }, viewport: { w:innerWidth,h:innerHeight } };
  });
  let geometry = await measure();
  expect(geometry.board.x - geometry.rank.right).toBeGreaterThanOrEqual(16);
  expect(Math.abs(geometry.board.y - geometry.rank.top)).toBeLessThanOrEqual(4);
  expect(geometry.board.w).toBeLessThan(geometry.viewport.w*.19);
  expect(geometry.board.x + geometry.board.w).toBeLessThan(geometry.map.x - 20);
  // The clock is a row of the rank plate, inset by the plate's own padding.
  expect(geometry.clock.x - geometry.rank.x).toBeGreaterThan(8);
  expect(geometry.clock.x - geometry.rank.x).toBeLessThan(20);
  expect(geometry.clock.y).toBeLessThan(geometry.rank.bottom);
  await expect.poll(() => page.evaluate(() => {
    const above = Number(document.querySelector('#position').textContent);
    const inRows = Number(document.querySelector('#leaderboard .racer.is-player span').textContent);
    return above >= 1 && above <= 8 && inRows === above;
  })).toBe(true);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-live-standings.png'), scale: 'css' });

  await page.emulateMedia({ forcedColors: 'active' });
  await expect.poll(async () => {
    geometry = await measure();
    return geometry.board.x - geometry.rank.right;
  }).toBeGreaterThan(25);
  await expect(rows).toHaveCount(8);
  await expect(player).toBeVisible();
});
