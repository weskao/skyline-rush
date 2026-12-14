import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

test('Trial Shop hover adds local light without moving the target or opening an offer', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
  const shop = page.locator('[data-wave3-demo-store]');
  const item = shop.locator('[data-demo-offer="thruster-plasma"]');
  const preview = item.locator('.demo-item-preview');
  const art = item.locator('.garage-vfx-art');
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  const box = await preview.boundingBox();
  const idleShadow = await item.evaluate(el => getComputedStyle(el).boxShadow);
  await preview.hover();
  await expect.poll(() => item.evaluate(el => getComputedStyle(el).boxShadow)).not.toBe(idleShadow);
  await expect.poll(() => art.evaluate(el => getComputedStyle(el).filter)).toBe('brightness(1.13) saturate(1.06)');
  expect(await preview.boundingBox()).toEqual(box);
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(art).toHaveCSS('transition-duration', '0s');
  await expect(art).toHaveCSS('transform', 'none');
});
