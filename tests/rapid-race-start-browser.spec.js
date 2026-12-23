import { expect, gotoHome, test, waitForRaceRunning } from './helpers/test.js';

const devices = [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone portrait', { width: 390, height: 844 }, true],
  ['phone landscape', { width: 844, height: 390 }, true],
];

async function holdPackCheck(page) {
  await page.evaluate(() => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const match = Cache.prototype.match, setItem = Storage.prototype.setItem;
    window.startChecks = { entered: 0, read: 0, completed: 0, activations: 0, launches: 0, release };
    document.querySelector('#start-button').addEventListener('click', () => window.startChecks.activations++);
    Cache.prototype.match = async function (key, options) {
      const receipt = String(key);
      if (receipt.endsWith('/.skyline-packs/coast/low/track')) {
        window.startChecks.entered++;
        await gate;
      }
      const response = await match.call(this, key, options);
      if (receipt.endsWith('/.skyline-packs/coast/low/track')) window.startChecks.read++;
      if (receipt.endsWith('/.skyline-packs/coast/ultra/track')) window.startChecks.completed++;
      return response;
    };
    Storage.prototype.setItem = function (key, value) {
      if (this === sessionStorage && key === 'skyline-rush-last-mode') window.startChecks.launches++;
      return setItem.call(this, key, value);
    };
  });
}

const checks = (page, key) => page.evaluate(name => window.startChecks[name], key);
const releaseCheck = page => page.evaluate(() => window.startChecks.release());

for (const [device, viewport, touch] of devices) test.describe(device, () => {
  test.use({ viewport, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
  const press = locator => touch ? locator.tap() : locator.click();

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await gotoHome(page);
    await expect(page.locator('#track-chooser [data-track="coast"]')).toHaveAttribute('data-pack-state', 'missing');
    await holdPackCheck(page);
  });

  test('rapid Start activations launch the race once', async ({ page }) => {
    const start = page.locator('#start-button');
    await start.scrollIntoViewIfNeeded();
    const box = await start.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (touch) {
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
    } else {
      await page.mouse.dblclick(x, y);
    }
    expect(await checks(page, 'activations')).toBe(2);
    await expect.poll(() => checks(page, 'entered')).toBeGreaterThan(0);
    await releaseCheck(page);
    await waitForRaceRunning(page);
    expect(await checks(page, 'launches')).toBe(1);
  });

  test('opening Settings during Start preflight leaves Home in control', async ({ page }, info) => {
    const start = page.locator('#start-button');
    const settings = page.locator('#settings-panel');
    await press(start);
    await expect.poll(() => checks(page, 'entered')).toBe(1);
    await press(page.locator('#settings-button'));
    await expect(settings).toBeVisible();
    await releaseCheck(page);
    await expect.poll(() => checks(page, 'completed')).toBe(1);
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    expect(await checks(page, 'launches')).toBe(0);
    await expect(settings).toBeVisible();
    await page.screenshot({ path: info.outputPath('settings-during-start.png'), scale: 'css' });
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await press(start);
    await waitForRaceRunning(page);
    expect(await checks(page, 'launches')).toBe(1);
  });

  test('a stale pack check does not open its prompt over Settings', async ({ page }) => {
    await page.evaluate(async () => {
      const receipts = await caches.open('skyline-rush:track-pack-receipts:v1');
      await receipts.put(new URL('.skyline-packs/coast/low/track', document.baseURI),
        new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
    });
    const start = page.locator('#start-button'), prompt = page.locator('#track-required-update');
    await press(start);
    await expect.poll(() => checks(page, 'entered')).toBe(1);
    await press(page.locator('#settings-button'));
    await releaseCheck(page);
    await expect.poll(() => checks(page, 'read')).toBe(1);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(prompt).toBeHidden();
    await expect(page.locator('#settings-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-panel')).toBeHidden();
    await press(start);
    await expect(prompt).toBeVisible();
    await press(prompt.locator('#track-update-cancel'));
    await expect(prompt).toBeHidden();
  });
});
