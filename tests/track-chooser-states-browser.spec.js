import { test, expect, settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { selectLocale } from './helpers/locale-browser.js';
import { RACE_TRACKS } from '../src/game.js';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
  });
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test('forced colors hide the Home content behind the track chooser at ' + viewport.width + 'x' + viewport.height, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('#lobby-tracks-toggle').click();
    const chooser = page.locator('#track-chooser');
    await expect(chooser).toBeVisible();
    await expect(chooser).toHaveCSS('background-color', /^rgb\(/);
  });
}

test('race availability colors stay distinct from pending selection and the confirmation action', async ({ page }) => {
  await page.goto('/');
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  for (const [selector, state, label, color] of [
    ['[data-track="coast"]', 'selected', '已選擇', 'rgb(255, 203, 130)'],
    ['[data-track="neon"]', 'available', '可選擇', 'rgb(131, 240, 178)'],
    ['[data-track="canyon"]', 'locked', '未解鎖', 'rgb(255, 179, 156)'],
    ['[data-upcoming-track="dune-tempest"]', 'preview', '預覽', 'rgb(199, 169, 255)'],
  ]) {
    const card = chooser.locator(selector);
    await expect(card).toHaveAttribute('data-track-state', state);
    await expect(card.locator('small')).toHaveText(label);
    await expect(card.locator('small')).toHaveCSS('color', color);
  }

  const action = chooser.locator('#track-choose-confirm');
  await chooser.locator('[data-upcoming-track="dune-tempest"]').click();
  await expect(action).toHaveAccessibleName('在首頁預覽');
  await expect(action).toHaveAttribute('data-preview-only', 'true');
  await expect(chooser.locator('#track-choose-state')).toHaveCSS('color', 'rgb(199, 169, 255)');
  await chooser.locator('[data-track="canyon"]').click();
  await expect(action).toHaveAccessibleName('在首頁預覽');
  await expect(chooser.locator('#track-choose-state')).toHaveCSS('color', 'rgb(255, 179, 156)');
  await chooser.locator('[data-track="neon"]').click();
  await expect(action).toHaveAccessibleName(/^(確認賽道|下載並選擇|更新並選擇)$/);
  await expect(action).toHaveAttribute('data-preview-only', 'false');
  await expect(chooser.locator('[data-track="neon"] small')).toHaveCSS('color', 'rgb(131, 240, 178)');
  await action.click();
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'neon');
  await expect(page.locator('#start-button')).toBeEnabled();
});

test('every playable, locked and upcoming card can select its own Home map without unlocking races', async ({ page }) => {
  test.setTimeout(ciTimeout(120_000));
  await page.goto('/');
  const ids = [...Object.keys(RACE_TRACKS), ...Object.keys(UPCOMING_TRACKS)];
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-chooser .track-select .track-card-select')).toHaveCount(ids.length);
  for (const id of ids) {
    const card = page.locator('#track-chooser').locator(`[data-track="${id}"], [data-upcoming-track="${id}"]`);
    await expect(card).toBeEnabled();
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#track-choose-confirm').click();
    await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', id);
    await expect(page.locator('#lobby-hero-art')).toHaveAttribute('src', new RegExp(`track-teasers/${id}\\.jpg$`));
    if (Object.hasOwn(UPCOMING_TRACKS, id) || !['coast', 'neon'].includes(id))
      await expect(page.locator('#start-button')).toBeDisabled();
    await page.locator('#lobby-tracks-toggle').click();
  }
});

for (const [name, width, height, asset, artworkWidth, artworkHeight] of [
  ['desktop', 1440, 900, 'tokyo@3x.webp', 1491, 1807],
  ['portrait', 390, 844, 'tokyo.jpg', 1136, 410],
  ['landscape', 844, 390, 'tokyo.jpg', 1136, 410],
]) {
  test(`Tokyo neighborhood artwork and shortcut map appear in the ${name} chooser and home preview`, async ({page}, info) => {
    await page.setViewportSize({width,height});
    await page.goto('/');
    if (name === 'landscape') await selectLocale(page, 'en');
    await page.locator('#lobby-tracks-toggle').click();
    const card = page.locator('#track-chooser [data-track="tokyo"]');
    await card.click();
    const picture = card.locator('.track-preview img');
    await expect(picture).toBeVisible();
    await expect.poll(() => picture.evaluate(image => [
      image.currentSrc.split('/').pop(), image.naturalWidth, image.naturalHeight,
    ])).toEqual([asset, artworkWidth, artworkHeight]);
    await expect(card.locator('.route-tokyo-shortcut')).toHaveCount(2);
    await page.screenshot({path:info.outputPath(`tokyo-chooser-${name}.png`)});
    await page.locator('#track-choose-map').click();
    const enlarged = page.locator('#route-map-preview');
    await expect(enlarged.locator('.route-preview-key')).toBeVisible();
    await expect(enlarged.locator('.route-preview-key li')).toHaveText(name === 'landscape'
      ? ['Shortcuts A / B', 'Charging lanes', 'Tokyo Tower']
      : ['A／B 捷徑', '地面充電路段', '東京鐵塔']);
    await page.screenshot({path:info.outputPath(`tokyo-full-map-${name}.png`), animations:'disabled'});
    await enlarged.locator('.route-preview-close').click();
    await page.locator('#track-choose-confirm').click();
    await expect(page.locator('#lobby-hero-art')).toHaveAttribute('src',/track-teasers\/tokyo\.jpg$/);
    await expect(page.locator('#lobby-hero-map .route-tokyo-tower')).toBeVisible();
    await page.screenshot({path:info.outputPath(`tokyo-home-${name}.png`)});
  });
}

