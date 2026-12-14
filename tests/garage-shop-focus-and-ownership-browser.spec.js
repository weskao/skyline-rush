import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';

const itemId = 'thruster-ion';
async function openShop(page, demoInventory = []) {
  const checkpoint = createWave3LocalDemo().getCheckpoint();
  const snapshot = { ...checkpoint.snapshot, demoPoints: 50, demoInventory };
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: WAVE3_DEMO_STORAGE_PREFIX + snapshot.accountId,
    value: encodeWave3DemoCheckpoint({ ...checkpoint, snapshot }, Date.now()),
  });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
  const store = page.locator('[data-wave3-demo-store]');
  const card = store.locator(`[data-demo-offer="${itemId}"]`);
  const detail = page.getByRole('dialog', { name: 'Cosmetic preview' });
  return { store, card, detail, close: detail.getByRole('button', { name: 'Back to offers' }) };
}

test.describe('Trial Shop compact purchase feedback', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  test('cancelling confirmation keeps keyboard focus in the visible product sheet', async ({ page }) => {
    const { store, card, detail, close } = await openShop(page);
    const balance = store.locator('[data-demo-balance="points"] strong');
    await expect(balance).toHaveText('50');
    const redeem = card.locator('.demo-item-redeem');
    await redeem.tap();
    await expect(detail.getByRole('button', { name: 'Confirm demo redeem' })).toBeFocused();
    await detail.getByRole('button', { name: 'Cancel' }).tap();
    await expect(detail).toBeVisible();
    await expect(close).toBeFocused({ timeout: ciTimeout(3_000) });
    await page.keyboard.press('Shift+Tab');
    await expect(detail.getByRole('button', { name: 'Demo Collection' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(redeem).toBeFocused();
    await expect(balance).toHaveText('50');
  });
  test('the compact summary for an owned item reports ownership instead of the old price', async ({ page }) => {
    const { store, card, detail } = await openShop(page, [itemId]);
    const preview = card.locator('.demo-item-preview');
    await expect(preview).toHaveAttribute('data-demo-status', 'demo-unlocked');
    await preview.tap();
    await expect(detail.getByText('Demo unlocked', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    const summary = store.locator('.demo-studio-summary');
    await expect(summary).toBeVisible();
    await expect(summary.getByText('Demo unlocked', { exact: true })).toBeVisible({ timeout: ciTimeout(3_000) });
    await expect(summary.locator('[data-currency]')).toHaveCount(0);
  });
});

test.describe('Trial Shop compact purchase success', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, keepAcquisitionOpen: true, reducedMotion: 'reduce' });
  test('one redemption deducts the price once and returns from the receipt into the sheet', async ({ page }) => {
    const { store, card, detail, close } = await openShop(page);
    const balance = store.locator('[data-demo-balance="points"] strong');
    await expect(balance).toHaveText('50');
    await card.locator('.demo-item-redeem').tap();
    await detail.getByRole('button', { name: 'Confirm demo redeem' }).tap();
    const receipt = page.locator('#acquisition-reveal');
    await expect(receipt).toBeVisible();
    await receipt.locator('.acquisition-continue').tap();
    await expect(receipt).toBeHidden();
    await expect(detail).toBeVisible();
    await expect(close).toBeFocused({ timeout: ciTimeout(3_000) });
    await expect(balance).toHaveText('25');
    await expect(detail.getByText('Demo unlocked', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(card.locator('.demo-item-preview')).toBeFocused();
  });
});
