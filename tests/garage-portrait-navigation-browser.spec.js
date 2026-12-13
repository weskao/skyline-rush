import { expect, gotoHome, openGarage, test } from './helpers/test.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

test('portrait Garage docks one live category row below the real showroom and preserves focus on rotation', async ({ page }, info) => {
  await gotoHome(page);
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const dock = garage.locator('#garage-portrait-nav');
  const nav = garage.locator('nav.garage-section-nav');
  await expect(dock.locator('nav')).toHaveCount(1);
  await expect(nav).toHaveCount(1);
  await expect(dock).toBeInViewport({ ratio: .98 });
  const rects = await nav.getByRole('button').evaluateAll(buttons => buttons.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height };
  }));
  expect(rects.length).toBeGreaterThanOrEqual(5);
  expect(new Set(rects.map(({ y }) => Math.round(y))).size).toBe(1);
  expect(rects.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);
  const catalog = garage.locator('.garage-collection');
  expect((await catalog.boundingBox()).y + (await catalog.boundingBox()).height)
    .toBeLessThanOrEqual((await dock.boundingBox()).y + 1);
  const preview = garage.locator('#garage-preview');
  await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
  expect((await preview.boundingBox()).height).toBeGreaterThan(844 * .23);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('garage-portrait-dock.png'), scale: 'css' });
  const paints = nav.getByRole('button', { name: 'Paints' });
  await paints.click();
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await paints.focus();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(dock).toBeInViewport({ ratio: .98 });
  await expect(dock.locator('nav.garage-section-nav')).toHaveCount(1);
  await expect(paints).toBeFocused();
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dock.locator('nav')).toHaveCount(1);
  await expect(paints).toBeFocused();
});

for (const width of [320, 390]) {
  test(`segmented Garage at ${width}px keeps distinct Home actions and the original catalog rail`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(width => Object.defineProperty(window, 'viewport', { value: { segments: [
      { left: 0, top: 0, width, height: 410 },
      { left: 0, top: 434, width, height: 410 },
    ] } }), width);
    await gotoHome(page);
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
    for (const selector of ['#garage-button', '#intro .history-button', '#practice-button', '#whats-new-open']) {
      const rect = await page.locator(selector).evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        const hit = document.elementFromPoint(x + width / 2, y + height / 2);
        return { width, height, reachable: el.contains(hit), hit: hit?.className || hit?.id };
      });
      expect(rect.reachable, `${selector} hit ${rect.hit}`).toBe(true);
      expect(rect.width, selector).toBeGreaterThanOrEqual(44);
      expect(rect.height, selector).toBeGreaterThanOrEqual(44);
    }
    await openGarage(page);
    const garage = page.locator('#garage-screen');
    await expect(garage.locator('#garage-portrait-nav')).toBeHidden();
    await expect(garage.locator('.garage-collection nav.garage-section-nav')).toHaveCount(1);
  });
}
