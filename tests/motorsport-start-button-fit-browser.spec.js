import { expect, gotoHome, settled, test } from './helpers/test.js';

const matrix = [
  { name: 'desktop', viewports: [[1920, 1080], [1440, 900], [1280, 720], [956, 440]] },
  { name: 'phone', touch: true, viewports: [[320, 568], [390, 844], [430, 932], [568, 320], [743, 340], [844, 390], [901, 440], [932, 430], [956, 440], [1000, 500]] },
  { name: 'tablet', touch: true, viewports: [[820, 1180], [1024, 768], [1180, 820]] },
  { name: 'vertical fold', touch: true, viewports: [[844, 390]], fold: 'vertical' },
  { name: 'horizontal fold', touch: true, viewports: [[600, 900]], fold: 'horizontal' },
  { name: 'forced colors', viewports: [[956, 440]], forcedColors: 'active' },
];
for (const { name, touch = false, viewports, fold, forcedColors = 'none' } of matrix) {
  test.describe(name, () => {
    const [width, height] = viewports[0];
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', forcedColors });

    for (const [locale, label] of [['en', 'Start race'], ['zh-TW', '開始比賽']]) {
      test(`Start race text and arrow fit without wrapping in ${locale}`, async ({ page }) => {
        await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
        if (fold) {
          const segments = fold === 'vertical'
            ? [{ left: 0, top: 0, width: 410, height }, { left: 434, top: 0, width: 410, height }]
            : [{ left: 0, top: 0, width, height: 438 }, { left: 0, top: 462, width, height: 438 }];
          await page.addInitScript(value => {
            Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
            Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => value });
          }, segments);
        }
        await gotoHome(page);
        if (fold) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', fold);
        const start = page.getByRole('button', { name: label, exact: true });
        await settled(start);
        await expect(start).toBeEnabled();
        await page.evaluate(() => document.fonts.ready);
        for (const [w, h] of viewports) {
          await page.setViewportSize({ width: w, height: h });
          const fit = await start.evaluate(button => {
            const box = button.getBoundingClientRect();
            const arrow = button.querySelector('svg').getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(button.querySelector('span'));
            const text = range.getBoundingClientRect();
            const labelInside = text.left >= box.left + 2 && text.right <= arrow.left - 2
              && text.top >= box.top + 2 && text.bottom <= box.bottom - 2;
            const arrowInside = arrow.right <= box.right - 2 && arrow.top >= box.top + 2
              && arrow.bottom <= box.bottom - 2;
            const hit = button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
            return { lines: range.getClientRects().length, labelInside, arrowInside, hit };
          });
          expect(fit, `${name} ${w}×${h} ${locale}`).toEqual({ lines: 1, labelInside: true, arrowInside: true, hit: true });
        }
      });
    }
  });
}
