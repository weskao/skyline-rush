import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true }));
    window.packTransfers = [];
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
      if (url.searchParams.has('__srpack_download')) window.packTransfers.push(url.pathname);
      return fetchOriginal(input, init);
    };
  });
});

for (const id of [null, 'neon']) test(`startup prepares ${id ?? 'first coast'} before Enter and reuses it on reload`, async ({ page }) => {
  if (id) await page.addInitScript(track => {
    localStorage.setItem('skyline-rush-last-track', track);
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', track]));
  }, id);
  const track = id ?? 'coast';
  await page.goto('/');
  const launch = page.locator('#startup-enter');
  const card = page.locator(`[data-track="${track}"]`);
  await expect(launch).toBeVisible({ timeout: ciTimeout(30000) });
  await expect(page.locator('#startup')).toHaveAttribute('data-track-pack-state', 'ready');
  await expect(card).toHaveAttribute('data-pack-state', 'ready');
  expect(await page.evaluate(() => window.packTransfers)).toEqual([expect.stringContaining(track + '.jpg')]);
  await launch.click();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`[data-pack-for="${track}"]`)).toBeHidden();
  await expect(page.locator('#track-choose-confirm')).toHaveAttribute('data-confirm-state', 'ready');
  await expect(page.locator('#track-choose-confirm')).toBeEnabled();
  await page.locator('#track-choose-confirm').click();
  await page.reload();
  await expect(launch).toBeVisible({ timeout: ciTimeout(30000) });
  expect(await page.evaluate(() => window.packTransfers)).toEqual([]);
  await expect(card).toHaveAttribute('data-pack-state', 'ready');
});

test('stale selected pack is updated before Enter, not in the chooser', async ({ page }) => {
  await page.goto('/');
  const launch = page.locator('#startup-enter');
  await expect(launch).toBeVisible({ timeout: ciTimeout(30000) });
  await page.evaluate(async () => {
    const receipts = await caches.open('skyline-rush:track-pack-receipts:v1');
    await receipts.put(new URL('.skyline-packs/coast/low/track', document.baseURI),
      new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
  });
  await page.reload();
  await expect(launch).toBeVisible({ timeout: ciTimeout(30000) });
  await expect(page.locator('[data-track="coast"]')).toHaveAttribute('data-pack-state', 'ready');
  const version = await page.evaluate(async () => (await (await caches.open('skyline-rush:track-pack-receipts:v1'))
    .match(new URL('.skyline-packs/coast/low/track', document.baseURI))).json());
  expect(version.version).not.toBe('0.9.0');
  await launch.click();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('[data-pack-for="coast"]')).toBeHidden();
  await expect(page.locator('#track-choose-confirm')).toHaveAttribute('data-confirm-state', 'ready');
});

test('download failure keeps the startup gate closed and offers retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => String(input).includes('__srpack_download') ? Promise.reject(Error('test network failure')) : original(input, init);
  });
  await page.goto('/');
  await expect(page.locator('#startup-retry')).toBeVisible({ timeout: ciTimeout(30000) });
  await expect(page.locator('#startup-enter')).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await expect(page.locator('#startup')).toHaveAttribute('data-stage', 'failed');
});
