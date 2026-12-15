import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, openGarage, settled, test } from './helpers/test.js';

const dimensions = chooser => chooser.evaluate(dialog => {
  const bounds = selector => {
    const node = dialog.querySelector(selector);
    const r = node.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  };
  return {
    dialog: bounds(':scope > header'), back: bounds('#track-choose-close'),
    list: bounds('.track-select'), footer: bounds('.track-chooser-footer'),
    image: bounds('#track-choose-art'), map: bounds('#track-choose-map'),
    confirm: bounds('#track-choose-confirm'), bulk: bounds('#track-choose-download-all'),
  };
});

const missedTargets = chooser => chooser.evaluate(dialog => {
  const usable = node => {
    const r = node.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) return false;
    return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  };
  return [...dialog.querySelectorAll('#track-choose-close, #track-choose-map, #track-choose-confirm, #track-choose-download-all:not([hidden])')].filter(node => !usable(node)).map(node => node.id);
});

const cardObstructions = chooser => chooser.evaluate(dialog => {
  const overlap = (a,b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
  const positions = node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].filter(r => r.width > 0);
  };
  return [...dialog.querySelectorAll('.track-card-shell')].flatMap(shell => {
    const card = shell.querySelector('.track-card-select'), label = card.querySelector('strong');
    const actions = [...shell.querySelectorAll('.route-card-preview, .track-pack-action:not([hidden])')]
      .map(button => button.getBoundingClientRect());
    const r = card.getBoundingClientRect();
    return [...positions(label), ...positions(card.querySelector('small').parentElement)].some(text =>
      text.left < r.left - 1 || text.right > r.right + 1 || text.bottom > r.bottom + 1 ||
      actions.some(hit => overlap(text, hit))) ? [card.dataset.track ?? card.dataset.upcomingTrack] : [];
  });
});

async function openChooser(page, input) {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await gotoHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  await opener[input]();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  return { chooser, opener };
}

