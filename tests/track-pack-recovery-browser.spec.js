import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('a failed offline setup can be retried from the chooser and install a real track', async ({ page }, info) => {
  test.setTimeout(ciTimeout(90_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    let first = true;
    const register = navigator.serviceWorker.register.bind(navigator.serviceWorker);
    navigator.serviceWorker.register = (...args) => {
      if (first) {
        first = false;
        return Promise.reject(new Error('Temporary worker registration failure'));
      }
      return register(...args);
    };
  });
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const summary = page.locator('#track-choose-pack-summary');
  const retry = page.getByRole('button', { name: 'Retry offline downloads' });
  const neon = page.locator('[data-track="neon"]');
  const download = page.locator('[data-pack-for="neon"]');
  await expect(retry).toBeVisible({ timeout: ciTimeout(8_000) });
  await expect(summary).toContainText(/offline downloads could not start/i);
  await expect(retry.locator('.track-pack-update-glyph')).toBeVisible();
  await expect(retry.locator('.track-pack-download-glyph')).toBeHidden();
  // An unavailable pack keeps its dimmed corner control; only a ready pack hides it.
  await expect(download).toBeVisible();
  await expect(download).toBeDisabled();
  await expect(download).toHaveAttribute('data-pack-state', 'unavailable');
  await retry.click();
  await expect(download).toBeEnabled({ timeout: ciTimeout(16_000) });
  await expect(page.getByRole('button', { name: /Download all/ })).toBeVisible();
  await expect(neon).toHaveAttribute('data-pack-state', 'missing');
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/track-asset-sw\.js$/);
  await download.click();
  await expect(neon).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(18_000) });
  await expect(download).toBeHidden();
  await expect(neon).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-track="coast"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(summary).toContainText(/\b[1-9]\d*\/16 downloaded/);
  await page.screenshot({ path: info.outputPath('track-download-recovered.png'), scale: 'css' });
});

test('a browser that cannot cache tracks explains it without removing online selection', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: undefined });
  });
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-choose-pack-summary')).toHaveText('Offline downloads are unavailable in this browser.');
  await expect(page.getByRole('button', { name: 'Retry offline downloads' })).toBeHidden();
  const download = page.locator('[data-pack-for="neon"]');
  await expect(download).toBeVisible();
  await expect(download).toBeDisabled();
  await expect(download).toHaveAttribute('data-pack-state', 'unavailable');
  await expect(page.locator('#track-choose-confirm')).toBeEnabled();
  await page.locator('#track-choose-confirm').click();
  await expect(page.locator('#track-chooser')).toBeHidden();
});

test('an installed older pack advertises a refresh action and really updates', async ({ page }, info) => {
  test.setTimeout(ciTimeout(75_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'neon'])));
  await gotoHome(page);
  await page.evaluate(async () => {
    const cache = await caches.open('skyline-rush:track-pack-receipts:v1');
    const key = new URL('.skyline-packs/neon/low/track', document.baseURI);
    await cache.put(key, new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
  });
  await page.locator('#lobby-tracks-toggle').click();
  const card = page.locator('[data-track="neon"]');
  const download = page.locator('[data-pack-for="neon"]');
  const confirm = page.locator('#track-choose-confirm');
  await expect(card).toHaveAttribute('data-pack-state', 'update', { timeout: ciTimeout(13_000) });
  await expect(download).toBeVisible();
  await expect.poll(() => download.evaluate(el => getComputedStyle(el, '::before').backgroundPosition)).toBe('0% 100%');
  await card.click();
  await expect(confirm).toHaveAttribute('data-confirm-state', 'update');
  await expect(confirm.locator('[data-confirm-icon="refresh"]')).toBeVisible();
  await expect(confirm.locator('[data-confirm-icon="download"]')).toBeHidden();
  await page.screenshot({ path: info.outputPath('track-pack-refresh.png'), scale: 'css' });
  await download.click();
  await expect(card).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(20_000) });
  await expect(download).toBeHidden();
  await expect(confirm).toHaveAttribute('data-confirm-state', 'ready');
});

test('tracks and modes distinguish mouse hover from selection on existing controls', async ({ page }, info) => {
  test.setTimeout(ciTimeout(75_000));
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  await settled(page.locator('#track-chooser'));
  const track = page.locator('[data-track="neon"]');
  const selectedTrack = page.locator('[data-track="coast"]');
  const filter = page.locator('[data-track-filter="city"]');
  const art = track.locator('.track-preview img');
  const idle = await art.evaluate(img => getComputedStyle(img).opacity);
  const idleFilter = await filter.evaluate(el => getComputedStyle(el, '::after').backgroundImage);
  await filter.hover();
  await expect.poll(() => filter.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).not.toBe(idleFilter);
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
  await track.hover();
  await expect.poll(() => art.evaluate(img => getComputedStyle(img).opacity)).not.toBe(idle);
  await expect(track).toHaveAttribute('aria-pressed', 'false');
  await expect(selectedTrack).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('track-poster-hover.png'), scale: 'css' });
  await page.locator('#track-chooser').press('Escape');
  await expect(page.locator('#track-chooser')).toBeHidden();

  await openLobbyModes(page);
  const gallery = page.locator('#lobby-mode-options');
  await settled(gallery);
  const classic = gallery.locator('button[data-race-mode="classic"]');
  const featuredEndless = gallery.locator('button[data-race-mode="endless"]');
  const custom = gallery.locator('button[data-race-mode="custom"]');
  expect(await custom.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('linear-gradient');
  const before = await featuredEndless.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  const timeBounds = await featuredEndless.boundingBox();
  await featuredEndless.hover();
  await expect.poll(() => featuredEndless.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).not.toBe(before);
  expect(await featuredEndless.boundingBox()).toEqual(timeBounds);
  await expect(featuredEndless).toHaveAttribute('aria-pressed', 'false');
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('mode-featured-hover.png'), scale: 'css' });
  await classic.focus();
  await page.keyboard.press('ArrowRight');
  await expect(featuredEndless).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(featuredEndless).toHaveAttribute('aria-pressed', 'true');
});
