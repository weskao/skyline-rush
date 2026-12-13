import { expect, gotoHome, test } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';

for (const [width, height, locale] of [[1920, 1080, 'en'], [1440, 900, 'zh-TW'], [1050, 760, 'en']]) {
  test.describe(`wide mode artboard ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });
    test('the three poster icons and first text lines share the same top band', async ({ page }, info) => {
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
        };
      }, locale);
      await gotoHome(page);
      await openLobbyModes(page);
      await page.evaluate(() => document.fonts.ready);
      const cards = page.locator('#mode-gallery-catalog > button:is([data-race-mode="classic"], [data-mode-plate="time"], [data-race-mode="elimination"])');
      const rows = await cards.evaluateAll(nodes => nodes.map(node => {
        const card = node.getBoundingClientRect();
        const icon = node.querySelector('.mode-glyph').getBoundingClientRect();
        const label = node.lastElementChild;
        const range = document.createRange();
        range.selectNodeContents(label);
        const text = range.getBoundingClientRect();
        return {
          icon: icon.top - card.top, title: text.top - card.top,
          textEnd: text.bottom - card.top, height: card.height,
          leftPad: text.left - card.left, rightPad: card.right - text.right,
        };
      }));
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        expect(row.icon).toBeGreaterThanOrEqual(14);
        expect(row.icon).toBeLessThanOrEqual(33);
        expect(row.title).toBeLessThanOrEqual(83);
        expect(row.textEnd).toBeLessThanOrEqual(Math.min(148, row.height * .65));
        expect(row.leftPad).toBeGreaterThanOrEqual(12);
        expect(row.rightPad).toBeGreaterThanOrEqual(12);
        expect(Math.abs(row.icon - rows[0].icon)).toBeLessThanOrEqual(1);
        expect(Math.abs(row.title - rows[0].title)).toBeLessThanOrEqual(1);
      }
      await expect(cards.nth(1)).toHaveAttribute('data-race-mode', 'endless');
      await cards.nth(1).click();
      await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'true');
      if (process.env.MOTORSPORT_VISUAL) {
        await page.screenshot({ path: info.outputPath('mode-poster-label-rows.png'), scale: 'css' });
      }
      await page.locator('#mode-gallery-done').click();
      await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
    });
  });
}
