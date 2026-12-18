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
          left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom,
          width: bounds.width,
          height: bounds.height,
          lines: glyphs.length,
          minClearance,
          fitsVertically: glyphs.every(rect => rect.top >= bounds.top && rect.bottom <= bounds.bottom),
          hit: button.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)),
        };
      }));
      // The compact grid is equal-width. Taller portrait phones let each
      // label use the width it needs, but no two hit targets may overlap.
      if (width <= 360) {
        expect(Math.max(...metrics.map(tab => tab.width)) - Math.min(...metrics.map(tab => tab.width))).toBeLessThan(0.1);
        expect(new Set(metrics.map(tab => tab.height)).size).toBe(1);
      }
      for (const [index, metric] of metrics.entries()) {
        for (const other of metrics.slice(index + 1)) {
          const overlapWidth = Math.min(metric.right, other.right) - Math.max(metric.left, other.left);
          const overlapHeight = Math.min(metric.bottom, other.bottom) - Math.max(metric.top, other.top);
          expect.soft(Math.min(overlapWidth, overlapHeight), `${metric.name} / ${other.name}`).toBeLessThanOrEqual(0);
        }
        expect.soft(metric.width, metric.name).toBeGreaterThanOrEqual(43.99);
        expect.soft(metric.height, metric.name).toBeGreaterThanOrEqual(43.99);
        expect.soft(metric.minClearance, metric.name).toBeGreaterThanOrEqual(0);
        expect.soft(metric).toMatchObject({ fitsVertically: true, hit: true });
      }
      if (process.env.MOTORSPORT_VISUAL) await nav.screenshot({ path: info.outputPath('garage-dock.png'), scale: 'css' });
    });
  });
}

async function expectHeaderArtwork(button, glyph, cssSize) {
  const icon = button.locator(`[data-panel-glyph="${glyph}"]`);
  const art = icon.locator('img');
  await expect(art).toHaveAttribute('data-loaded', 'true');
  await expect(art).toBeVisible();
  const geometry = await art.evaluate(async image => {
    await image.decode();
    const canvas = document.createElement('canvas');
    const width = canvas.width = image.naturalWidth;
    const height = canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    let left = width, right = -1, top = height, bottom = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] <= 16) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const bounds = image.getBoundingClientRect();
    return {
      width, height, cssWidth: bounds.width, cssHeight: bounds.height,
      inkWidth: right - left + 1, edgePadding: Math.min(left, top, width - 1 - right, height - 1 - bottom),
    };
  });
  expect(geometry).toMatchObject({ width: 72, height: 72, cssWidth: cssSize, cssHeight: cssSize });
  expect(geometry.inkWidth).toBeGreaterThan(36);
  expect(geometry.edgePadding).toBeGreaterThanOrEqual(5);
  return icon;
}

for (const [width, height, menuIconSize] of [[390, 844, 16], [844, 390, 24], [1440, 900, 24]]) {
  test(`Garage header artwork distinguishes the menu and finish at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'store');
    const garage = page.locator('#garage-screen');
    const menu = garage.getByRole('button', { name: 'Back to demo menu', exact: true });
    const done = garage.getByRole('button', { name: 'Done', exact: true });
    const menuIcon = await expectHeaderArtwork(menu, 'menu', menuIconSize);
    await garage.locator('button[data-demo-id="thruster-ion"]').click();
    await garage.getByRole('button', { name: 'Inspect preview', exact: true }).click();
    await expect(garage).toHaveAttribute('data-page', 'studio');
    await openGarageSection(page, 'store');
    const doneIcon = await expectHeaderArtwork(done, 'finish', 24);
    const header = garage.locator('.garage-heading');
    const buttons = [done, menu, garage.locator('#garage-close')];
    const boxes = await Promise.all(buttons.map(button => button.boundingBox()));
    for (let i = 0; i < boxes.length; i++) {
      expect(boxes[i].width).toBeGreaterThanOrEqual(43.99);
      expect(boxes[i].height).toBeGreaterThanOrEqual(43.99);
      if (i > 0) expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].width - 0.25);
    }
    if (process.env.MOTORSPORT_VISUAL) await header.screenshot({ path: info.outputPath('garage-header.png'), scale: 'css' });
    if (width === 390) {
      await page.emulateMedia({ forcedColors: 'active' });
      for (const icon of [menuIcon, doneIcon]) {
        await expect(icon.locator('img')).toBeHidden();
        await expect(icon.locator('.motorsport-art-fallback')).toBeVisible();
      }
      await page.emulateMedia({ forcedColors: 'none' });
    }
    await done.click();
    await expect(garage).toHaveAttribute('data-page', 'home');
    await menu.click();
    await expect(menu).toBeHidden();
  });
}
