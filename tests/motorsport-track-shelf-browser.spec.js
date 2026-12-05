import { ciTimeout } from './helpers/ci.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';

test.use({ viewport:{ width:1440, height:900 }, reducedMotion:'reduce' });

test('desktop track shelf places Back and broad environment tabs above the original posters', async ({page},info) => {
  test.setTimeout(ciTimeout(70_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music','off'));
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  await opener.click();
  const gallery = page.locator('#track-chooser');
  await settled(gallery);
  const back = gallery.locator('#track-choose-close');
  const caption = gallery.locator('#track-chooser-title');
  const filters = gallery.locator('.track-gallery-filters button');
  await expect(filters).toHaveCount(6);
  const tiles = gallery.locator('.track-card-shell');
  await expect(filters.first().locator('.track-filter-count')).toHaveText(String(await tiles.count()));
  const [b, c, first, last, shelf] = await Promise.all([
    back, caption, filters.first(), filters.last(), gallery.locator('.track-select'),
  ].map(locator=>locator.boundingBox()));
  expect(c.x - (b.x+b.width)).toBeGreaterThanOrEqual(8);
  expect(b.width).toBeGreaterThanOrEqual(44);
  expect(b.height).toBeGreaterThanOrEqual(44);
  expect(last.x+last.width-first.x).toBeGreaterThanOrEqual(shelf.width*.78);
  expect(first.y+first.height).toBeLessThanOrEqual(shelf.y);
  for (const filter of await filters.all()) {
    expect((await filter.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  const before = await gallery.locator('.track-card-select[aria-pressed="true"]').getAttribute('data-track');
  const city = gallery.getByRole('button',{name:'City', exact:true});
  await city.focus();
  await page.keyboard.press('Enter');
  await expect(city).toHaveAttribute('aria-pressed','true');
  const matching = await gallery.locator('.track-card-shell:visible').count();
  expect(matching).toBeGreaterThan(0);
  await expect(city.locator('.track-filter-count')).toHaveText(String(matching));
  expect(await gallery.locator('.track-card-select[aria-pressed="true"]').getAttribute('data-track')).toBe(before);
  if (process.env.MOTORSPORT_VISUAL) await page.screenshot({path:info.outputPath('desktop-track-shelf.png'),scale:'css'});
  await back.click();
  await expect(gallery).toBeHidden();
  await expect(opener).toBeFocused();
});

test.describe('compact track chooser', () => {
  test.use({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  test('compact Back keeps the native close action and restores focus without selecting a track', async ({page}) => {
    test.setTimeout(ciTimeout(60_000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music','off'));
    await page.goto('/');
    await waitForHome(page);
    const opener = page.locator('#lobby-tracks-toggle');
    const chooser = page.locator('#track-chooser');
    await opener.tap();
    const close = chooser.locator('#track-choose-close');
    await expect(close).toHaveAccessibleName('Close track selection');
    await expect(close.locator('.track-close-cross')).toBeHidden();
    await expect(close.locator('.track-close-back')).toBeHidden();
    await expect(close.locator('.track-close-mobile-art img')).toBeVisible();
    await expect(close.locator('.track-close-mobile-art img')).toHaveAttribute('src', /back@3x\.webp$/);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(close.locator('.motorsport-art-fallback')).toBeVisible();
    await close.tap();
    await expect(chooser).toBeHidden();
    await expect(opener).toBeFocused();
  });
});
