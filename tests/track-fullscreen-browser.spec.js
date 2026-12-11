import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

test.use({ reducedMotion: 'reduce' });

const fitFullScreen = async (atlas, viewport) => {
  await expect.poll(() => atlas.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  await expect(atlas).toHaveCSS('border-radius', '0px');
  await expect(atlas).toHaveCSS('box-shadow', 'none');
  const confirm = atlas.locator('#track-choose-confirm');
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await expect(atlas.locator('#track-choose-close')).toBeInViewport({ ratio: 1 });
};

test('the dedicated Atlas fills desktop and tablet while nested previews own the top layer', async ({ page }) => {
  test.setTimeout(ciTimeout(65_000));
  await gotoHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  const atlas = page.locator('#track-chooser');
  await opener.click();
  await settled(atlas);
  await fitFullScreen(atlas, page.viewportSize());
  const home = page.locator('#intro');
  await expect(home).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('.topbar .brand')).toHaveCSS('visibility', 'hidden');
  await page.mouse.click(2, 2);
  await expect(atlas).toBeVisible();

  const map = atlas.locator('#track-choose-map');
  await map.click();
  const preview = page.locator('#route-map-preview');
  await expect(preview).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Close route map' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await expect(atlas).toBeVisible();
  await expect(map).toBeFocused();
  await expect.poll(() => page.evaluate(() => history.state?.skylineRushDialog?.length)).toBe(1);

  await page.setViewportSize({ width: 820, height: 1180 });
  await fitFullScreen(atlas, page.viewportSize());
  await page.goBack();
  await expect(atlas).toBeHidden();
  await expect(home).toBeVisible();
  await expect(opener).toBeFocused();
});

test.describe('handheld Atlas', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('portrait and landscape fill the viewport; a folding hinge stays out of the interactive surface', async ({ page }) => {
    test.setTimeout(ciTimeout(65_000));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'viewport', {
        configurable: true,
        value: { segments: [] },
      });
    });
    await gotoHome(page);
    const opener = page.locator('#lobby-tracks-toggle');
    const atlas = page.locator('#track-chooser');
    await opener.tap();
    await fitFullScreen(atlas, page.viewportSize());
    await page.setViewportSize({ width: 844, height: 390 });
    await fitFullScreen(atlas, page.viewportSize());

    const panes = [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }];
    await page.evaluate(segments => {
      Object.assign(window.viewport, { segments });
      window.dispatchEvent(new Event('resize'));
    }, panes);
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
    const viewport = await page.locator('body').evaluate(el => {
      const styles = getComputedStyle(el);
      return Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, parseFloat(styles.getPropertyValue('--fold-scene-' + key))]));
    });
    expect(panes).toContainEqual(viewport);
    await expect.poll(() => atlas.boundingBox()).toEqual({
      x: viewport.left, y: viewport.top, width: viewport.width, height: viewport.height,
    });
    for (const selector of ['#track-choose-close', '#track-choose-confirm', '#track-choose-map']) {
      const control = atlas.locator(selector);
      await expect(control).toBeInViewport({ ratio: 1 });
      const { width, height, x, y } = await control.boundingBox();
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
      expect(x).toBeGreaterThanOrEqual(viewport.left);
      expect(x + width).toBeLessThanOrEqual(viewport.left + viewport.width);
      expect(y + height).toBeLessThanOrEqual(viewport.top + viewport.height);
    }
    await page.mouse.click(422, 195); // The fold seam cannot dismiss the screen or activate Home.
    await expect(atlas).toBeVisible();
    await atlas.locator('#track-choose-close').tap();
    await expect(atlas).toBeHidden();
    await expect(opener).toBeFocused();
  });
});
