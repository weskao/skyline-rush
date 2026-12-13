import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

test('Studio places the persistent tabs after its workspace and opens a full-width Trial Shop', async ({ page }) => {
  await gotoHome(page);
  await openGarage(page);
  const garage = page.locator('#garage-screen');
  const nav = garage.locator('.garage-section-nav');
  const stage = garage.locator('.garage-visual');
  const catalog = garage.locator('.garage-collection');
  await expect(stage).toBeVisible();
  await expect(nav).toHaveCount(1);
  const stageBox = await stage.boundingBox();
  const catalogBox = await catalog.boundingBox();
  expect(stageBox.x + stageBox.width).toBeLessThanOrEqual(catalogBox.x + 1);
  expect((await nav.boundingBox()).y).toBeGreaterThan(stageBox.y);
  for (const section of ['missions', 'collection', 'store']) {
    await openGarageSection(page, section);
    await expect(stage).toBeHidden();
    await expect(nav.locator('[aria-pressed="true"]')).toHaveAttribute('data-garage-section', section);
    expect((await catalog.boundingBox()).width).toBeGreaterThan(1300);
  }
  const store = garage.locator('[data-wave3-demo-store]');
  await expect(store.locator('[data-demo-balance]')).toHaveCount(3);
  await expect(store.locator('.demo-filters button')).toHaveCount(7);
  await openGarageSection(page, 'cars');
  await expect(stage).toBeVisible();
  await expect(garage.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
});

test.describe('Studio phone portrait', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  test('browse horizontally and open product details without redeeming, then restore focus', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'store');
    const store = page.locator('[data-wave3-demo-store]');
    const categories = store.locator('.demo-filters');
    const currency = store.locator('[data-demo-balance="points"]');
    const detail = page.locator('#garage-studio-overlay').getByRole('dialog', { name: 'Cosmetic preview' });
    await expect(categories).toBeVisible();
    expect(await categories.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
    await expect(detail).toBeHidden();
    const offer = store.locator('button[data-demo-id="thruster-ion"]');
    const before = await currency.innerText();
    await offer.tap();
    await expect(detail).toBeVisible();
    await expect(detail).toBeInViewport({ ratio: .98 });
    await expect(detail).toContainText('Ion thruster');
    await expect(currency).toHaveText(before);
    await expect(detail.locator('button[data-studio-close-detail]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(offer).toBeFocused();
    await expect(currency).toHaveText(before);
  });
  test('the product inspection action opens the live effect bay instead of changing the wallet', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    await openGarageSection(page, 'store');
    const garage = page.locator('#garage-screen');
    const credits = await garage.locator('[data-demo-balance="points"]').innerText();
    await garage.locator('[data-demo-id="thruster-ion"]').tap();
    await garage.locator('#garage-studio-overlay').getByRole('button', { name: 'Inspect preview' }).tap();
    await expect(garage).toHaveAttribute('data-page', 'studio');
    await expect(garage.locator('[data-garage-section="effects"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(garage.locator('#garage-preview')).toHaveAttribute('data-skin-preview-thruster', 'thruster-ion');
    await expect(garage.locator('#garage-preview')).toHaveAttribute('data-car-in-frame', 'true');
    await openGarageSection(page, 'store');
    await expect(garage.locator('[data-demo-balance="points"]')).toHaveText(credits);
  });

});
