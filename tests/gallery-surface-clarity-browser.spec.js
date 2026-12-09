import { expect, gotoHome, settled, test } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

for (const profile of [
  { width: 1440, height: 900, touch: false, locale: 'en' },
  { width: 390, height: 844, touch: true, locale: 'zh-TW' },
  { width: 568, height: 320, touch: true, locale: 'en' },
]) {
  test.describe('gallery surfaces ' + profile.width + 'x' + profile.height, () => {
    test.use({ viewport: { width: profile.width, height: profile.height },
      hasTouch: profile.touch, isMobile: profile.touch, reducedMotion: 'reduce' });

    test('the lead labels, shared Back and distinct track action are usable', async ({ page }, info) => {
      test.setTimeout(ciTimeout(60_000));
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        localStorage.setItem('skyline-rush-music', 'off');
        // Both galleries are opaque HTML overlays. Don't race the software
        // renderer for the fully covered Home canvas in this focused test.
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
        };
      }, profile.locale);
      await gotoHome(page);
      await openLobbyModes(page, profile.touch ? 'tap' : 'click');
      const gallery = page.locator('#lobby-mode-options');
      const modeBack = gallery.locator('#mode-gallery-back');
      const modeDone = gallery.locator('#mode-gallery-done');
      const classic = gallery.locator('button[data-race-mode="classic"]');
      await expect(classic.locator('.mode-glyph')).toHaveAttribute('data-decoded', '');
      await page.evaluate(() => document.fonts.ready);
      const heading = await classic.evaluate(tile => {
        const glyph = tile.querySelector('.mode-glyph'), title = tile.lastElementChild;
        const image = glyph.querySelector('img').getBoundingClientRect();
        const rect = tile.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(title);
        const text = range.getBoundingClientRect();
        return { textSize: parseFloat(getComputedStyle(title).fontSize), iconGround: getComputedStyle(glyph).backgroundImage,
          imageWidth: image.width, imageHeight: image.height, animation: getComputedStyle(tile, '::after').animationName,
          within: text.left >= rect.left + 6 && text.right <= rect.right - 6 && text.top >= rect.top && text.bottom <= rect.bottom,
          separate: image.right <= text.left + 1 || image.bottom <= text.top + 1 };
      });
      expect(heading.iconGround).toContain('radial-gradient');
      expect(heading.textSize).toBeGreaterThanOrEqual(profile.width === 1440 ? 33 : profile.width === 390 ? 18 : 14);
      expect([heading.imageWidth, heading.imageHeight]).toEqual([40, 40]);
      expect(heading.within, 'the label fits inside the mode tile').toBe(true);
      expect(heading.separate, 'the label and the icon have separate space').toBe(true);
      expect(heading.animation).toBe('none');
      await expect(modeDone).toBeInViewport({ ratio: 1 });
      await expect(modeDone).toHaveCSS('min-height', '44px');
      await expect(modeBack).toHaveAttribute('class', /panel-nav-button--back/);
      const navigationPaint = button => button.evaluate(element => {
        const style = getComputedStyle(element);
        return [style.backgroundImage, style.borderTopColor, style.borderRadius];
      });
      const modeBackBox = await modeBack.boundingBox();
      const backPaint = await navigationPaint(modeBack);
      const warmPaint = await modeDone.evaluate(button => getComputedStyle(button).backgroundImage);
      if (process.env.MOTORSPORT_VISUAL) await gallery.screenshot({ path: info.outputPath('mode-gallery.png'), scale: 'css' });

      await classic.focus();
      await page.keyboard.press(profile.width === 390 ? 'ArrowDown' : 'ArrowRight');
      await expect(gallery.locator('button[data-race-mode="endless"]')).toBeFocused();
      await expect(classic).toHaveAttribute('aria-pressed', 'true');
      await modeBack[profile.touch ? 'tap' : 'click']();
      await expect(page.locator('#lobby-modes-toggle')).toBeFocused();

      await page.locator('#lobby-tracks-toggle')[profile.touch ? 'tap' : 'click']();
      const tracks = page.locator('#track-chooser');
      await settled(tracks);
      const trackBack = tracks.locator('#track-choose-close');
      const trackConfirm = tracks.locator('#track-choose-confirm');
      await expect(trackBack).toHaveAttribute('type', 'button');
      await expect(trackBack.locator('.panel-nav-button__back')).toBeVisible();
      await expect(trackBack.locator('.panel-nav-button__close')).toBeHidden();
      const trackBackBox = await trackBack.boundingBox();
      for (const box of [modeBackBox, trackBackBox]) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      expect(Math.abs(modeBackBox.x - trackBackBox.x)).toBeLessThanOrEqual(2);
      expect(await navigationPaint(trackBack)).toEqual(backPaint);
      const coast = tracks.locator('[data-track="coast"]');
      await expect(coast).toHaveAttribute('aria-pressed', 'true');
      expect(await coast.evaluate(tile => getComputedStyle(tile, '::before').animationName)).toBe('none');
      await expect(coast.locator('.track-selection-mark')).toBeVisible();
      await tracks.locator('[data-track="neon"]')[profile.touch ? 'tap' : 'click']();
      await expect(trackConfirm).toHaveAttribute('data-confirm-state', 'missing', { timeout: ciTimeout(12_000) });
      await expect(trackConfirm).toBeInViewport({ ratio: 1 });
      expect(await trackConfirm.evaluate(button => getComputedStyle(button).backgroundImage)).not.toBe(warmPaint);
      if (process.env.MOTORSPORT_VISUAL) await tracks.screenshot({ path: info.outputPath('track-atlas.png'), scale: 'css' });
      if (!profile.touch) {
        await trackConfirm.click();
        await expect(tracks).toBeHidden({ timeout: ciTimeout(30_000) });
        await page.locator('#lobby-tracks-toggle').click();
        await expect(trackConfirm).toHaveAttribute('data-confirm-state', 'ready');
        await expect.poll(() => trackConfirm.evaluate(button => getComputedStyle(button).backgroundImage)).toBe(warmPaint);
      }
      await trackBack[profile.touch ? 'tap' : 'click']();
      await expect(page.locator('#lobby-tracks-toggle')).toBeFocused();
    });
  });
}
