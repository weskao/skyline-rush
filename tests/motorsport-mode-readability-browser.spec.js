import { expect, gotoHome, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';

async function expectCleanCorners(button) {
  expect(await button.evaluate(el => {
    const box = getComputedStyle(el);
    const rim = getComputedStyle(el, '::before');
    const face = getComputedStyle(el, '::after');
    const rect = el.getBoundingClientRect();
    return {
      nativeClip: box.clipPath, nativeRim: box.borderTopColor, nativeFace: box.backgroundColor,
      nativeImage: box.backgroundImage, nativeShadow: box.boxShadow,
      rimCut: rim.clipPath, faceCut: face.clipPath,
      paints: [rim.backgroundImage, face.backgroundImage],
      pointer: [rim.pointerEvents, face.pointerEvents],
      comfortable: rect.height >= 43.98 && rect.width >= 43.98,
    };
  })).toEqual({
    nativeClip: 'none', nativeRim: 'rgba(0, 0, 0, 0)', nativeFace: 'rgba(0, 0, 0, 0)',
    nativeImage: 'none', nativeShadow: 'none',
    rimCut: expect.stringMatching(/^polygon/), faceCut: expect.stringMatching(/^polygon/),
    paints: [expect.stringMatching(/^linear-gradient/), expect.stringMatching(/^linear-gradient/)],
    pointer: ['none', 'none'], comfortable: true,
  });
}

const layouts = [
  ['desktop', 1440, 900, 'en'],
  ['portrait', 390, 844, 'zh-TW'],
  ['short portrait', 320, 568, 'en'],
  ['medium phone', 375, 667, 'en'],
  ['short landscape', 568, 320, 'zh-TW'],
  ['tablet', 820, 1180, 'en'],
  ['book fold', 844, 390, 'en', [[0, 0, 410, 390], [434, 0, 410, 390]]],
  ['tabletop fold', 600, 900, 'zh-TW', [[0, 0, 600, 430], [0, 460, 600, 440]]],
];

for (const [name, width, height, locale, segments] of layouts) {
  test.describe(name, () => {
    const touch = name !== 'desktop';
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('open mode gallery has readable labels, a contrast layer and reachable actions', async ({ page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(({ locale, segments }) => {
        localStorage.setItem('skyline-rush-locale', locale);
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: {
          segments: segments.map(([left, top, width, height]) => ({ left, top, width, height })),
        } });
      }, { locale, segments });
      await gotoHome(page);
      if (segments) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', name.startsWith('book') ? 'vertical' : 'horizontal');
      const cameraDock = page.locator('#showcase-camera-dock');
      if (!touch) await expect(cameraDock).toBeVisible();
      await openLobbyModes(page, touch ? 'tap' : 'click');
      expect(await cameraDock.evaluate(el => Boolean(el.closest('[inert]')))).toBe(true);
      const gallery = page.locator('#lobby-mode-options');
      const heading = gallery.locator('h2');
      const back = gallery.locator('#mode-gallery-back');
      const done = gallery.locator('#mode-gallery-done');
      const choice = gallery.locator('button[data-race-mode="classic"]');
      const secondary = gallery.locator('button[data-race-mode="custom"]');
      const fontSize = locator => locator.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      expect(await fontSize(heading)).toBeGreaterThanOrEqual(touch ? 18 : 26);
      expect(await fontSize(secondary)).toBeGreaterThanOrEqual(touch ? 14 : 17);
      await expect(gallery).toHaveCSS('background-image', /radial-gradient.+linear-gradient/);
      if (['short portrait', 'medium phone', 'short landscape'].includes(name)) await expect(back).toBeFocused();
      else await back.focus();
      await expect(heading).toBeInViewport({ ratio: 1 });
      const header = gallery.locator('.mode-gallery-heading');
      await expect(header).toHaveCSS('position', 'sticky');
      await expect(header).not.toHaveCSS('background-color', /^rgba\([^)]*, 0(?:\.\d+)?\)$/);
      for (const control of [back, done]) {
        const rect = await control.boundingBox();
        expect(rect.width).toBeGreaterThanOrEqual(43.98);
        expect(rect.height).toBeGreaterThanOrEqual(43.98);
        if (segments) expect(segments.some(([x, y, w, h]) => rect.x >= x && rect.x + rect.width <= x + w &&
          rect.y >= y && rect.y + rect.height <= y + h)).toBe(true);
      }
      await expect(back).toBeInViewport({ ratio: 1 });
      await expect(done).toBeInViewport({ ratio: 1 });
      if (!segments) {
        const headerLayout = await header.evaluate(el => {
          const [back, title, done] = [...el.children].map(child => child.getBoundingClientRect());
          const label = el.querySelector('#mode-gallery-done > span[data-i18n]');
          const range = document.createRange();
          range.selectNodeContents(label);
          return {
            row: Math.abs(back.top + back.height / 2 - done.top - done.height / 2) <= 1,
            titleBetween: title.left >= back.right && title.right <= done.left,
            labelLines: [...range.getClientRects()].filter(rect => rect.width > 0).length,
          };
        });
        expect(headerLayout).toEqual({ row: true, titleBetween: true, labelLines: 1 });
      }
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      if (name === 'medium phone') {
        // The mode replaces Home interaction, even where Start was pinned.
        const hits = await page.evaluate(() => ['#lobby-mode-options [data-race-mode="classic"]', '#start-button'].map(selector => {
          const el = document.querySelector(selector);
          const b = el.getBoundingClientRect();
          return b.width >= 44 && b.height >= 44 && el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
        }));
        expect(hits).toEqual([true, false]);
      }
      if (process.env.MOTORSPORT_VISUAL && (name === 'desktop' || name === 'portrait')) {
        await page.screenshot({ path: info.outputPath('mode-readable-open.png'), scale: 'css' });
      }
      expect(await gallery.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expectCleanCorners(secondary);
      await secondary.scrollIntoViewIfNeeded();
      expect(await secondary.evaluate(el => {
        const label = el.lastElementChild.getBoundingClientRect();
        const card = el.getBoundingClientRect();
        return card.left <= label.left && label.right <= card.right && card.top <= label.top && label.bottom <= card.bottom;
      })).toBe(true);
      const scroller = gallery.locator(name === 'desktop' || name === 'short landscape' ? '#mode-gallery-catalog' : '.mode-gallery-layout');
      if (await scroller.evaluate(el => el.scrollHeight > el.clientHeight)) {
        await scroller.evaluate(el => { el.scrollTop = 0; });
        const headerBox = await header.boundingBox();
        const after = await scroller.evaluate(el => { el.scrollTop = 180; return el.scrollTop; });
        expect(after).toBeGreaterThan(0);
        // Check native hit testing before any locator click can reset the scroll position.
        await expect.poll(() => gallery.evaluate(el => ['#mode-gallery-back', '#mode-gallery-done'].every(selector => {
          const control = el.querySelector(selector);
          const box = control.getBoundingClientRect();
          return control.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
        }))).toBe(true);
        expect(await scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
        expect(await header.boundingBox()).toEqual(headerBox);
        if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('mode-readable-scrolled.png'), scale: 'css' });
        await scroller.evaluate(el => { el.scrollTop = 0; });
      }
      const perform = touch ? 'tap' : 'click';
      await secondary[perform]();
      await expect(secondary).toHaveAttribute('aria-pressed', 'true');
      await expectCleanCorners(secondary);
      if (!touch) {
        const eventLab = gallery.locator('button[data-race-mode="eventlab"]');
        await eventLab.scrollIntoViewIfNeeded();
        await eventLab.click();
        await expect(page.locator('#event-lab-dialog')).toBeVisible();
        await page.locator('#lab-close').click();
        await expect(page.locator('#event-lab-dialog')).toBeHidden();
      }
      await done[perform]();
      if (!touch) await expect(cameraDock).toBeVisible();
      await expect(page.locator('#lobby-modes-toggle')).toBeFocused();
      await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
    });
  });
}
