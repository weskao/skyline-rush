import { test, expect, settled } from './helpers/test.js';

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1280, height: 720 }]) {
  test.describe(`route preview ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 1000 });
    test('Home and chooser maps open the same preview without changing the pending race', async ({ page }) => {
      await page.goto('/');
      const hero = page.locator('#lobby-hero-map');
      const preview = page.locator('#route-map-preview');
      // The map itself is the trigger; no decorative corner arrow on any entry point.
      const expectNoCornerArrow = async locator => {
        expect(await locator.evaluate(el => getComputedStyle(el, '::after').content)).toMatch(/^(none|normal)$/);
      };
      await expectNoCornerArrow(hero);
      await hero.click();
      await settled(preview);
      const close = preview.locator('button.close-button.route-preview-close');
      await expect(close).toBeFocused();
      await expect(close).toHaveAccessibleName(/\S/);
      await expect(close).toHaveText('×');
      expect(await close.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight, radius: getComputedStyle(el).borderRadius }))).toEqual({ width: 44, height: 44, radius: '50%' });
      expect(await preview.evaluate(el => el.parentElement === document.body)).toBe(true);
      await expect(preview.locator('svg.route-overview')).toBeVisible();
      await expect(preview.locator('.route-preview-kicker')).toHaveText('Track details');
      await expect(preview.locator('.route-preview-distance')).toHaveText('5 km');
      await expect(preview.locator('.route-preview-art')).toHaveAttribute('src', /track-teasers\/coast\.jpg$/);
      await expect.poll(() => preview.locator('.route-preview-art').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      const size = await preview.locator('.route-preview-map').boundingBox();
      expect(size.width).toBeGreaterThan(100);
      expect(size.height).toBeGreaterThan(100);
      await page.keyboard.press('Escape');
      await expect(preview).toBeHidden();
      await expect(hero).toBeFocused();
      await page.locator('#lobby-tracks-toggle').click();
      const chooser = page.locator('#track-chooser');
      await expectNoCornerArrow(chooser.locator('#track-choose-map'));
      for (const trigger of await chooser.locator('.route-card-preview').all()) await expectNoCornerArrow(trigger);
      const before = await chooser.locator('[aria-pressed="true"][data-track]').getAttribute('data-track');
      await chooser.locator('[data-route-preview-for="neon"]').click();
      await settled(preview);
      await expect(preview.locator('.route-preview-map')).toHaveAttribute('data-theme', 'neon');
      await expect(preview.locator('.route-preview-distance')).toHaveText('10 km');
      await expect(preview.locator('.route-preview-art')).toHaveAttribute('src', /track-teasers\/neon\.jpg$/);
      // A delayed native close task from the previous session must not clear a reopened preview.
      await preview.evaluate(dialog => dialog.dispatchEvent(new Event('close')));
      await expect(preview.locator('svg.route-overview')).toBeVisible();
      await expect(preview.locator('.route-preview-map')).toHaveAttribute('data-theme', 'neon');
      await chooser.evaluate(dialog => dialog.dispatchEvent(new Event('close')));
      await expect(page.locator('#lobby-tracks-toggle')).toHaveAttribute('aria-expanded', 'true');
      await expect(chooser.locator(`[data-track="${before}"]`)).toHaveAttribute('aria-pressed', 'true');
      await preview.locator('button').click();
      await expect(preview).toBeHidden();
      await expect(chooser).toBeVisible();
      await expect(chooser.locator(`[data-track="${before}"]`)).toHaveAttribute('aria-pressed', 'true');
      await chooser.locator('#track-choose-map').click();
      await expect(preview).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(chooser).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(chooser).toBeHidden();
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/);
      await page.locator('#pause-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      await page.locator('#pause-route-map').click();
      await settled(preview);
      await expect(preview.locator('.route-overview-line')).toBeVisible();
      await expect(preview.locator('.route-nearby')).toHaveCount(0);
      await expect(preview.locator('svg')).not.toHaveAttribute('data-minimap-scope', 'nearby');
      await preview.locator('button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
    });
  });
}

for (const [viewport, panes] of [
  [{ width: 844, height: 390 }, [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }]],
  [{ width: 600, height: 900 }, [{ left: 0, top: 0, width: 600, height: 430 }, { left: 0, top: 460, width: 600, height: 440 }]],
]) {
  test.describe(`foldable preview ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true });
    test('preview remains wholly in one foldable pane', async ({ page }) => {
      await page.addInitScript(segments => Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } }), panes);
      await page.goto('/');
      await page.locator('#lobby-hero-map').click();
      const preview = page.locator('#route-map-preview');
      await settled(preview);
      const bounds = await preview.boundingBox();
      expect(panes.some(p => bounds.x >= p.left && bounds.y >= p.top &&
        bounds.x + bounds.width <= p.left + p.width && bounds.y + bounds.height <= p.top + p.height)).toBe(true);
    });
  });
}

for (const [viewport, panes] of [
  [{ width: 844, height: 390 }, [{ left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }]],
  [{ width: 600, height: 900 }, [{ left: 0, top: 0, width: 600, height: 430 }, { left: 0, top: 460, width: 600, height: 440 }]],
]) {
  test.describe(`paused map in foldable ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true });
    test('live minimap and full route preview fit inside one pane', async ({ page }) => {
      await page.addInitScript(segments => {
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
        localStorage.setItem('skyline-rush-music', 'off');
      }, panes);
      await page.goto('/');
      await page.locator('#start-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/);
      const withinPane = async locator => {
        const bounds = await locator.boundingBox();
        expect(panes.some(p => bounds.x >= p.left && bounds.y >= p.top &&
          bounds.x + bounds.width <= p.left + p.width + 1 && bounds.y + bounds.height <= p.top + p.height + 1)).toBe(true);
      };
      await withinPane(page.locator('#race-route-map'));
      await page.locator('#pause-button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      await page.locator('#pause-route-map').click();
      const preview = page.locator('#route-map-preview');
      await settled(preview);
      await withinPane(preview);
      await expect(preview.locator('.route-overview-line')).toBeVisible();
      await expect(preview.locator('.route-player-pointer')).toHaveCount(0);
      await preview.locator('button').click();
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
    });
  });
}
