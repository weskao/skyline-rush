import { RACE_TRACKS } from '../src/game.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { expect, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, locale: 'en-US', hasTouch: false, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.context().route(url => /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), route => route.abort());
  await page.addInitScript(tracks => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(tracks));
    localStorage.setItem('skyline-rush-music', 'off');
  }, Object.keys(RACE_TRACKS));
});

test('a completed campaign keeps its real victory and Race again without a Next action', async ({ gameplayPage: page }, info) => {
  test.setTimeout(ciTimeout(110_000));
  await waitForHome(page);
  await waitForWorldFrame(page);
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  await page.evaluate(() => {
    const { race } = window.gameplay;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
  await page.setViewportSize({ width: 1920, height: 1080 });
  const overlay = page.locator('#race-overlay');
  await settled(overlay.locator('.overlay-content'));
  await expect(overlay.locator('#overlay-title')).toHaveAttribute('data-outcome', 'victory');
  const stats = overlay.locator('#result-stats');
  await expect(stats.locator(':scope > div').nth(0).locator('strong')).toHaveText(/^1\s*\/\s*8$/);
  await expect(stats.locator(':scope > div').nth(1).locator('strong')).toHaveText(/^01:20/);
  await expect(stats.locator('.result-trophy-art')).toBeVisible();
  const next = overlay.locator('#next-button');
  const again = overlay.locator('#again-button');
  const choose = overlay.locator('#choose-track');
  for (const [width, height] of [[1920,1080],[1100,720],[1440,900],[1920,1080]]) {
    await page.setViewportSize({ width, height });
    await expect(overlay).not.toHaveAttribute('data-action-rail', '');
    await expect(next).toBeHidden();
    await expect(again).toHaveAttribute('data-primary-action', '');
    await expect(again).toBeFocused();
    await expect(again).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Tab');
  await expect(choose).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(again).toBeFocused();
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('victory-without-next.png'), scale: 'css' });
});
