import { writeFile } from 'node:fs/promises';
import { ciTimeout } from './helpers/ci.js';
import { selectLocale } from './helpers/locale-browser.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

test('desktop track gallery presents large art above a fixed bottom briefing', async ({ page }, info) => {
  test.setTimeout(ciTimeout(110_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'en');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  await opener.click();
  const chooser = page.locator('#track-chooser');
  const list = chooser.locator('.track-select');
  const coast = chooser.locator('[data-track="coast"]');
  const neon = chooser.locator('[data-track="neon"]');
  const confirm = chooser.locator('#track-choose-confirm');
  const art = chooser.locator('#track-choose-art');
  await settled(chooser);
  await expect.poll(() => coast.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const card = await coast.boundingBox();
  const title = await coast.locator('strong').boundingBox();
  const gallery = await list.boundingBox();
  const footer = await chooser.locator('.track-chooser-footer').boundingBox();
  const cta = await confirm.boundingBox();
  const dimensions = await list.evaluate(node => ({
    width: node.clientWidth, scrollWidth: node.scrollWidth, height: node.clientHeight, scrollHeight: node.scrollHeight,
  }));
  await writeFile(info.outputPath('desktop-track-layout.json'), JSON.stringify({ card, title, gallery, footer, cta, dimensions }, null, 2) + '\n');
  await page.screenshot({ path: info.outputPath('desktop-track-gallery.png'), animations: 'disabled', scale: 'css' });

  expect(card.height).toBeGreaterThanOrEqual(290);
  expect(card.width).toBeGreaterThanOrEqual(260);
  const nextCard = await chooser.locator('.track-card-select').nth(4).boundingBox();
  expect(nextCard.x).toBeLessThan(gallery.x + gallery.width);
  expect(nextCard.x + nextCard.width).toBeGreaterThan(gallery.x + gallery.width);
  await expect(chooser.locator('.track-card-select').nth(3)).toBeInViewport({ ratio: 1 });
  expect(title.y - card.y).toBeGreaterThan(card.height * .5);
  expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.width);
  expect(dimensions.scrollHeight).toBeLessThanOrEqual(dimensions.height + 1);
  expect(gallery.y + gallery.height).toBeLessThanOrEqual(footer.y + 1);
  expect(footer.width).toBeGreaterThan(gallery.width - 1);
  expect(cta.x).toBeGreaterThan(footer.x + footer.width * .66);
  expect(cta.height).toBeGreaterThanOrEqual(44);
  await expect(art).toHaveAttribute('src', /track-teasers\/coast\.jpg$/);
  await expect(chooser.locator('#track-choose-brief')).toHaveText(/Dusk coast/);
  await expect(coast.locator('.track-preview')).toHaveCSS('clip-path', /^(polygon|shape)\(/);
  await expect(coast).toHaveCSS('clip-path', 'none');
  const posterRim = (card) => card.evaluate(button => getComputedStyle(button, '::before').backgroundImage);
  expect(await posterRim(coast)).toMatch(/255, 182, 107/);

  const hintButtons = coast.locator('..').locator('.route-card-preview, .track-pack-action:not([hidden])');
  expect(await hintButtons.count()).toBeGreaterThan(0);
  for (const hit of await hintButtons.all()) {
    const size = await hit.boundingBox();
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
  }

  await expect(coast).toBeFocused();
  await page.keyboard.press('End');
  const farCard = chooser.locator('.track-card-select').last();
  await expect(farCard).toBeFocused();
  await expect(farCard).toBeInViewport({ ratio: 1 });
  expect(await confirm.boundingBox()).toEqual(cta);
  await page.keyboard.press('Home');
  await expect(coast).toBeFocused();
  await neon.click();
  await expect(neon).toHaveAttribute('aria-pressed', 'true');
  await expect(coast).toHaveAttribute('aria-current', 'true');
  await expect(art).toHaveAttribute('src', /track-teasers\/neon\.jpg$/);
  await expect(chooser.locator('#track-choose-brief')).toHaveText(/Rainy night/);
  expect(await posterRim(neon)).toMatch(/255, 182, 107/);
  expect(await posterRim(coast)).not.toMatch(/255, 182, 107/);
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
});

test('desktop gallery browse arrows keep their slots and transfer focus at the edge', async ({ page }) => {
  test.setTimeout(ciTimeout(90_000));
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  await opener.click();
  const chooser = page.locator('#track-chooser');
  const prev = chooser.locator('#track-gallery-prev');
  const next = chooser.locator('#track-gallery-next');
  const list = chooser.locator('.track-select');
  const coast = chooser.locator('[data-track="coast"]');
  const confirm = chooser.locator('#track-choose-confirm');
  const offset = () => list.evaluate(el => el.scrollLeft);
  await settled(chooser);
  expect(await prev.count()).toBe(1);
  expect(await next.count()).toBe(1);
  await expect(prev).toHaveAttribute('aria-disabled', 'true');
  await expect(next).toHaveAttribute('aria-disabled', 'false');

  const left = await prev.evaluate(el => el.getBoundingClientRect().toJSON());
  const [shelf, right, cta] = await Promise.all([list, next, confirm].map(el => el.boundingBox()));
  expect(left.width).toBeGreaterThanOrEqual(44);
  expect(right.width).toBeGreaterThanOrEqual(44);
  expect(left.x + left.width).toBeLessThanOrEqual(shelf.x);
  expect(right.x).toBeGreaterThanOrEqual(shelf.x + shelf.width - 1);

  await expect(coast).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(next).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(coast).toBeFocused();

  await page.evaluate(() => {
    window.addEventListener('wheel', event => { window.trackWheelPrevented = event.defaultPrevented; }, { once: true });
  });
  await page.mouse.move(shelf.x + shelf.width / 2, shelf.y + shelf.height / 2);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => window.trackWheelPrevented)).toBe(false);
  expect(await offset()).toBe(0);

  await next.click();
  await expect.poll(offset).toBeGreaterThan(0);
  await expect(prev).toHaveAttribute('aria-disabled', 'false');
  await expect(coast).toHaveAttribute('aria-pressed', 'true');
  expect(await confirm.boundingBox()).toEqual(cta);
  await prev.click();
  await expect.poll(offset).toBe(0);
  await expect(prev).toHaveAttribute('aria-disabled', 'true');
  await expect(prev).toBeHidden();
  await expect(coast).toBeFocused();

  for (let pageIndex = 0; pageIndex < 8 && await next.getAttribute('aria-disabled') === 'false'; pageIndex++) {
    await next.click();
    await expect(list).not.toHaveAttribute('data-track-gliding', '');
  }
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await expect(next).toBeHidden();
  await expect(list.locator('.track-card-select:focus')).toBeInViewport({ ratio: 1 });
  await expect(coast).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();
  await expect(opener).toBeFocused();

  await selectLocale(page, 'zh-TW');
  await opener.click();
  await expect(chooser.getByRole('group', { name: '瀏覽賽道' })).toBeVisible();
  await expect(prev).toHaveAttribute('aria-label', '上一組賽道');
  await expect(prev).toBeHidden();
  await expect(chooser.getByRole('button', { name: '下一組賽道' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await opener.click();
  await expect(chooser).toBeVisible();
  await expect(chooser.locator('.track-gallery-browse')).toBeHidden();
});

test('environment filters browse real cards without changing the applied or staged route', async ({page}, info) => {
  test.setTimeout(ciTimeout(90_000));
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
  const chips = chooser.getByRole('group',{name:'Track environment'});
  const coast = chooser.locator('[data-track="coast"]');
  const city = chips.getByRole('button',{name:'City'});
  const next = chooser.locator('#track-gallery-next');
  await expect(chips.getByRole('button',{name:'All'})).toHaveAttribute('aria-pressed','true');
  await city.click();
  await expect(city).toBeFocused();
  await expect(city).toHaveAttribute('aria-pressed','true');
  await expect(coast).toHaveCount(1);
  await expect(coast).toBeHidden();
  await expect(coast).toHaveAttribute('aria-current','true');
  await expect(chooser.locator('#track-choose-selection')).toHaveText('Coast');
  await expect(chooser.locator('.track-card-select:visible')).toHaveCount(4);
  const neon = chooser.locator('[data-track="neon"]');
  await neon.focus();
  await page.keyboard.press('End');
  await expect(chooser.locator('[data-upcoming-track="stormline-megacity"]')).toBeFocused();
  await expect(chooser.locator('#track-choose-selection')).toHaveText('Coast');
  await page.screenshot({path:info.outputPath('desktop-track-city-filter.png'),scale:'css'});
  await chips.getByRole('button',{name:'Desert'}).click();
  await expect(chooser.locator('.track-card-select:visible')).toHaveCount(2);
  await expect(next).toHaveAttribute('aria-disabled','true');
  await page.setViewportSize({width:390,height:844});
  await expect(chips).toBeHidden();
  await expect(chooser.locator('#track-choose-brief')).toBeHidden();
  await expect(coast).toBeVisible();
  await expect(coast).toBeFocused();
  await expect(chooser.locator('#track-choose-selection')).toHaveText('Coast');
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track','coast');
  await page.setViewportSize({width:1440,height:900});
  await selectLocale(page,'zh-TW');
  await opener.click();
  await expect(chooser.locator('#track-choose-brief')).toHaveText(/黃昏海岸/);
  const zh = chooser.getByRole('group',{name:'賽道環境'});
  await expect(zh.getByRole('button',{name:'全部'})).toHaveAttribute('aria-pressed','true');
  await zh.getByRole('button',{name:'海岸'}).click();
  await expect(chooser.locator('.track-card-select:visible')).toHaveCount(2);
  await expect(coast).toBeVisible();
  const all = zh.getByRole('button',{name:'全部'});
  await all.click();
  await expect(all).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(zh).toBeHidden();
  await expect(coast).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();
  await expect(opener).toBeFocused();
});

test('closing the track gallery consumes its Back entry before rapid reopening', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  const gallery = page.locator('#track-chooser');
  await opener.click();
  await expect(gallery).toBeVisible();
  await gallery.evaluate(dialog => {
    const watch = new MutationObserver(() => {
      if (dialog.hasAttribute('open')) return;
      dialog.dataset.historyDepthAtClose = String(history.state?.skylineRushDialog?.length ?? 0);
      watch.disconnect();
    });
    watch.observe(dialog, { attributeFilter: ['open'] });
  });
  await gallery.locator('#track-choose-close').click();
  await expect(gallery).toBeHidden();
  await expect(gallery).toHaveAttribute('data-history-depth-at-close', '0');
  await opener.click();
  await expect(gallery.locator('[data-track="coast"]')).toBeFocused();
  await page.goBack();
  await expect(gallery).toBeHidden();
  await expect(opener).toBeFocused();
});
