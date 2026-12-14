import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

test.use({ hasTouch: true, reducedMotion: 'reduce' });

test('rotating an open portrait offer restores focus and retains selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome(page);
  await openGarage(page, 'tap');
  await openGarageSection(page, 'store');
  const offer = page.locator('button[data-demo-id="thruster-ion"]');
  const sheet = page.getByRole('dialog', { name: 'Cosmetic preview' });
  await offer.tap();
  await expect(sheet.locator('[data-studio-close-detail]')).toBeFocused();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(sheet).toBeHidden();
  await expect(offer).toHaveAttribute('aria-pressed', 'true');
  await expect(offer).toBeFocused();
  await expect(page.locator('.demo-detail')).toContainText('Ion thruster');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sheet).toBeHidden();
  await offer.tap();
  await sheet.locator('[data-studio-close-detail]').tap();
  await expect(offer).toBeFocused();
});

test('short landscape reaches the real preview and the last offer without covering its price', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await gotoHome(page);
  const garage = page.locator('#garage-screen');
  for (const size of [{ width: 568, height: 320 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    await openGarage(page, 'tap');
    await openGarageSection(page, 'store');
    await garage.locator('button[data-demo-id="thruster-ion"]').tap();
    await garage.getByRole('button', { name: 'Inspect preview', exact: true }).tap();
    await expect(garage).toHaveAttribute('data-page', 'studio');
    await expect(garage.locator('#garage-preview')).toHaveAttribute('data-skin-preview-thruster', 'thruster-ion');
    await garage.locator('#garage-studio-back').tap();
    await openGarageSection(page, 'store');
    await garage.locator('[data-demo-filter="launch-flare"]').tap();
    const offer = garage.locator('.demo-item-preview').last();
    await offer.scrollIntoViewIfNeeded();
    await offer.tap();
    await expect(offer).toHaveAttribute('aria-pressed', 'true');
    await expect(offer.locator('.garage-skin-card-name')).toBeInViewport({ ratio: .98 });
    await expect(offer.locator('.demo-price')).toBeInViewport({ ratio: .98 });
    const readable = await offer.evaluate(node => {
      const dock = document.querySelector('#garage-screen .garage-section-nav');
      const name = node.querySelector('.garage-skin-card-name').getBoundingClientRect();
      const price = node.querySelector('.demo-price').getBoundingClientRect();
      return Math.max(name.bottom, price.bottom) <= dock.getBoundingClientRect().top;
    });
    expect(readable, 'the persistent dock does not overlap the label or price').toBe(true);
    await garage.locator('#garage-close').tap();
    await expect(garage).toBeHidden();
  }
});

for (const [width, height, locale, inspect, done] of [
  [390, 844, 'en-US', 'Inspect preview', 'Done'],
  [320, 740, 'zh-TW', '檢視預覽', '結束檢視'],
  [1440, 900, 'en-US', 'Inspect preview', null],
]) {
  test.describe(`Shop preview return at ${width}×${height} (${locale})`, () => {
    test.use({ viewport: { width, height }, locale, hasTouch: width < 600 });
    test('returning from a car preview restores the same offer', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'store');
      const garage = page.locator('#garage-screen');
      const balance = garage.locator('.demo-wallet-grid');
      const before = await balance.innerText();
      await garage.locator('[data-demo-filter="thruster"]').click();
      const offer = garage.locator('button[data-demo-id="thruster-ion"]');
      await offer.click();
      await garage.getByRole('button', { name: inspect, exact: true }).click();
      await expect(garage.locator('#garage-preview')).toHaveAttribute('data-skin-preview-thruster', 'thruster-ion');
      if (done) await garage.getByRole('button', { name: done, exact: true }).click();
      else await page.goBack();
      await expect(garage).toHaveAttribute('data-page', 'home');
      await expect(garage.locator('[data-garage-section="store"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(offer).toHaveAttribute('aria-pressed', 'true');
      await expect(offer).toBeFocused();
      await expect(garage.locator('[data-demo-filter="thruster"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(balance).toHaveText(before);
      await expect(garage.getByRole('dialog', { name: locale === 'zh-TW' ? '外觀預覽' : 'Cosmetic preview' })).toBeHidden();
    });
  });
}
