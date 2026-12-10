import { openLobbyModes } from './helpers/home-lobby.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

const paint = button => button.evaluate(el => {
  const style = getComputedStyle(el);
  const { width, height } = el.getBoundingClientRect();
  return { width, height, bevel: style.backgroundImage, border: style.borderColor, radius: style.borderRadius };
});

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [844, 390, true]]) {
  test.describe(`navigation buttons ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    test('Back and Close share one passive surface and preserve their caller focus', async ({ page }) => {
      await gotoHome(page);
      const mode = page.locator('#lobby-modes-toggle');
      await openLobbyModes(page);
      const modeBack = page.getByRole('button', { name: 'Back to Home', exact: true });
      await expect(modeBack.locator('[data-art-icon="back"]')).toBeVisible();
      const modeFace = await paint(modeBack);
      await modeBack.click();
      await expect(mode).toBeFocused();

      const track = page.locator('#lobby-tracks-toggle');
      await track.click();
      const chooser = page.locator('#track-chooser');
      await settled(chooser);
      const trackBack = chooser.getByRole('button', { name: 'Close track selection' });
      await expect(trackBack.locator('[data-art-icon="back"]')).toBeVisible();
      await expect(trackBack.locator('[data-art-icon="close"]')).toBeHidden();
      const trackFace = await paint(trackBack);
      await trackBack.click();
      await expect(chooser).toBeHidden();
      await expect(track).toBeFocused();

      await page.locator('#intro .history-button').click();
      const history = page.locator('#history-screen');
      await settled(history);
      const close = history.getByRole('button', { name: 'Close history' });
      await expect(close.locator('[data-art-icon="close"]')).toBeVisible();
      const closeFace = await paint(close);
      for (const [label, face] of [['mode', modeFace], ['track', trackFace], ['history', closeFace]]) {
        expect(face.width).toBeGreaterThanOrEqual(44);
        expect(face.height).toBeGreaterThanOrEqual(44);
        expect(face.bevel, label).toBe(closeFace.bevel);
        expect(face.border, label).toBe(closeFace.border);
      }
      expect(modeFace.radius).toBe(trackFace.radius);
      expect(closeFace.radius).toBe('50%');
      await page.emulateMedia({ forcedColors: 'active' });
      await expect(close.locator('.motorsport-art-fallback')).toBeVisible();
      await expect(close.locator('img')).toBeHidden();
      await page.keyboard.press('Tab');
      await close.focus();
      await expect(close).toHaveCSS('outline-style', 'solid');
      await close.press('Enter');
      await expect(history).toBeHidden();
    });
  });
}
