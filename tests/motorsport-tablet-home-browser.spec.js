import { test, expect, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { CATALOGS } from '../src/i18n.ts';

for (const viewport of [{ width: 768, height: 1024 }, { width: 820, height: 1180 }, { width: 1024, height: 1366 }]) {
  test.describe(`tablet Home ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test('the live car stage stays above an anchored, usable briefing and Start dock', async ({ page }, info) => {
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-locale', 'zh-TW');
        localStorage.setItem('skyline-rush-music', 'off');
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
      });
      await page.goto('/');
      await waitForHome(page);
      await waitForWorldFrame(page);
      const brand = page.locator('.topbar .brand');
      const resources = page.locator('.home-intro-topbar');
      const track = page.locator('.lobby-race-heading');
      const mode = page.locator('#lobby-modes-toggle');
      const start = page.locator('#start-button');
      const boxes = await Promise.all([brand, resources, track, mode, start].map(locator => locator.boundingBox()));
      const [brandBox, resourcesBox, trackBox, modeBox, startBox] = boxes;
      expect(brandBox.y + brandBox.height).toBeLessThanOrEqual(resourcesBox.y + 1);
      expect(resourcesBox.y + resourcesBox.height).toBeLessThan(viewport.height * .23);
      expect(trackBox.y, 'the live vehicle stage is not covered by race briefing').toBeGreaterThanOrEqual(viewport.height * .56);
      const camera = await page.locator('#showcase-camera-dock').boundingBox();
      expect(camera.y + camera.height, 'camera control clears the route headline').toBeLessThanOrEqual(trackBox.y - 8);
      expect(trackBox.y + trackBox.height).toBeLessThanOrEqual(modeBox.y);
      expect(modeBox.y + modeBox.height).toBeLessThanOrEqual(startBox.y);
      expect(viewport.height - startBox.y - startBox.height, 'the bottom Start dock stays reachable').toBeLessThanOrEqual(96);
      expect(startBox.height).toBeGreaterThanOrEqual(44);
      await expect(start).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath(`tablet-home-${viewport.width}.png`), animations: 'disabled', scale: 'css' });

      const cameraName = page.locator('#showcase-camera-name');
      const firstCamera = await cameraName.textContent();
      await page.locator('#showcase-camera-next').tap();
      await expect(cameraName).not.toHaveText(firstCamera);
      await page.locator('#showcase-camera-prev').tap();
      await expect(cameraName).toHaveText(firstCamera);
      await mode.tap();
      const choices = page.locator('#lobby-mode-options');
      await expect(choices.locator('button[data-race-mode="classic"]')).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(choices).toBeHidden();
      await clickLobbyOption(page, 'button[data-race-mode="time"]', 'tap');
      await expect(mode.locator('#lobby-mode-name')).toHaveText(CATALOGS['zh-TW']['mode.time']);
      if (await mode.getAttribute('aria-expanded') === 'true') await page.keyboard.press('Escape');
      await page.locator('#lobby-tracks-toggle').tap();
      const picker = page.locator('#track-chooser');
      await settled(picker);
      await expect(picker).toBeVisible();
      await picker.locator('#track-choose-close').tap();
      await expect(picker).toBeHidden();
      await start.tap();
      await expect(page.locator('body')).not.toHaveAttribute('data-phase', 'ready');
    });
  });
}
