import { test, expect, gotoHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// Exercise the real mounted speedometer with its shipped fonts and styles.
// Sample each digit count synchronously in one browser task; restore the live value before the next race tick.
const cases = [
  { width: 1440, height: 900, touch: false },
  { width: 1024, height: 768, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 320, height: 740, touch: true },
  { width: 844, height: 390, touch: true },
];
for (const { width, height, touch } of cases) {
  test.describe(`speedometer at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    test('speed unit stays in place through one, two and three digits', async ({ page }) => {
      test.setTimeout(ciTimeout(90_000));
      await gotoHome(page);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
      const speed = page.locator('#speed');
      await expect(speed).toBeVisible();
      // Keep the glyph edge readable on snow, bright road markings and dark streets without changing fill colors.
      await expect(speed).toHaveCSS('-webkit-text-stroke-color', 'rgb(8, 22, 41)');
      await expect(speed).toHaveCSS('paint-order', 'stroke');
      expect(await speed.evaluate(node => parseFloat(getComputedStyle(node).webkitTextStrokeWidth))).toBeGreaterThanOrEqual(.8);
      const positions = await speed.evaluate(async node => {
        await document.fonts.ready;
        const previous = node.textContent;
        const unit = node.nextElementSibling;
        if (!unit) throw Error('Speed unit missing');
        try {
          return [0, 9, 10, 99, 100, 450, 444, 888, 999].map(value => {
            node.textContent = String(value);
            const unitRect = unit.getBoundingClientRect();
            return { x: unitRect.left, left: node.getBoundingClientRect().left, right: unitRect.right, width: innerWidth };
          });
        } finally { node.textContent = previous; }
      });
      if (width >= 1200 && height >= 701 || width >= 360 && width <= 760 && height >= 800 && height > width) {
        const geometry = await page.locator('.speedometer').evaluate(node => {
          const ticks = [...node.querySelectorAll('.speed-ticks > i')].map(tick => tick.getBoundingClientRect());
          const gauge = node.querySelector('.speed-ticks').getBoundingClientRect();
          const digits = node.querySelector('.speed-number').getBoundingClientRect();
          return { count: ticks.length, raised: ticks[11].top < ticks[0].top - 15 && ticks[11].top < ticks[23].top - 15,
            inside: digits.top >= gauge.top && digits.bottom <= gauge.bottom + 1 };
        });
        expect(geometry).toEqual({ count: 24, raised: true, inside: true });
        const image = await page.screenshot();
        await test.info().attach('motorsport-live-cockpit', { body: image, contentType: 'image/png' });
      }
      const offsets = positions.map(p => p.x - p.left);
      expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThanOrEqual(1);
      for (const p of positions) {
        expect(p.left).toBeGreaterThanOrEqual(0);
        expect(p.right).toBeLessThanOrEqual(p.width);
      }
    });
  });
}