test.describe('portrait to landscape on the phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'zh-TW', reducedMotion: 'reduce' });

  test('keeps the original phone portrait cards and uses the poster shelf only at roomier touches', async ({ page }, info) => {
    test.setTimeout(ciTimeout(90_000));
    const { chooser, opener } = await openChooser(page, 'tap');
    const neon = chooser.locator('[data-track="neon"]');
    await neon.tap();
    await expect(neon).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.locator('#track-choose-art')).toHaveAttribute('src', /neon.jpg$/);
    await expect(chooser.locator('.track-chooser-heading .track-mobile-kicker')).toHaveText('賽道圖庫');
    const filters = chooser.locator('.track-gallery-filters');
    const city = filters.locator('[data-track-filter="city"]');
    const grid = chooser.locator('.track-select');
    await expect(filters).toBeHidden();
    await expect.poll(() => grid.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(filters).toBeVisible();
    await city.tap();
    await expect(city).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.locator('[data-track="coast"]')).toBeHidden();
    await expect(neon).toHaveAttribute('aria-pressed', 'true');
    await filters.locator('[data-track-filter="all"]').tap();
    await expect(chooser.locator('[data-track="coast"]')).toBeVisible();
    await city.tap();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(filters).toBeHidden();
    await expect(chooser.locator('[data-track="coast"]')).toBeVisible();
    await expect(neon).toHaveAttribute('aria-pressed', 'true');
    const back = chooser.locator('#track-choose-close .panel-nav-button__back img');
    await expect(back).toBeVisible();
    await expect.poll(() => back.evaluate(icon => [icon.naturalWidth, icon.naturalHeight])).toEqual([72, 72]);

    for (const [width, height] of [[390, 844], [430, 932], [480, 960], [320, 568], [820, 1180], [1024, 768], [844, 390], [667, 375], [568, 320], [756, 265]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      const shelf = height >= 350 && (width > height || width > 760);
      const rail = !shelf && width > height && height >= 310;
      if (shelf) {
        await expect(filters).toBeVisible();
        const [controls, scroll] = await chooser.evaluate(dialog => [
          [...dialog.querySelectorAll('.track-gallery-filters button')].map(node => {
            const r = node.getBoundingClientRect();
            return Math.min(r.width, r.height);
          }),
          dialog.querySelector('.track-select').scrollWidth - dialog.querySelector('.track-select').clientWidth,
        ]);
        expect(Math.min(...controls)).toBeGreaterThanOrEqual(44);
        expect(scroll).toBeGreaterThan(100);
        await expect(chooser.locator('#track-choose-art')).toBeVisible();
      } else {
        await expect(filters).toBeHidden();
        expect(await grid.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      const d = await dimensions(chooser);
      if (process.env.MOTORSPORT_VISUAL) await info.attach(`geometry-${width}x${height}`, { body: JSON.stringify(d), contentType: 'application/json' });
      expect(d.back.x, `${width}×${height} back`).toBeLessThan(d.dialog.x + 24);
      expect(d.footer.right, `${width}×${height} footer`).toBeLessThanOrEqual(width + 1);
      expect(d.footer.bottom, `${width}×${height} footer`).toBeLessThanOrEqual(height + 1);
      if (rail) {
        expect(d.list.right, `${width}×${height} list beside rail`).toBeLessThanOrEqual(d.footer.x + 1);
        expect(d.confirm.y, `${width}×${height} CTA separated from bulk`).toBeGreaterThanOrEqual(d.bulk.bottom);
        expect(d.image.w, `${width}×${height} teaser`).toBeGreaterThan(100);
        expect(d.image.y).toBeGreaterThanOrEqual(d.footer.y);
      } else {
        expect(d.list.bottom, `${width}×${height} list above footer`).toBeLessThanOrEqual(d.footer.y + 1);
        expect(d.confirm.x).toBeGreaterThanOrEqual(d.footer.x);
      }
      expect(await cardObstructions(chooser), `${width}×${height} labels and controls must not intersect`).toEqual([]);
      await expect.poll(() => missedTargets(chooser), { message: `${width}×${height} native controls` }).toEqual([]);
      for (const [id, selected] of [['coast', false], ['neon', true]]) {
        const card = chooser.locator('[data-track="' + id + '"]');
        await expect(card).toHaveAttribute('aria-pressed', String(selected));
        const art = await card.locator('.track-preview img').evaluate(async img => {
          await img.decode();
          const { width: w, height: h } = img.getBoundingClientRect();
          return { source: new URL(img.currentSrc).pathname.split('/').pop(),
            density: Math.min(img.naturalWidth / w, img.naturalHeight / h) };
        });
        expect(art.source).toBe(id + (shelf ? '@3x.webp' : '.jpg'));
        expect(art.density, `${width}×${height} ${id} painted native density`).toBeGreaterThanOrEqual(3);
      }
      if ([390, 430, 844].includes(width)) {
        const layers = await chooser.evaluate(dialog => {
          const poster = dialog.querySelector('[data-track="neon"] .track-preview');
          const panel = dialog.querySelector('.track-chooser-footer > div');
          const copy = panel.querySelector('.track-brief-copy');
          return {
            posterVeil: getComputedStyle(poster, '::after').backgroundImage,
            artOpacity: getComputedStyle(poster).opacity,
            briefVeil: getComputedStyle(panel, '::before').content,
            copyBacking: getComputedStyle(copy, '::before').content,
            copyWidth: copy.getBoundingClientRect().width,
            briefWidth: panel.getBoundingClientRect().width,
          };
        });
        expect(layers.posterVeil).toMatch(shelf ? /linear-gradient\(0deg,.*rgba\(0, 0, 0, 0\) 75%\)/ : /linear-gradient\(to top,.*rgba\(0, 0, 0, 0\) 67%\)/);
        expect(layers.artOpacity).toBe('1');
        expect(layers.briefVeil).toBe('none');
        expect(layers.copyBacking === 'none').toBe(shelf);
        expect(layers.copyWidth).toBeLessThan(layers.briefWidth);
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`track-chooser-${width}x${height}.png`), scale: 'css' });
      }
    }
    await page.setViewportSize({ width: 844, height: 390 });
    await chooser.locator('.track-select').evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await expect(neon).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => missedTargets(chooser)).toEqual([]);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(chooser).toHaveCSS('background-image', 'none');
    await expect.poll(() => missedTargets(chooser)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(chooser).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
    // The touch dismissal must restore the whole Home, not just the Track opener.
    await page.emulateMedia({ forcedColors: 'none' });
    await page.setViewportSize({ width: 390, height: 844 });
    await opener.tap();
    await expect(chooser).toBeVisible();
    await chooser.locator('#track-choose-close').tap();
    await expect(chooser).toBeHidden();
    await openGarage(page, 'tap');
  });
});

test.describe('desktop retains its independent track layout', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('never exposes the mobile rail or labels on other layouts', async ({ page }) => {
    const { chooser } = await openChooser(page, 'click');
    const d = await dimensions(chooser);
    await expect(chooser.locator('.track-chooser-heading .track-mobile-kicker')).toBeHidden();
    await expect(chooser.locator('#track-gallery-next')).toBeVisible();
    expect(d.list.bottom).toBeLessThanOrEqual(d.footer.y + 1);
  });
});
