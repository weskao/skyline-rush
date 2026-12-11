import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 }, locale: 'zh-TW' });

test('a Nitro finger tap between physics frames spends exactly one charge', async ({ gameplayPage: page }) => {
  await waitForHome(page);
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
  const nitro = page.locator('#nitro-meter');
  const button = page.locator('#touch-controls [data-control="nitro"]');
  await expect(button).toBeVisible();
  await page.evaluate(() => {
    const { player } = window.gameplay.race;
    player.nitro = 2;
    player.effects.ghost = 30;
  });
  await expect(nitro).toHaveAttribute('aria-valuenow', '2');
  // Deliver both pointer events in the same event-loop turn, before physics can sample a hold.
  await button.evaluate(node => {
    const init = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true };
    node.dispatchEvent(new PointerEvent('pointerdown', init));
    node.dispatchEvent(new PointerEvent('pointerup', init));
  });
  await expect(nitro).toHaveAttribute('data-nitro-state', 'active');
  await expect(nitro).toHaveAttribute('aria-valuenow', '1');
  expect(await page.evaluate(() => window.gameplay.race.player.nitroUses)).toBe(1);
  await expect(page.locator('body')).not.toHaveClass(/\bboost-draining\b/);
});
