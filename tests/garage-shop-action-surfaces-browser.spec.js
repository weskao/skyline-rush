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
    test('names and prices are readable without zoom and the card can be tapped', async ({ page }) => {
      await openShop(page);
      const shop = page.locator('.wave3-demo-store[data-shop-compact]');
      const card = shop.locator('.demo-item-preview').filter({ has: page.locator('.demo-price') }).first();
      const title = card.locator('.garage-skin-card-name');
      const price = card.locator('.demo-price');
      await card.scrollIntoViewIfNeeded();
      await expect(title).toBeInViewport();
      await expect(price).toBeInViewport();
      const text = await card.evaluate(node => {
        const cardBox = node.getBoundingClientRect();
        return ['.garage-skin-card-name', '.demo-price'].map(selector => {
          const el = node.querySelector(selector);
          const range = document.createRange();
          range.selectNodeContents(el);
          // The price box includes the icon, without the clipped accessible currency name.
          const ink = el.matches('.demo-price') ? el.getBoundingClientRect() : range.getBoundingClientRect();
          return { size: parseFloat(getComputedStyle(el).fontSize),
            fits: ink.x >= cardBox.x - .5 && ink.right <= cardBox.right + .5 && ink.bottom <= cardBox.bottom + .5 };
        });
      });
      expect(text[0].size, 'offer title CSS px').toBeGreaterThanOrEqual(14);
      expect(text[1].size, 'offer price CSS px').toBeGreaterThanOrEqual(13);
      expect(text.every(entry => entry.fits), 'name and price stay inside the offer').toBe(true);
      expect((await card.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await card.tap();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      const detail = page.getByRole('button', { name: close, exact: true });
      const sheet = page.getByRole('dialog', { name: locale === 'zh-TW' ? '外觀預覽' : 'Cosmetic preview' });
      await expect(sheet.locator('.demo-detail-copy h4')).toBeInViewport();
      await expect(sheet.locator('.demo-detail-copy .demo-price')).toBeInViewport();
      await expectUsable(detail);
      await detail.tap();
      await expect(sheet).toBeHidden();
      const shelf = page.getByRole('button', { name: label, exact: true });
      await expect(shelf).toBeInViewport({ ratio: .99 });
      await expectUsable(shelf);
      if (process.env.SHOP_ACTION_CAPTURE) await page.screenshot({ path: `${process.env.SHOP_ACTION_CAPTURE}/readable-shop-${width}.png` });
    });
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
      const plasma = shop.locator('[data-demo-offer="thruster-plasma"] .demo-item-preview');
      await expect(plasma).toBeEnabled();
      await plasma.click();
      const detail = shop.locator('.demo-detail');
      await expect(detail.getByRole('heading', { name: 'Plasma helix', exact: true })).toBeVisible();
      await expect(detail.locator('[data-demo-shortfall]')).toContainText(/Need\s+50/);
      const locked = detail.getByRole('button', { name: 'Demo redeem', exact: true });
      await expect(locked).toBeVisible();
      await expect(locked).toBeDisabled();
      expect((await buttonPaint(locked)).shadow).toBe('none');
      await expect(shop.getByRole('dialog', { name: 'Confirm demo redemption' })).toHaveCount(0);
    });
  });
}
