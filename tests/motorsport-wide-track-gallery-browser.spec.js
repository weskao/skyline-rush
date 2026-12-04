import { ciTimeout } from './helpers/ci.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });

test('widescreen track gallery brings four full tall posters forward without covering its actions', async ({ page }, info) => {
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
  const [frame, shelf, first, fifth, bar, start] = await Promise.all([
    chooser.boundingBox(), gallery.boundingBox(), cards.first().boundingBox(), cards.nth(4).boundingBox(), footer.boundingBox(), cta.boundingBox(),
  ]);
  expect(frame.width).toBeGreaterThanOrEqual(1510);
  expect(frame.height).toBeGreaterThanOrEqual(775);
  expect(first.height).toBeGreaterThanOrEqual(510);
  expect(first.width).toBeGreaterThanOrEqual(300);
  await expect(cards.nth(3)).toBeInViewport({ ratio: 1 });
  expect(fifth.x).toBeLessThan(shelf.x + shelf.width);
  expect(fifth.x + fifth.width).toBeGreaterThan(shelf.x + shelf.width);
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
  expect((await chooser.boundingBox()).width).toBeLessThan(frame.width);
  await expect(cta).toBeVisible();
});
