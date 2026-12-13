import { openGarageSection } from './helpers/garage-browser.js';
import { test, expect } from './helpers/test.js';
import { selectLocale } from './helpers/locale-browser.js';

// Native-alpha pixels do not depend on the viewport; Garage layout per viewport is covered by its layout specs.
for (const [width, height] of [[390, 844]]) {
  test(`actual Garage mission cards and source icons preserve native 3x alpha at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.locator('#garage-button').click();
    await openGarageSection(page, 'missions');
    const board = page.locator('.garage-mission-board');
    await expect(board).toBeVisible();
    await expect(board).toHaveAttribute('data-mission-state', 'local-demo');
    await expect(board.locator('.garage-mission-card')).toHaveCount(4);
    await expect(board).toContainText('Demo progress and trophies are local');
    await expect(board).not.toContainText(/claim reward|reward received|領取獎勵|已領取/);
    // The player resources moved to Home, leaving only mission/trophy art in Garage.
    await expect(board.locator('.garage-demo-balance')).toHaveCount(0);
    const art = board.locator('.garage-mission-card > .artwork-img, .garage-trophy-card img');
    await expect(art).toHaveCount(8);
    await expect.poll(() => art.evaluateAll(images => images.map(img => {
      img.loading = 'eager'; // Validate dimensions independently of lazy-load viewport scheduling.
      return [img.width, img.height, img.naturalWidth, img.naturalHeight];
    }))).toEqual(Array.from({ length: 8 }, () => [96, 96, 288, 288]));
    // Alpha margins (>= 20 px) are asserted in tests/rewards-visual-contract.test.js.
    await expect(page.locator('#garage-screen [data-wave3-wallet]')).toHaveCount(0);
  });
}

test('Garage Missions stay truthful in Traditional Chinese and fall back on missing artwork', async ({ page }) => {
  await page.route('**/mission-race@3x.webp', route => route.abort());
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'missions');
  const board = page.locator('.garage-mission-board');
  await expect(board).toContainText('任務中心');
  await expect(board).toContainText('試玩進度與獎盃僅儲存在本機');
  await expect(board.locator('.garage-period-card progress').first()).toHaveAttribute('aria-label', '競速挑戰 每日: 0 / 1');
  await expect(board.locator('[data-mission-id="mission-race"] .artwork-fallback')).toBeVisible();
  await expect(board.locator('[data-mission-id="mission-race"]')).toContainText('競速挑戰');
  await expect(board).not.toContainText(/領取|已完成|已獲得/);
});

test('Garage shows all eight WebPs in the actual interface without opening the concept gallery', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'missions');
  const board = page.locator('.garage-mission-board');
  // Mission artwork only: period cards share data-mission-id, and every card's reward chips carry small currency icons.
  await expect(board.locator('.garage-mission-card > .artwork-img')).toHaveCount(4);
  await expect(board.locator('[data-trophy-id] img')).toHaveCount(4);
  for (const trophy of await board.locator('[data-trophy-id]').all()) {
    const img = trophy.locator('img');
    await img.evaluate(el => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    await expect(img).toHaveAttribute('width', '96');
    await expect(img).toHaveJSProperty('naturalWidth', 288);
    await expect(trophy).toContainText('Display only');
  }
  await expect(page.locator('#garage-art-source-garage-rewards-and-missions')).not.toHaveAttribute('open', '');
  await expect(board).not.toContainText(/Claim|Redeem|Earned|立即領取|已獲得/);
});

test('Garage trophy display preserves Traditional Chinese and missing-image fallback', async ({ page }) => {
  await page.route('**/trophy-gold@3x.webp', route => route.abort());
  await page.goto('/');
  await selectLocale(page, 'zh-TW');
  await page.locator('#garage-button').click();
  await openGarageSection(page, 'missions');
  const trophy = page.locator('.garage-mission-board [data-trophy-id="trophy-gold"]');
  await expect(trophy).toContainText('金級獎盃');
  await expect(trophy).toContainText('僅供展示');
  // The image is lazy-loaded: scroll it into view so the aborted request fires.
  await trophy.scrollIntoViewIfNeeded();
  await expect(trophy.locator('.artwork-fallback')).toBeVisible();
});
