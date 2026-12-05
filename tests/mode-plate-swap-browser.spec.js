import { expect, gotoHome, test } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';

for (const item of [
  { plate: 'time', mode: 'endless', label: '無盡公路', viewport: { width: 1440, height: 900 }, touch: false, index: 1 },
  { plate: 'endless', mode: 'time', label: '計時挑戰', viewport: { width: 390, height: 844 }, touch: true, index: 9 },
]) {
  test.describe(item.label, () => {
    test.use({ viewport: item.viewport, hasTouch: item.touch, reducedMotion: 'reduce' });
    test('retains the slot art while selecting and launching the new mode', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('skyline-rush-locale', 'zh-TW'));
      await gotoHome(page);
      await openLobbyModes(page, item.touch ? 'tap' : 'click');
      const gallery = page.locator('#lobby-mode-options');
      const tile = gallery.locator('button[data-race-mode]').nth(item.index);
      await expect(tile).toHaveAccessibleName(item.label, { exact: true });
      await expect(tile).toHaveAttribute('data-mode-plate', item.plate);
      await expect(tile.locator('img')).toHaveAttribute('src', new RegExp('/' + item.mode + '@3x\\.webp$'));
      if (!item.touch) {
        expect(await tile.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('featured-time@3x.webp');
      }
      await (item.touch ? tile.tap() : tile.click());
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', item.mode);
      await page.locator('#mode-gallery-done')[item.touch ? 'tap' : 'click']();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/);
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', item.mode);
    });
  });
}
