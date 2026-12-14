import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

for (const [width, height, hasTouch, locale] of [
  [320, 740, true, 'en-US'], [360, 800, true, 'en-US'], [390, 844, true, 'en-US'],
  [320, 740, true, 'zh-TW'], [568, 320, true, 'en-US'],
  [820, 1180, true, 'en-US'], [1440, 900, false, 'en-US'],
]) {
  test.describe(`Garage dock ${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch, locale, reducedMotion: 'reduce' });
    test('all labels stay on the beveled button face without overlapping other tabs', async ({ page }, info) => {
      await gotoHome(page);
      await openGarage(page, hasTouch ? 'tap' : 'click');
      await openGarageSection(page, 'store');
      await page.evaluate(() => document.fonts.ready);
      const nav = page.locator('.garage-section-nav');
      const tabs = nav.locator('button:visible');
      await expect(tabs).toHaveCount(6);
      if (locale === 'en-US') {
        await expect(nav.getByRole('button', { name: 'Demo Store', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(nav.getByRole('button', { name: 'Collection', exact: true })).toBeVisible();
      }
      const metrics = await tabs.evaluateAll(buttons => buttons.map(button => {
        const bounds = button.getBoundingClientRect();
        const label = button.querySelector('.garage-section-label');
        const range = document.createRange();
        range.selectNodeContents(label);
        const glyphs = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
        const slant = getComputedStyle(button, '::before').clipPath.match(/^polygon\(([\d.]+)px/)?.[1];
        const minClearance = Math.min(...glyphs.map(rect => {
          const rising = Number(slant || 0) * (bounds.bottom - rect.top) / bounds.height;
          const falling = Number(slant || 0) * (rect.bottom - bounds.top) / bounds.height;
          return Math.min(rect.left - bounds.left - rising, bounds.right - rect.right - falling);
        }));
        return {
          name: button.getAttribute('aria-label'),
          text: label.innerText,
          width: bounds.width,
          height: bounds.height,
          lines: glyphs.length,
          minClearance,
          fitsVertically: glyphs.every(rect => rect.top >= bounds.top && rect.bottom <= bounds.bottom),
          hit: button.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)),
        };
      }));
      if (width <= 430) {
        expect(Math.max(...metrics.map(tab => tab.width)) - Math.min(...metrics.map(tab => tab.width))).toBeLessThan(0.1);
        expect(new Set(metrics.map(tab => tab.height)).size).toBe(1);
      }
      for (const metric of metrics) {
        expect.soft(metric.width, metric.name).toBeGreaterThanOrEqual(43.99);
        expect.soft(metric.height, metric.name).toBeGreaterThanOrEqual(43.99);
        expect.soft(metric.minClearance, metric.name).toBeGreaterThanOrEqual(0);
        expect.soft(metric).toMatchObject({ fitsVertically: true, hit: true });
      }
      if (process.env.MOTORSPORT_VISUAL) await nav.screenshot({ path: info.outputPath('garage-dock.png'), scale: 'css' });
    });
  });
}

test('the Garage header distinguishes finish inspection, demo menu and close', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
  const garage = page.locator('#garage-screen');
  const menu = garage.getByRole('button', { name: 'Back to demo menu', exact: true });
  const done = garage.getByRole('button', { name: 'Done', exact: true });
  await expect.soft(menu.locator('svg[data-panel-glyph="menu"]')).toBeVisible();
  await garage.locator('button[data-demo-id="thruster-ion"]').click();
  await garage.getByRole('button', { name: 'Inspect preview', exact: true }).click();
  await expect(garage).toHaveAttribute('data-page', 'studio');
  await openGarageSection(page, 'store');
  await expect.soft(done.locator('svg[data-panel-glyph="finish"]')).toBeVisible();
  await expect(menu).toBeVisible();
  const header = garage.locator('.garage-heading');
  const boxes = await Promise.all([done, menu, garage.locator('#garage-close')].map(button => button.boundingBox()));
  for (let i = 0; i < boxes.length; i++) {
    expect(boxes[i].width).toBeGreaterThanOrEqual(43.99);
    expect(boxes[i].height).toBeGreaterThanOrEqual(43.99);
    if (i > 0) expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].width - 0.25);
  }
  if (process.env.MOTORSPORT_VISUAL) await header.screenshot({ path: info.outputPath('garage-header.png'), scale: 'css' });
  await done.click();
  await expect(garage).toHaveAttribute('data-page', 'home');
  await menu.click();
  await expect(menu).toBeHidden();
});
