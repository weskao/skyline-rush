import { ciTimeout } from './helpers/ci.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });

test('widescreen track gallery brings at least four tall posters forward without covering its actions', async ({ page }, info) => {
  test.setTimeout(ciTimeout(110_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'en');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  await opener.click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const gallery = chooser.locator('.track-select');
  const cards = gallery.locator('.track-card-select');
  const footer = chooser.locator('.track-chooser-footer');
  const cta = chooser.locator('#track-choose-confirm');
  const [frame, shelf, first, bar, start] = await Promise.all([
    chooser.boundingBox(), gallery.boundingBox(), cards.first().boundingBox(), footer.boundingBox(), cta.boundingBox(),
  ]);
  expect(frame.width).toBeGreaterThanOrEqual(1510);
  expect(frame.height).toBeGreaterThanOrEqual(775);
  expect(first.height).toBeGreaterThanOrEqual(510);
  expect(first.width).toBeGreaterThanOrEqual(300);
  await expect(cards.nth(3)).toBeInViewport({ ratio: 1 });
  // Widescreen can fit five full posters depending on the rail density.
  // The next cropped poster still signals more content; don't pin its index.
  expect(await gallery.evaluate(list => {
    const right = list.getBoundingClientRect().right;
    return [...list.querySelectorAll('.track-card-select')].some(card => {
      const box = card.getBoundingClientRect();
      return box.left < right - 1 && box.right > right + 1;
    });
  })).toBe(true);
  expect(shelf.y + shelf.height).toBeLessThanOrEqual(bar.y + 1);
  expect(start.width).toBeGreaterThanOrEqual(200);
  expect(start.height).toBeGreaterThanOrEqual(44);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('widescreen-track-gallery.png'), scale: 'css' });
  const next = chooser.locator('#track-gallery-next');
  await next.click();
  await expect.poll(() => gallery.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  expect(await cta.boundingBox()).toEqual(start);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await page.emulateMedia({ forcedColors: 'active' });
  await opener.click();
  await settled(chooser);
  expect((await chooser.boundingBox()).width).toBe(frame.width);
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(cta).toBeInViewport({ ratio: 1 });
});

test('only the staged wide poster has a raised amber rim in Traditional Chinese', async ({ page }, info) => {
  test.setTimeout(ciTimeout(105_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto('/');
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const coast = chooser.locator('[data-track="coast"]');
  const neon = chooser.locator('[data-track="neon"]');
  const rim = (card) => card.locator('.track-preview').evaluate(preview => parseFloat(getComputedStyle(preview).insetInlineStart));
  await expect(coast).toHaveAttribute('aria-pressed', 'true');
  expect(await rim(coast)).toBeGreaterThanOrEqual(4);
  expect(await rim(neon)).toBe(2);
  await neon.click();
  await expect(neon).toHaveAttribute('aria-pressed', 'true');
  expect(await rim(neon)).toBeGreaterThanOrEqual(4);
  expect(await rim(coast)).toBe(2);
  await expect(coast).toHaveAttribute('aria-current', 'true');
  await expect(chooser.locator('#track-choose-confirm')).toBeVisible();
  const focus = await neon.evaluate(el => getComputedStyle(el).clipPath);
  expect(focus).toBe('none');
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('widescreen-staged-poster-zh-TW.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track','coast');
});

test('selected poster bevel reads at both desktop sizes while real pack states stay distinct', async ({ page }, info) => {
  test.setTimeout(ciTimeout(115_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true }));
  });
  await page.goto('/');
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const coast = chooser.locator('[data-track="coast"]');
  const neon = chooser.locator('[data-track="neon"]');
  const confirm = chooser.locator('#track-choose-confirm');
  const download = chooser.locator('[data-pack-for="neon"]');
  const rim = card => card.locator('.track-preview').evaluate(preview => parseFloat(getComputedStyle(preview).insetInlineStart));
  await neon.click();
  await expect(neon).toHaveAttribute('aria-pressed', 'true');
  await expect(coast).toHaveAttribute('aria-current', 'true');
  expect(await rim(neon), 'visible staged poster bevel on a wide display').toBe(5);
  expect(await rim(coast)).toBe(2);
  await expect(confirm).toHaveAttribute('data-confirm-state','missing', { timeout: ciTimeout(10_000) });
  const ctaBefore = await confirm.boundingBox();
  const colorBefore = await confirm.evaluate(el => getComputedStyle(el).backgroundImage);
  await expect(download).toBeInViewport({ ratio: 1 });
  await download.click();
  await expect(confirm).toHaveAttribute('data-confirm-state','ready', { timeout: ciTimeout(15_000) });
  await expect(neon).toHaveAttribute('aria-pressed', 'true');
  await expect(coast).toHaveAttribute('aria-current', 'true');
  expect(await confirm.boundingBox()).toEqual(ctaBefore);
  expect(await confirm.evaluate(el => getComputedStyle(el).backgroundImage)).not.toBe(colorBefore);
  if (process.env.MOTORSPORT_VISUAL) await chooser.screenshot({ path: info.outputPath('wide-track-bevel-ready.png'), scale: 'css' });
  await page.setViewportSize({width: 1440,height: 900});
  await expect.poll(() => rim(neon)).toBe(4);
  expect(await rim(coast)).toBe(2);
  await expect(confirm).toBeInViewport({ ratio: 1 });
  if (process.env.MOTORSPORT_VISUAL) await chooser.screenshot({ path: info.outputPath('desktop-track-bevel-ready.png'), scale: 'css' });
  await page.emulateMedia({ forcedColors: 'active' });
  await expect.poll(() => rim(neon)).not.toBe(4);
  await expect(confirm).toBeEnabled();
  await page.emulateMedia({ forcedColors: 'none' });
  await confirm.click();
  await expect(chooser).toBeHidden();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track','neon');
});
