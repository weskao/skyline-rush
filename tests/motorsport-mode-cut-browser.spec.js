import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
  test.describe(width + '×' + height, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('secondary mode cutouts leave keyboard, pointer and touch selection intact', async ({ page }, info) => {
      test.setTimeout(ciTimeout(75_000));
      await gotoHome(page);
      await openLobbyModes(page);
      const gallery = page.locator('#lobby-mode-options');
      await settled(gallery);
      const free = gallery.locator('button[data-race-mode="free"]');
      const classic = gallery.locator('button[data-race-mode="classic"]');
      await free.scrollIntoViewIfNeeded();
      const bounds = await free.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      const rim = () => free.evaluate(el => {
        const v = getComputedStyle(el, '::before');
        return { cut: v.clipPath, background: v.backgroundImage, pointer: v.pointerEvents };
      });
      const idle = await rim();
      expect(idle.cut).toMatch(/^polygon/);
      expect(idle.pointer).toBe('none');
      if (!touch) {
        await free.hover();
        await expect.poll(async () => (await rim()).background).not.toBe(idle.background);
        expect(await free.boundingBox()).toEqual(bounds);
        await expect(classic).toHaveAttribute('aria-pressed', 'true');
        await free.focus();
        await free.press('Enter');
      } else await free.tap();
      await expect(free).toHaveAttribute('aria-pressed', 'true');
      await expect(classic).toHaveAttribute('aria-pressed', 'false');
      if (process.env.MOTORSPORT_VISUAL)
        await page.screenshot({ path: info.outputPath('mode-cut-after-selection.png'), scale: 'css' });
      await page.emulateMedia({ forcedColors: 'active' });
      await expect.poll(async () => (await rim()).cut).toBe('none');
      await expect(free).toHaveAttribute('aria-pressed', 'true');
    });
  });
}
