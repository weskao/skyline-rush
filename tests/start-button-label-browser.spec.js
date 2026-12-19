import { test, expect, gotoHome } from './helpers/test.js';

// A label wider than the Start button used to grow the button past the intro panel, where the panel's overflow clipped
// the text and the arrow. Start keeps its size and the label wraps to at most two lines inside it.
const LONG_LABEL = { 'en-US': 'Start the race now', 'zh-TW': '立即開始比賽並選擇賽道' };

for (const locale of ['en-US', 'zh-TW']) for (const [width, height] of [[320, 640], [390, 844], [844, 390]]) {
  test.describe(`Start label ${locale} ${width}x${height}`, () => {
    test.use({ locale, viewport: { width, height } });

    for (const showcase of [false, true]) test(`long label stays inside a same-size button, in at most 2 lines${showcase ? ' (airflow showcase)' : ''}`, async ({ page }) => {
      await gotoHome(page);
      if (showcase) {
        await page.locator('#home-airflow-toggle').click();
        await expect(page.locator('body')).toHaveClass(/airflow-active/);
      }
      await page.evaluate(() => document.fonts.ready);
      const start = page.locator('#start-button');
      const before = await start.boundingBox();
      await start.locator('span').evaluate((span, text) => { span.textContent = text; }, LONG_LABEL[locale]);
      const after = await start.boundingBox();
      expect(after.height, 'button height unchanged').toBeCloseTo(before.height, 0);
      // Short landscape homes put Start in a fixed right rail outside the setup panel, including with AIRFLOW off.
      const limit = showcase || (width > height && height <= 500) ? width : await page.locator('#intro').evaluate(el => el.getBoundingClientRect().right);
      expect(after.x + after.width, 'button stays inside its container').toBeLessThanOrEqual(limit + 1);
      const label = await start.locator('span').evaluate(span => {
        const range = document.createRange();
        range.selectNodeContents(span);
        const rects = [...range.getClientRects()];
        const lines = new Set(rects.map(rect => Math.round(rect.top)));
        const button = span.parentElement.getBoundingClientRect();
        const arrow = span.nextElementSibling.getBoundingClientRect();
        return {
          lines: lines.size,
          clipped: span.scrollHeight > span.clientHeight + 1 || span.scrollWidth > span.clientWidth + 1,
          fitsPlate: rects.every(rect => rect.left >= button.left - 1 && rect.right <= arrow.left + 1 &&
            rect.top >= button.top - 1 && rect.bottom <= button.bottom + 1),
        };
      });
      expect(label.lines, 'label lines').toBeLessThanOrEqual(2);
      expect(label.clipped, 'label is not cut off').toBe(false);
      expect(label.fitsPlate, 'text stays within the plate and clear of the arrow').toBe(true);
    });
  });
}

test('Airflow fits two complete English lines on the compact rail without its webfont', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/fonts/**', route => route.abort());
  await gotoHome(page);
  await page.locator('#home-airflow-toggle').click();
  await expect(page.locator('body')).toHaveClass(/airflow-active/);
  const button = page.locator('#start-button');
  await expect(button).toBeInViewport({ ratio: 1 });
  const result = await button.evaluate(node => {
    const label = node.querySelector('span');
    const before = node.getBoundingClientRect();
    label.textContent = 'Start the race now on this course';
    const after = node.getBoundingClientRect();
    const arrow = node.querySelector('svg').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = [...range.getClientRects()];
    return {
      sameSize: before.width === after.width && before.height === after.height,
      arrowStaysPut: Math.abs(node.querySelector('svg').getBoundingClientRect().left - arrow.left) < 1,
      lines: new Set(lines.map(line => line.top)).size,
      labelFits: label.scrollHeight <= label.clientHeight + 1 && label.scrollWidth <= label.clientWidth + 1,
      insidePlate: lines.every(line => line.top >= after.top && line.bottom <= after.bottom &&
        line.left >= after.left && line.right <= arrow.left),
    };
  });
  expect(result).toEqual({ sameSize: true, arrowStaysPut: true, lines: 2, labelFits: true, insidePlate: true });
});
