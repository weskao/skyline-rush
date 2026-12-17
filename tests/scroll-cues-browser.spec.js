import { expect, gotoHome, settled, test } from './helpers/test.js';

test.beforeEach(async ({ page }) => {
  // These assertions exercise the native DOM atlas, not the WebGL renderer.
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : context.call(this, kind, ...args);
    };
  });
});

test.describe('browse cues on actual racing UI', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('track posters fade only the continuing edge and keep controls usable', async ({ page }, info) => {
    await gotoHome(page);
    await page.locator('#lobby-tracks-toggle').click();
    const dialog = page.locator('#track-chooser');
    await settled(dialog);
    const shelf = dialog.locator('#lobby-track-options');
    const next = dialog.locator('#track-gallery-next');
    await expect(shelf).toHaveAttribute('data-scroll-more', 'right');
    await expect(shelf).not.toHaveCSS('mask-image', 'none');
    const selected = shelf.locator('[aria-pressed="true"]');
    await expect(selected.locator('.track-selection-mark')).toBeVisible();
    const silhouette = await selected.evaluate(card => ({
      edge: getComputedStyle(card, '::before').clipPath,
      photo: getComputedStyle(card.querySelector('.track-preview')).clipPath,
      modern: CSS.supports('clip-path', 'shape(from 0 0, line to 100% 0, close)'),
      control: getComputedStyle(card).clipPath,
    }));
    expect(silhouette.edge).toEqual(silhouette.photo);
    expect(silhouette.edge).toMatch(silhouette.modern ? /curve to.*curve to.*curve to.*curve to/ : /polygon.+51px/);
    expect(silhouette.control).toBe('none');
    await expect(selected.locator('strong')).toHaveCSS('color', 'rgb(255, 229, 179)');
    await expect(shelf.locator('[aria-pressed="false"] .track-selection-mark').first()).toBeHidden();
    await next.click();
    await expect(shelf).toHaveAttribute('data-scroll-more', 'left right');
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('desktop-scroll-cue.png'), scale: 'css' });
    await shelf.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    await expect(shelf).toHaveAttribute('data-scroll-more', 'left');
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(shelf).toHaveCSS('mask-image', 'none');
    const desert = dialog.locator('[data-track-filter="desert"]');
    await desert.click();
    await expect(dialog.locator('.track-card-select:visible')).toHaveCount(2);
    await expect(shelf).not.toHaveAttribute('data-scroll-more', /.+/);
    await expect(dialog.locator('#track-choose-confirm')).toBeVisible();
  });
});

for (const [viewport, axis] of [
  [{ width: 390, height: 844 }, 'vertical'],
  [{ width: 844, height: 390 }, 'horizontal'],
  [{ width: 820, height: 1180 }, 'horizontal'],
]) {
  test.describe(`touch track art at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    test('only the photo foot is shaded and the continuation follows native scrolling', async ({ page }, info) => {
      await gotoHome(page);
      await page.locator('#lobby-tracks-toggle').tap();
      const dialog = page.locator('#track-chooser');
      await settled(dialog);
      const shelf = dialog.locator('#lobby-track-options');
      const poster = shelf.locator('.track-preview').first();
      // The full-height phone uses the compact grid; phone landscape and the
      // tablet use the shared sideways poster shelf, not a second vertical list.
      const horizontal = axis === 'horizontal';
      const overflow = await shelf.evaluate(node => ({
        horizontal: node.scrollWidth - node.clientWidth,
        vertical: node.scrollHeight - node.clientHeight,
      }));
      expect(overflow[axis]).toBeGreaterThan(3);
      expect(overflow[horizontal ? 'vertical' : 'horizontal']).toBeLessThanOrEqual(3);
      await expect(shelf).toHaveAttribute('data-scroll-more', horizontal ? 'right' : 'bottom');
      await expect(shelf).not.toHaveCSS('mask-image', 'none');
      expect(await poster.evaluate(node => getComputedStyle(node, '::after').backgroundImage))
        .toMatch(/0\.78\).*(?:transparent|rgba\(0, 0, 0, 0\)) 67%/);
      await expect(poster).toHaveCSS('opacity', '1');
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('touch-scroll-art.png'), scale: 'css' });
      if (horizontal) {
        const box = await shelf.boundingBox();
        const touch = await page.context().newCDPSession(page);
        const points = fraction => [{ x: box.x + box.width * fraction, y: box.y + box.height / 2, id: 1 }];
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(.72) });
        for (const fraction of [.62, .52, .42, .32]) {
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(fraction) });
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await touch.detach();
        await expect.poll(() => shelf.evaluate(node => node.scrollLeft)).toBeGreaterThan(3);
      }
      await shelf.evaluate((node, across) => {
        if (across) node.scrollLeft = node.scrollWidth;
        else node.scrollTop = node.scrollHeight;
      }, horizontal);
      await expect(shelf).toHaveAttribute('data-scroll-more', horizontal ? 'left' : 'top');
      await expect(dialog.locator('#track-choose-confirm')).toBeInViewport();
    });
  });
}
