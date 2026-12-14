import { expect, gotoHome, openGarage, test } from './helpers/test.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });

test('portrait Garage shows the live centered car and returns to the same road camera', async ({ page }, info) => {
  await gotoHome(page);
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const preview = garage.locator('#garage-preview');
  const toggle = garage.locator('#garage-showroom-switch');
  await expect(garage).toHaveAttribute('data-showroom', 'true');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toBeInViewport({ ratio: .98 });
  await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
  await expect(preview).toHaveAttribute('data-car-bounds', /minX/);
  const { inFrame, minX, maxX } = JSON.parse(await preview.getAttribute('data-car-bounds'));
  expect(inFrame).toBe(true);
  expect(Math.abs((minX + maxX) * .5)).toBeLessThan(.15);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('portrait-showroom.png'), scale: 'css' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(garage).not.toHaveAttribute('data-showroom', 'true');
  await expect(garage.locator('#showcase-camera-dock')).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await garage.locator('#garage-studio-open').click();
  await expect(garage).toHaveAttribute('data-page', 'studio');
  await expect(toggle).toBeHidden();
  await expect(preview).toHaveAttribute('data-car-in-frame', 'true');
  await garage.locator('#garage-studio-back').click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});
