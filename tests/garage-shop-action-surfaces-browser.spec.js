import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';

const offerId = 'thruster-ion';

async function openShop(page) {
  const checkpoint = createWave3LocalDemo().getCheckpoint();
  const snapshot = { ...checkpoint.snapshot, demoPoints: 50, demoInventory: [offerId] };
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: WAVE3_DEMO_STORAGE_PREFIX + snapshot.accountId,
    value: encodeWave3DemoCheckpoint({ ...checkpoint, snapshot }, Date.now()),
  });
  await gotoHome(page);
  await openGarage(page);
  await openGarageSection(page, 'store');
}

const buttonPaint = button => button.evaluate(node => {
  const style = getComputedStyle(node);
  return { gradient: style.backgroundImage, shadow: style.boxShadow, focus: style.outlineStyle, inset: parseFloat(style.outlineOffset) };
});

async function expectUsable(button) {
  const fit = await button.evaluate(node => {
    const box = node.getBoundingClientRect();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const label = [];
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      label.push(...range.getClientRects());
    }
    const hasLabel = label.length > 0 && label.every(rect => rect.left >= box.left + 4 && rect.right <= box.right - 4 &&
      rect.top >= box.top + 3 && rect.bottom <= box.bottom - 3);
    return { hasLabel, wideEnough: box.width >= 43.99, tallEnough: box.height >= 43.99,
      hit: node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) };
  });
  expect(fit).toEqual({ hasLabel: true, wideEnough: true, tallEnough: true, hit: true });
}

async function expectRaised(button) {
  await expect(button).toBeVisible();
  const paint = await buttonPaint(button);
  expect(paint.gradient).toContain('linear-gradient(');
  expect(paint.shadow.match(/\binset\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
}

for (const [width, height, locale, label, close] of [
  [390, 844, 'en-US', 'View details', 'Back to offers'],
  [320, 740, 'zh-TW', '查看詳情', '返回商品'],
]) {
  test.describe(`compact Trial Shop relief at ${width} ${locale}`, () => {
    test.use({ viewport: { width, height }, locale, hasTouch: true, reducedMotion: 'reduce' });
    test('the details shelf has a layered face and still opens a reachable sheet', async ({ page }) => {
      await openShop(page);
      const shelf = page.getByRole('button', { name: label, exact: true });
      await expect(shelf).toBeVisible();
      if (process.env.SHOP_ACTION_CAPTURE) await page.screenshot({ path: `${process.env.SHOP_ACTION_CAPTURE}/shelf-${width}.png` });
      await expectRaised(shelf);
      await expectUsable(shelf);
      await shelf.tap();
      const back = page.getByRole('button', { name: close, exact: true });
      await expect(back).toBeFocused();
      await expectRaised(back);
      await expectUsable(back);
      if (process.env.SHOP_ACTION_CAPTURE) await page.screenshot({ path: `${process.env.SHOP_ACTION_CAPTURE}/details-${width}.png` });
      await back.tap();
      await expect(back).toBeHidden();
      await expect(shelf).toBeFocused();
    });
  });
}

for (const [width, height] of [[568, 320], [1440, 900]]) {
  test.describe(`wide Trial Shop relief at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });
    test('checkout and collection share relief without moving on input', async ({ page }) => {
      await openShop(page);
      const shop = page.locator('#garage-screen .wave3-demo-store');
      const owned = shop.locator(`[data-demo-offer="${offerId}"] .demo-item-collection`);
      await owned.scrollIntoViewIfNeeded();
      await expectRaised(owned);
      await expectUsable(owned);
      const before = await owned.boundingBox();
      const idle = await buttonPaint(owned);
      await owned.hover();
      const hover = await buttonPaint(owned);
      expect(hover.shadow).not.toBe(idle.shadow);
      await page.mouse.down();
      const pressed = await buttonPaint(owned);
      expect(pressed.shadow).not.toBe(hover.shadow);
      expect(await owned.boundingBox()).toEqual(before);
      // Release outside without navigating to Collection.
      await page.mouse.move(0, 0);
      await page.mouse.up();
      const inspect = shop.getByRole('button', { name: 'Inspect preview', exact: true });
      await inspect.scrollIntoViewIfNeeded();
      await expectRaised(inspect);
      await expectUsable(inspect);
      await page.keyboard.press('Tab');
      await inspect.focus();
      expect(await buttonPaint(inspect)).toMatchObject({ focus: 'solid', inset: -3 });
      const locked = shop.locator('[data-demo-offer="thruster-plasma"] button:disabled').first();
      await expect(locked).toBeDisabled();
      expect((await buttonPaint(locked)).shadow).toBe('none');
    });
  });
}
