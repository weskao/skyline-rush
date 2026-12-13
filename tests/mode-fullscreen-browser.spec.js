import { expect, gotoHome, test } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { openLobbyModes } from './helpers/home-lobby.js';

const layouts = [
  ['desktop', 1440, 900], ['portrait', 320, 568], ['landscape', 568, 320], ['tablet', 820, 1180],
  ['book', 844, 390, [[0, 0, 410, 390], [434, 0, 410, 390]]],
  ['tabletop', 600, 900, [[0, 0, 600, 430], [0, 460, 600, 440]]],
];

for (const [name, width, height, segments] of layouts) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: name !== 'desktop', reducedMotion: 'reduce' });
    test('mode selection replaces Home, keeps the original slots, and returns with one history step', async ({ page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(segments => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : context.call(this, kind, ...args);
        };
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: {
          segments: segments.map(([left, top, width, height]) => ({ left, top, width, height })),
        } });
      }, segments);
      await gotoHome(page);
      const gallery = page.locator('#lobby-mode-options'), opener = page.locator('#lobby-modes-toggle');
      const back = gallery.locator('#mode-gallery-back');
      const catalog = gallery.locator('#mode-gallery-catalog'), briefing = gallery.locator('#mode-gallery-briefing');
      const rules = page.locator('#race-rules-row');
      const endless = gallery.locator('button[data-race-mode="endless"][data-mode-plate="time"]');
      const time = gallery.locator('button[data-race-mode="time"][data-mode-plate="endless"]');
      const homeStart = page.locator('#start-button'), done = gallery.locator('#mode-gallery-done');
      const activate = control => control[name === 'desktop' ? 'click' : 'tap']();
      await openLobbyModes(page, name === 'desktop' ? 'click' : 'tap');
      await expect(gallery).toBeVisible();
      await expect(back).toBeFocused();
      expect(await gallery.evaluate(el => el.closest('main, dialog') === null)).toBe(true);
      expect(await homeStart.evaluate(el => el.closest('[inert][aria-hidden="true"]') !== null)).toBe(true);
      await expect(page.getByRole('button', { name: 'Start race', exact: true })).toHaveCount(0);
      const bounds = await gallery.boundingBox();
      if (segments) expect(segments.some(([x, y, w, h]) => bounds.x === x && bounds.y === y && bounds.width === w && bounds.height === h)).toBe(true);
      else expect(bounds).toEqual({ x: 0, y: 0, width, height });
      expect(await gallery.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expect(briefing.locator('#race-rules-row')).toHaveCount(1);
      const description = briefing.locator('#mode-gallery-description');
      await expect(description).toBeVisible();
      const initialDescription = await description.textContent();
      const [left, right, header, backBox] = await Promise.all([
        catalog.boundingBox(), briefing.boundingBox(), gallery.locator('header.mode-gallery-heading').boundingBox(), back.boundingBox(),
      ]);
      expect(header.x).toBe(bounds.x);
      expect(header.width).toBe(bounds.width);
      expect(backBox.x - bounds.x).toBeLessThanOrEqual(28);
      expect(backBox.width).toBe(44);
      expect(backBox.height).toBe(44);
      expect(await back.locator('[data-art-icon="back"]').count()).toBe(1);
      expect(right.y - (header.y + header.height)).toBeGreaterThanOrEqual(7);
      if (name === 'desktop' || name === 'landscape') {
        expect(left.x + left.width).toBeLessThan(right.x);
        expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(1);
        if (name === 'desktop') expect(right.height, 'brief should not stretch into an empty column').toBeLessThan(left.height / 2);
        await expect(catalog).toHaveCSS('overflow-y', 'auto');
        await expect(briefing).toHaveCSS('overflow-y', 'auto');
      } else {
        expect(right.y + right.height).toBeLessThanOrEqual(left.y);
        expect((await catalog.evaluate(el => getComputedStyle(el).gridTemplateColumns)).split(' ')).toHaveLength(1);
      }
      await expect(gallery.locator('button[data-race-mode]')).toHaveCount(12);
      await expect(gallery.locator('button[data-race-mode]').nth(1)).toHaveText('Endless Highway');
      if (name === 'desktop') {
        const featured = catalog.locator('button[data-race-mode="classic"]');
        const [{ y, height }, label] = await Promise.all([featured.boundingBox(), featured.locator(':scope > span:last-child').boundingBox()]);
        expect(y + height - (label.y + label.height)).toBeGreaterThanOrEqual(28);
        const photo = await featured.evaluate(el => getComputedStyle(el, '::after').backgroundImage);
        expect(photo).toContain('/feature-assets/race-lobby/featured-classic@3x.webp');
      }
      if (name === 'desktop') {
        await page.keyboard.press('Shift+Tab');
        await expect.poll(() => page.evaluate(() => document.querySelector('#lobby-mode-options').contains(document.activeElement))).toBe(true);
        await page.keyboard.press('Tab');
        await expect(back).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(done).toBeFocused();
      }
      await activate(endless);
      await expect(endless).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', 'endless');
      await expect(description).not.toHaveText(initialDescription);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('mode-page.png'), scale: 'css' });
      await activate(time);
      await expect(time).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('body')).toHaveAttribute('data-race-mode', 'time');
      await expect(rules.locator('#mode-rules-summary')).not.toBeEmpty();
      await expect(back).toBeInViewport({ ratio: 1 });
      await activate(done);
      await expect(gallery).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(page.locator('#intro #race-rules-row')).toHaveCount(1);
      expect(await homeStart.evaluate(el => el.closest('[inert]'))).toBe(null);
      await expect(opener).toContainText('Time Attack');
      await activate(opener);
      await page.goBack();
      await expect(gallery).toBeHidden();
      await expect(opener).toBeFocused();
      if (name === 'desktop' || name === 'portrait') {
        await opener.press('ArrowDown');
        await expect(time).toBeFocused();
        await expect(time).toBeInViewport();
        await page.keyboard.press('Escape');
        await expect(gallery).toBeHidden();
        await expect(opener).toBeFocused();
      }
      if (['desktop', 'portrait', 'landscape'].includes(name)) {
        await activate(page.locator('#lobby-tracks-toggle'));
        const atlasBack = page.locator('#track-choose-close');
        await expect(atlasBack).toBeVisible();
        const atlasBox = await atlasBack.boundingBox();
        expect(Math.abs(atlasBox.x - backBox.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(atlasBox.y - backBox.y)).toBeLessThanOrEqual(2);
        await expect(atlasBack.locator('[data-art-icon="back"]')).toBeVisible();
      }
    });
  });
}
