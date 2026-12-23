import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true }));
    window.packTransfers = [];
    window.packAssetReads = [];
    const match = Cache.prototype.match;
    Cache.prototype.match = function (key, options) {
      const url = new URL(key instanceof Request ? key.url : key, location.href);
      if (url.searchParams.has('__srpack')) window.packAssetReads.push(url.pathname);
      return match.call(this, key, options);
    };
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
  const reads = await page.evaluate(track => window.packAssetReads.filter(path => path.endsWith(`/${track}.jpg`)), track);
  expect(reads, 'one reuse lookup and one post-install verification before Enter').toHaveLength(2);
  await launch.click();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`[data-pack-for="${track}"]`)).toBeHidden();
  await expect(page.locator('#track-choose-confirm')).toHaveAttribute('data-confirm-state', 'ready');
  await expect(page.locator('#track-choose-confirm')).toBeEnabled();
  const before = await page.evaluate(() => window.packTransfers.length);
  const immediate = await page.evaluate(track => ({
    iconHidden: document.querySelector(`[data-pack-for="${track}"]`).hidden,
    confirmEnabled: !document.getElementById('track-choose-confirm').disabled,
    state: document.getElementById('track-choose-confirm').dataset.confirmState,
  }), track);
  expect(immediate).toEqual({ iconHidden: true, confirmEnabled: true, state: 'ready' });
  await page.locator('#track-choose-confirm').click();
  await expect(page.locator('#track-chooser')).toBeHidden();
  expect(await page.evaluate(() => window.packTransfers.length)).toBe(before);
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

test('Enter remains hidden while the initial selected asset is actually in flight', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (String(input).includes('__srpack_download')) await new Promise(resolve => { window.releaseSelectedPack = resolve; });
      return original(input, init);
    };
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#startup')).toHaveAttribute('data-track-pack-state', 'downloading', { timeout: ciTimeout(30000) });
  await expect(page.locator('#startup-enter')).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await page.evaluate(() => window.releaseSelectedPack());
  await expect(page.locator('#startup-enter')).toBeVisible({ timeout: ciTimeout(30000) });
  await expect(page.locator('[data-track="coast"]')).toHaveAttribute('data-pack-state', 'ready');
});

test('a remembered Coming Soon track restores its live 3D preview after a slow startup download', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-last-track', 'dune-tempest');
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (String(input).includes('__srpack_download') && !window.previewTransferReleased) {
        await new Promise(resolve => { window.releasePreviewTransfer = () => { window.previewTransferReleased = true; resolve(); }; });
      }
      return original(input, init);
    };
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => typeof window.releasePreviewTransfer)).toBe('function');
  await expect(page.locator('#startup-enter')).toBeHidden();
  // Give the old animation-frame callback an opportunity to run before World exists.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.evaluate(() => window.releasePreviewTransfer());
  await expect(page.locator('#startup-enter')).toBeVisible({ timeout: ciTimeout(30000) });
  await page.locator('#startup-enter').click();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'dune-tempest');
  await expect(page.locator('#world')).toBeVisible();
  await expect(page.locator('#upcoming-scene')).toBeHidden();
  await expect(page.locator('#start-button')).toBeDisabled();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('[data-upcoming-track="dune-tempest"]')).toHaveAttribute('data-pack-state', 'ready');
  await expect(page.locator('[data-pack-for="dune-tempest"]')).toBeHidden();
});