test('track badges and actual text lines stay clear of independent map and download hit areas', async ({ page }, info) => {
  test.setTimeout(ciTimeout(120_000));
  await page.goto('/');
  for (const locale of ['en', 'zh-TW']) {
    await selectLocale(page, locale);
    await page.locator('#lobby-tracks-toggle').click();
    const chooser = page.locator('#track-chooser');
    // The shell fades sooner than its translated card shelf. Measure real hit boxes
    // after the shelf finishes; fractional compositor translations skew DOMRect edges.
    await settled(chooser.locator('.track-select'));
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768], [1280, 720]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      const issues = await chooser.locator('.track-card-shell').evaluateAll(shells => {
        const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
        const textRects = node => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return [...range.getClientRects()].filter(rect => rect.width > 0);
        };
        return shells.flatMap(shell => {
          const card = shell.querySelector('.track-card-select');
          const title = card.querySelector('strong'), badge = card.querySelector('small'), meta = badge.parentElement;
          const controls = [...shell.querySelectorAll('.route-card-preview, .track-pack-action:not([hidden])')]
            .map(node => node.getBoundingClientRect());
          const label = badge.getBoundingClientRect(), bounds = card.getBoundingClientRect();
          const rects = [...textRects(title), ...textRects(meta)];
          const badgeRects = textRects(badge);
          const id = card.dataset.track ?? card.dataset.upcomingTrack;
          const errors = [];
          if (!badgeRects.length || Math.max(...badgeRects.map(r => r.top)) - Math.min(...badgeRects.map(r => r.top)) > 2)
            errors.push(id + ': status wraps');
          if (label.right > bounds.right + 1 || label.bottom > bounds.bottom + 1) errors.push(id + ': badge clipped');
          if (rects.some(rect => rect.left < bounds.left - 1 || rect.right > bounds.right + 1 ||
              rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)) errors.push(id + ': text clipped');
          if (rects.some(rect => controls.some(control => overlap(rect, control)))) errors.push(id + ': text intersects action');
          if (controls.some(control => control.width < 44 || control.height < 44)) errors.push(id + ': small hit target');
          return errors;
        });
      });
      expect(issues, locale + ' ' + width + 'x' + height).toEqual([]);
      await page.screenshot({ path: info.outputPath('track-download-labels-' + locale + '-' + width + 'x' + height + '.png'), animations: 'disabled', scale: 'css' });
    }
    await page.locator('#track-choose-close').click();
    await expect(chooser).toBeHidden();
  }
});

test('tall portrait puts real artwork above the card copy and in the pinned track brief', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const coast = chooser.locator('[data-track="coast"]');
  const art = chooser.locator('#track-choose-art');
  const map = chooser.locator('#track-choose-map');
  const confirm = chooser.locator('#track-choose-confirm');
  const list = chooser.locator('.track-select');
  const title = await coast.locator('strong').boundingBox();
  const card = await coast.boundingBox();
  expect(title.y - card.y).toBeGreaterThanOrEqual(42);
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute('src', /track-teasers\/coast\.jpg$/);
  const [brief, mapBox, actionBefore, listBox] = await Promise.all(
    [art, map, confirm, list].map(node => node.boundingBox()),
  );
  expect(brief.width).toBeGreaterThanOrEqual(340);
  expect(mapBox.width).toBeGreaterThanOrEqual(44);
  expect(mapBox.height).toBeGreaterThanOrEqual(44);
  expect(actionBefore.height).toBeGreaterThanOrEqual(44);
  expect(brief.y).toBeGreaterThanOrEqual(listBox.y + listBox.height - 1);
  await chooser.locator('[data-track="neon"]').click();
  await expect(art).toHaveAttribute('src', /track-teasers\/neon\.jpg$/);
  await expect(coast).toHaveAttribute('aria-current', 'true');
  await expect(chooser.locator('[data-track="neon"]')).toHaveAttribute('aria-pressed', 'true');
  await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await confirm.boundingBox()).toEqual(actionBefore);
  await page.screenshot({ path: info.outputPath('track-brief-390x844-zh-TW.png'), animations: 'disabled', scale: 'css' });
});

test.describe('track artwork on touch displays', () => {
  test.use({ hasTouch: true, reducedMotion: 'reduce' });
  test('tones down only mobile photography while keeping desktop and forced colors unchanged', async ({ page }, info) => {
    test.setTimeout(ciTimeout(75_000));
    await page.goto('/');
    await page.locator('#lobby-tracks-toggle').click();
    const card = page.locator('#track-chooser [data-track="neon"]');
    await card.click();
    const art = card.locator('.track-preview img');
    const brief = page.locator('#track-choose-art');
    const title = card.locator('strong');
    const map = page.locator('#track-choose-map');
    const results = {};
    for (const [name, width, height] of [
      ['desktop', 1440, 900], ['portrait', 390, 844], ['landscape', 924, 412],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(art).toBeVisible();
      await expect(brief).toBeVisible();
      await expect.poll(() => art.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect.poll(() => brief.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      const filters = await Promise.all([art, brief, title, map].map(node =>
        node.evaluate(el => getComputedStyle(el).filter)));
      results[name] = filters;
      await page.screenshot({ path: info.outputPath(`track-art-tone-${name}.png`), scale: 'css' });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(art).toHaveCSS('filter', 'none');
    await expect(brief).toHaveCSS('filter', 'none');
    const dim = ['brightness(0.86)', 'brightness(0.86)', 'none', 'none'];
    expect(results).toEqual({
      desktop: ['none', 'none', 'none', 'none'],
      portrait: dim,
      landscape: ['brightness(0.86)', 'none', 'none', 'none'],
    });
  });
});
