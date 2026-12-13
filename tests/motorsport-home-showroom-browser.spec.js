import { ciTimeout } from './helpers/ci.js';
import { test, dressedAs, HERO_MODEL, watchRequests } from './helpers/gameplay-browser.js';
import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';

test.use({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce', deviceScaleFactor:1 });
// Observe the actual network before navigation; the large game can fill Chromium's resource-timing buffer.
const observeShowroom = page => watchRequests(page, /\/home-showroom@3x\.webp$/);

async function bootPublicBuild(page) {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await page.goto('/');
  await waitForHome(page);
  await waitForWorldFrame(page);
}

async function expectIllustratedShelf(page) {
  const track = page.locator('.lobby-race-heading'), mode = page.locator('#lobby-modes-toggle');
  await expect(track).toHaveCSS('min-height', '82px');
  await expect(mode).toHaveCSS('min-height', '70px');
  const box = await track.boundingBox();
  expect(box.y / page.viewportSize().height).toBeLessThan(.50);
  for (const selector of ['.lobby-race-heading', '#lobby-modes-toggle', '#showcase-camera-dock', '#garage-button', '#daily-card', '#start-button'])
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
}
test('architectural WebP is behind the actual equipped car and the first Start returns to the track', async ({ gameplayPage:page }, info) => {
  // Device-scale WebGL snapshots and the cold race compile on CPU-only runners.
  test.setTimeout(ciTimeout(90_000));
  await waitForHome(page);
  await waitForWorldFrame(page);
  await expect.poll(() => dressedAs(page)).toBe(HERO_MODEL);
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-home-showroom','active',{timeout:ciTimeout(12_000)});
  await expect.poll(() => page.evaluate(() => window.gameScene.scene.getObjectByName('home-showroom-architecture')?.material.uniforms.image.value.image.naturalWidth)).toBe(1254);
  await expectIllustratedShelf(page);
  await page.screenshot({path:info.outputPath('live-showroom-portrait.png'),scale:'css'});
  await page.locator('#start-button').tap();
  await expect(page.locator('body')).toHaveAttribute('data-phase','racing',{timeout:ciTimeout(22_000)});
  await expect(canvas).not.toHaveAttribute('data-home-showroom');
  await expect(canvas).toHaveCount(1);
  await expect(page.locator('#race-route-map svg')).toBeVisible();
  expect(await page.evaluate(() => window.gameScene.camera.layers.mask)).toBe(1);
  await page.screenshot({path:info.outputPath('first-race-after-showroom.png'),scale:'css'});
});

for (const [width, height] of [[360, 800], [418, 896]]) {
  test.describe(`eligible portrait ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, locale: 'zh-TW' });
    test('the showroom retains the real car but leaves the explicit camera alone', async ({ gameplayPage: page }, info) => {
      test.setTimeout(ciTimeout(70_000));
      await waitForHome(page);
      const canvas = page.locator('#world');
      await expect(canvas).toHaveAttribute('data-home-showroom', 'active', { timeout: ciTimeout(15_000) });
      await expect.poll(() => dressedAs(page)).toBe(HERO_MODEL);
      await expectIllustratedShelf(page);
      await page.screenshot({ path: info.outputPath('portrait-showroom.png'), scale: 'css' });
      if (width === 360) {
        const mode = page.locator('#lobby-modes-toggle'), chooser = page.locator('#track-chooser');
        await mode.tap();
        await expect(mode).toHaveAttribute('aria-expanded', 'true');
        await page.locator('#mode-gallery-back').tap();
        await expect(mode).toHaveAttribute('aria-expanded', 'false');
        await page.locator('#lobby-tracks-toggle').tap();
        await expect(chooser).toBeVisible();
        await page.locator('#track-choose-close').tap();
        await expect(chooser).toBeHidden();
      }
      await page.locator('#showcase-camera-next').tap();
      await expect(canvas).not.toHaveAttribute('data-home-showroom');
      expect(await page.evaluate(() => window.gameScene.camera.layers.mask)).toBe(1);
      await expect(canvas).toHaveCount(1);
    });
  });
}

for (const viewport of [{ width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 480, height: 932 }]) {
  test.describe(`excluded viewport ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, deviceScaleFactor: .25 });
    test('does not load the portrait-only WebP on a fresh page', async ({ page }) => {
      const requests = await observeShowroom(page);
      await bootPublicBuild(page);
      await expect(page.locator('#world')).not.toHaveAttribute('data-home-showroom');
      expect(requests).toHaveLength(0);
    });
  });
}

test('the normal road remains usable if the portrait WebP cannot load', async ({ page }) => {
  await page.route('**/home-showroom@3x.webp', route => route.abort('failed'));
  await bootPublicBuild(page);
  await expect(page.locator('#world')).not.toHaveAttribute('data-home-showroom');
  await expect(page.locator('#start-button')).toBeEnabled();
});

test('rotation keeps one canvas and only one showroom download', async ({ page }) => {
  test.setTimeout(ciTimeout(55_000));
  const requests = await observeShowroom(page);
  await bootPublicBuild(page);
  const canvas = page.locator('#world');
  await expect(canvas).toHaveAttribute('data-home-showroom', 'active');
  const original = await canvas.elementHandle();
  for (let turn = 0; turn < 3; turn++) {
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(canvas).not.toHaveAttribute('data-home-showroom');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(canvas).toHaveAttribute('data-home-showroom', 'active');
  }
  expect(await original.evaluate(node => node === document.getElementById('world'))).toBe(true);
  expect(requests).toHaveLength(1);
});

for (const accessibility of ['forced colors', 'data saving']) {
  test(`does not fetch the showroom when the phone uses ${accessibility}`, async ({ page }) => {
    if (accessibility === 'forced colors') await page.emulateMedia({ forcedColors: 'active' });
    else await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
    });
    const requests = await observeShowroom(page);
    await bootPublicBuild(page);
    await expect(page.locator('#world')).not.toHaveAttribute('data-home-showroom');
    expect(requests).toHaveLength(0);
  });
}
