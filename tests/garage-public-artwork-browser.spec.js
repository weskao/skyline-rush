import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { PAINTS } from '../src/appearance.ts';
import { CARS } from '../src/car-catalog.ts';

const paintCount = Object.keys(PAINTS).length;

test('Home defers paint downloads and only animated art observes visibility', async ({ page }) => {
  const paints = [];
  page.on('request', request => {
    if (request.url().includes('/paint-cards/')) paints.push(request.url());
  });
  await page.addInitScript(() => {
    window.staticArtObserved = 0;
    const observe = IntersectionObserver.prototype.observe;
    IntersectionObserver.prototype.observe = function (target) {
      if (target.matches('.artwork-img:not([data-animated-src])')) window.staticArtObserved++;
      return observe.call(this, target);
    };
  });
  await gotoHome(page);
  expect({ paints: paints.length, observers: await page.evaluate(() => window.staticArtObserved) })
    .toEqual({ paints: 0, observers: 0 });
  await openGarage(page);
  await openGarageSection(page, 'paints');
  await expect.poll(() => page.locator('.garage-paint-image').first().evaluate(img => img.naturalWidth)).toBe(960);
  expect(paints.length).toBeGreaterThan(0);
});

// pnpm run test:browser builds trial by default. For a locked dist, set the mode explicitly.
const trial = [undefined, 'trial'].includes(process.env.GARAGE_VFX_RELEASE_MODE);
const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
];

async function openArtworkGarage(page) {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-sound', 'off');
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  await openGarage(page);
}

async function expectDecoded(images, count, width, height, baseURL) {
  const base = new URL('feature-assets/', baseURL).pathname;
  await expect.poll(() => images.evaluateAll(imgs => imgs.map(img => {
    img.loading = 'eager';
    const path = img.currentSrc ? new URL(img.currentSrc).pathname : '';
    return [path, img.naturalWidth, img.naturalHeight];
  }))).toEqual(Array.from({ length: count }, () => [
    expect.stringMatching('^' + base + '.+@3x\\.webp$'), width, height,
  ]));
}

for (const viewport of viewports) {
  test.describe(`public Garage artwork at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 1000, isMobile: viewport.width < 1000 });

    test('dist artwork decodes and the demo store follows the build mode', async ({ page, baseURL }) => {
      await openArtworkGarage(page);
      const board = page.locator('.garage-mission-board');
      await expect(board).toHaveAttribute('data-rewards-authority', trial ? 'local-demo' : 'not-connected');
      const demoStore = page.locator('[data-wave3-open-store]');
      if (trial) await expect(demoStore).toBeEnabled();
      else await expect(demoStore).toHaveCount(0);

      const carIds = Object.keys(CARS);
      await expectDecoded(page.locator('.garage-car-options [data-car] .garage-car-art img'), carIds.length, 432, 198, baseURL);
      for (const id of carIds) {
        const image = page.locator(`.garage-car-options [data-car="${id}"] .garage-car-art img`);
        await expect(image).toHaveAttribute('src', new URL(`feature-assets/garage-public/car-picker/${id}@3x.webp`, baseURL).pathname);
      }
      await openGarageSection(page, 'paints');
      await expectDecoded(page.locator('.paint-options [data-paint] .garage-paint-preview img'), paintCount, 960, 510, baseURL);
      await openGarageSection(page, 'missions');
      await Promise.all([
        expectDecoded(board.locator('.garage-mission-card img'), 4, 288, 288, baseURL),
        expectDecoded(board.locator('.garage-trophy-card img'), 4, 288, 288, baseURL),
      ]);
    });
  });
}

test('a failed paint WebP leaves a colored swatch with the paint name', async ({ page }) => {
  await page.route('**/paint-cards/crimson@3x.webp', route => route.abort());
  await openArtworkGarage(page);
  await openGarageSection(page, 'paints');
  const paint = page.locator('.paint-options [data-paint="crimson"]');
  await expect(paint.locator('.garage-paint-name')).toHaveText('Deep Crimson');
  await expect(paint.locator('.garage-paint-preview img')).toHaveCount(0);
  const swatch = paint.locator('.garage-paint-preview');
  await expect(swatch).toBeVisible();
  await expect(swatch).toHaveCSS('background-color', 'rgb(154, 20, 36)');
});
