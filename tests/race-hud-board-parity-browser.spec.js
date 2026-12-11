import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// 18-05 board parity (docs/designs/motorsport-ui-overhaul/board-parity-18-05.md): the desktop race HUD
// left column matches the race-hud-desktop board's spacing.
test.describe('desktop race HUD board parity', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });

  test('left column shares one edge and breathes', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(90_000));
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-hud-mode', 'hybrid');
    });
    await page.reload();
    await waitForHome(page);
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
    await expect(page.locator('#style-score')).toBeVisible();
    await expect(page.locator('.mode-indicator')).toBeVisible();

    // One browser task: the chip is re-placed on layout events, so read every block together.
    const hud = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      return { stat: rect('.position-stat'), chip: rect('.mode-indicator'), clock: rect('#race-clock'), score: rect('#style-score') };
    });
    expect(hud.chip.left, 'flight chip shares the rank column edge').toBeCloseTo(hud.stat.left, 0);
    expect(hud.chip.top - hud.stat.bottom, 'gap under the rank column').toBeGreaterThanOrEqual(8);
    expect(hud.score.top - hud.clock.bottom, 'style score clears the timer card').toBeGreaterThanOrEqual(8);
    // Telemetry stays frameless (owner, 2026-12-11; 06aa33e1): guarded by tutorial-reference-hud-browser.spec.js.
  });
});
