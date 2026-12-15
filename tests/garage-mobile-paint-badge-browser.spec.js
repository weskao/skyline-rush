import { openGarage, test, expect } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

test.use({ locale: 'zh-TW', viewport: { width: 390, height: 844 }, hasTouch: true });
test('Traditional Chinese paint preview stays legible and within its card on a phone', async ({ page }) => {
  await page.goto('/');
  await openGarage(page);
  await openGarageSection(page, 'paints');
  const paint = page.locator('button[data-paint="crimson"]');
  await paint.tap();
  const badge = paint.locator('.garage-preview-badge');
  await expect(badge).toHaveText('試看中');
  await expect(badge).toBeVisible();
  const fontSize = await badge.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  expect(fontSize).toBeGreaterThanOrEqual(10);
  const [card, name, label] = await Promise.all([paint.boundingBox(), paint.locator('.garage-paint-name').boundingBox(), badge.boundingBox()]);
  expect(label.x).toBeGreaterThanOrEqual(card.x);
  expect(label.x + label.width).toBeLessThanOrEqual(card.x + card.width);
  expect(label.y + label.height).toBeLessThanOrEqual(name.y);
  await expect(paint).toHaveAttribute('aria-pressed', 'true');
});
