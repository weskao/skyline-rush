import { expect, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

const fold = [{ left: 0, top: 0, width: 410, height: 390 },
  { left: 434, top: 0, width: 410, height: 390 }];
const devices = [
  ['phone portrait', 320, 740, true],
  ['phone landscape', 844, 390, true],
  ['foldable', 844, 390, true],
  ['tablet', 820, 1180, true],
  ['desktop', 1440, 900, false],
];

for (const [device, width, height, touch] of devices) {
  for (const locale of ['en-US', 'zh-TW']) {
    test.describe(`${device} · ${locale}`, () => {
      test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale });
      test('drift canvas fills the usable catalog width and playback fits', async ({ page }, testInfo) => {
        if (device === 'foldable') {
          await page.addInitScript(segments => {
            Object.defineProperty(window, 'viewport', { configurable: true, value: undefined });
            Object.defineProperty(window, 'getWindowSegments', { configurable: true, value: () => segments });
          }, fold);
        }
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await openGarage(page);
        if (device === 'foldable') await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
        await openGarageSection(page, 'effects');
        const originalOverflow = await page.locator('.garage-catalog-scroll').evaluate(el => el.scrollWidth - el.clientWidth);
        await page.locator('[data-skin="drift-trail-rainbow"] .garage-skin-preview-hitarea').click();
        const preview = page.locator('[data-vfx-category="drift-trail"] [data-drift-preview]');
        await preview.scrollIntoViewIfNeeded();
        await expect(preview).toHaveAttribute('data-live', 'true');
        const playback = preview.getByRole('button', { name: locale === 'zh-TW' ? '暫停 · 甩尾實景預覽' : 'Pause · Live drift preview' });
        await playback.focus();
        const edges = await preview.evaluate(panel => {
          const catalog = panel.closest('.garage-catalog-scroll');
          const canvas = panel.querySelector('canvas').getBoundingClientRect();
          const button = panel.querySelector('button').getBoundingClientRect();
          const caption = panel.querySelector('figcaption span').getBoundingClientRect();
          const right = catalog.getBoundingClientRect().left + catalog.clientLeft + catalog.clientWidth
            - parseFloat(getComputedStyle(catalog).paddingRight);
          const panelRight = panel.getBoundingClientRect().right;
          const hit = document.elementFromPoint(button.left + button.width / 2, button.top + button.height / 2);
          return { right, panelRight, canvasRight: canvas.right, overflow: catalog.scrollWidth - catalog.clientWidth,
            panelOverflow: panel.scrollWidth - panel.clientWidth, textGap: button.left - caption.right,
            target: Math.min(button.width, button.height), hit: panel.querySelector('button').contains(hit) };
        });
        await testInfo.attach('Panel geometry', { body: JSON.stringify(edges), contentType: 'application/json' });
        expect(Math.abs(edges.right - edges.panelRight)).toBeLessThanOrEqual(1);
        expect(Math.abs(edges.right - edges.canvasRight)).toBeLessThan(0.75);
        expect(edges.overflow).toBeLessThanOrEqual(originalOverflow + 1);
        expect(edges.panelOverflow).toBeLessThanOrEqual(1);
        expect(edges.target).toBeGreaterThanOrEqual(44);
        expect(edges.textGap).toBeGreaterThanOrEqual(4);
        expect(edges.hit).toBe(true);
        await playback.press('Enter');
        await expect(preview).toHaveAttribute('data-motion', 'paused');
        if (process.env.DRIFT_SCREENSHOTS === '1') {
          const bounds = await preview.boundingBox();
          const path = testInfo.outputPath('drift-preview.png');
          await page.screenshot({ path, scale: 'css', animations: 'disabled' });
          await testInfo.attach('Capture bounds', {
            body: JSON.stringify({ device, locale, path, bounds }), contentType: 'application/json',
          });
        }
      });
    });
  }
}
